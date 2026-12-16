/**
 * Notes de version lues par les membres (page GitHub et fenêtre de mise à jour de l'application).
 *
 * Elles sont rédigées à la main dans `NOUVEAUTES.md`, jamais tirées des commits : un message de commit parle au
 * développeur. La publication s'arrête si la note contient un numéro de tâche, du jargon ou un doublon, ou si des
 * changements visibles (`feat`, `fix`, `perf`) partent sans que la note ait été réécrite depuis la version précédente.
 *
 * Usage : `node scripts/release-notes.mjs --check` (avant le build), puis `node scripts/release-notes.mjs [dossier]`
 * qui écrit `release-notes.md` (page GitHub) et `release-notes.txt` (lu par l'application dans `latest.json`).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const NOTES_FILE = 'NOUVEAUTES.md';
export const NOTHING = 'Améliorations internes et petites corrections.';
/** Au-delà, la fenêtre de mise à jour ne se lit plus d'un coup d'œil sur un téléphone. */
export const MAX_ITEMS = 8;
export const MAX_LENGTH = 160;
const SECTIONS = ['Nouveautés', 'Améliorations', 'Corrections'];
const VISIBLE = /^(feat|fix|perf)(\([^)]*\))?!?:/;

const FORBIDDEN = [
  { pattern: /\b(?:ADR|[A-Z])-?\d{1,4}\b/, reason: 'numéro de tâche ou de règle' },
  { pattern: /#[0-9a-f]{3,8}\b|\b\d+ ?(?:dp|px)\b/i, reason: 'valeur technique' },
  { pattern: /(?<!\p{L})(?:API|SDK|APK|CI|JSON|commit|build|refactor|backend|endpoint|composant|segmenté|cache)s?(?!\p{L})/iu, reason: 'mot technique' },
  { pattern: /\bl['’]app\b/i, reason: 'abréviation : écrire « l’application »' },
];

export const readNotes = () => readFileSync(NOTES_FILE, 'utf8');

/** Sections de la note ; le commentaire d'aide `<!-- … -->` est ignoré. */
export function parseNotes(source) {
  const sections = [];
  const unknown = [];
  for (const line of source.replace(/<!--[\s\S]*?-->/g, '').split('\n').map((l) => l.trim())) {
    if (!line) continue;
    if (line.startsWith('## ')) sections.push({ title: line.slice(3).trim(), items: [] });
    else if (line.startsWith('- ') && sections.length > 0) sections.at(-1).items.push(line.slice(2).trim());
    else unknown.push(line);
  }
  return { sections: sections.filter((s) => s.items.length > 0), unknown };
}

const words = (text) => new Set(text.toLowerCase().match(/[\p{L}]{4,}/gu) ?? []);

/** Deux lignes qui partagent plus de la moitié de leurs mots parlent de la même chose. */
function alike(a, b) {
  const [x, y] = [words(a), words(b)];
  const shared = [...x].filter((word) => y.has(word)).length;
  return shared > 0 && shared / Math.min(x.size, y.size) > 0.5;
}

/** Ce qui empêche de montrer la note à un membre ; vide si elle est bonne. */
export function noteProblems(source) {
  const { sections, unknown } = parseNotes(source);
  const items = sections.flatMap((s) => s.items);
  const problems = unknown.map((line) => `ligne hors d'une section : « ${line} »`);
  for (const { title } of sections) if (!SECTIONS.includes(title)) problems.push(`section inconnue : « ${title} »`);
  if (items.length === 0) problems.push('aucune ligne');
  if (items.length > MAX_ITEMS) problems.push(`${items.length} lignes, ${MAX_ITEMS} au plus : regrouper ou garder l'essentiel`);
  items.forEach((item, index) => {
    if (item.length > MAX_LENGTH) problems.push(`trop long (${item.length} caractères, ${MAX_LENGTH} au plus) : « ${item} »`);
    for (const { pattern, reason } of FORBIDDEN) if (pattern.test(item)) problems.push(`${reason} : « ${item} »`);
    const twin = items.slice(0, index).find((other) => alike(other, item));
    if (twin) problems.push(`doublon : « ${twin} » et « ${item} »`);
  });
  return problems;
}

export function buildReleaseNotes(source) {
  const { sections } = parseNotes(source);
  return {
    markdown: sections.map((s) => `### ${s.title}\n${s.items.map((item) => `- ${item}`).join('\n')}`).join('\n\n'),
    text: sections.map((s) => `${s.title}\n${s.items.map((item) => `• ${item}`).join('\n')}`).join('\n\n'),
  };
}

/**
 * Note à publier. Réécrite depuis la version précédente : la sienne. Inchangée : le texte passe-partout, ou une erreur
 * si des changements visibles partent avec (la note d'avant décrirait la mauvaise version).
 */
export function notesForRelease({ source, previousSource, subjects }) {
  if (source.trim() === previousSource?.trim()) {
    const visible = subjects.filter((subject) => VISIBLE.test(subject));
    if (visible.length > 0) throw new Error(`${NOTES_FILE} n'a pas été réécrit alors que cette version change l'application :\n- ${visible.join('\n- ')}`);
    return { markdown: NOTHING, text: NOTHING };
  }
  const problems = noteProblems(source);
  if (problems.length > 0) throw new Error(`${NOTES_FILE} n'est pas prêt pour les membres :\n- ${problems.join('\n- ')}`);
  return buildReleaseNotes(source);
}

function git(...args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return undefined;
  }
}

function currentRelease() {
  const previous = git('describe', '--tags', '--abbrev=0', '--match', 'v*', 'HEAD');
  return {
    source: readNotes(),
    previousSource: previous ? git('show', `${previous}:${NOTES_FILE}`) : undefined,
    subjects: (git('log', '--no-merges', '--format=%s', ...(previous ? [`${previous}..HEAD`] : ['-20'])) ?? '').split('\n').filter(Boolean),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { markdown, text } = notesForRelease(currentRelease());
    if (process.argv[2] !== '--check') {
      const dir = process.argv[2] ?? '.';
      writeFileSync(join(dir, 'release-notes.md'), `${markdown}\n`);
      writeFileSync(join(dir, 'release-notes.txt'), text);
    }
    console.log(text);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
