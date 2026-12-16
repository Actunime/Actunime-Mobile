import { describe, expect, it } from 'vitest';

import { buildReleaseNotes, noteProblems, notesForRelease, NOTHING, readNotes } from '../../scripts/release-notes.mjs';

const note = (...items: string[]) => `<!-- aide E215 -->\n## Nouveautés\n\n${items.map((item) => `- ${item}`).join('\n')}\n`;

describe('notes de version', () => {
  it('la note du dépôt peut être montrée aux membres', () => {
    expect(noteProblems(readNotes())).toEqual([]);
  });

  it('écrit la page GitHub et le texte de l’application', () => {
    const { markdown, text } = buildReleaseNotes(`${note('Tes statistiques complètes.')}\n## Corrections\n- Les textes ne sont plus coupés.\n`);
    expect(markdown).toBe('### Nouveautés\n- Tes statistiques complètes.\n\n### Corrections\n- Les textes ne sont plus coupés.');
    expect(text).toBe('Nouveautés\n• Tes statistiques complètes.\n\nCorrections\n• Les textes ne sont plus coupés.');
  });

  it.each([
    ['Graphiques des genres et des notes (E216)', 'numéro de tâche'],
    ['Recherche en deux volets sur tablette (M-9)', 'numéro de tâche'],
    ['À 320 dp, plus de mot coupé', 'valeur technique'],
    ['Cartes #030a1d du site', 'valeur technique'],
    ['Choix exclusifs en segmenté sur l’agenda', 'mot technique'],
    ['Une erreur ne ferme plus l’app', 'abréviation'],
  ])('refuse « %s »', (item, reason) => {
    expect(noteProblems(note(item)).join()).toContain(reason);
  });

  it('refuse deux lignes sur le même sujet, une note trop longue et une section inconnue', () => {
    expect(noteProblems(note('Les statistiques du profil sont complètes.', 'Des statistiques complètes sur le profil.')).join()).toContain('doublon');
    expect(noteProblems(note(...'abcdefghi'.split('').map((l) => `${l.repeat(6)} ${l.repeat(7)}`))).join()).toContain('9 lignes');
    expect(noteProblems('## Divers\n- Un changement.').join()).toContain('section inconnue');
  });

  it('refuse de publier un changement visible avec la note de la version précédente', () => {
    const source = note('Tes statistiques complètes.');
    expect(() => notesForRelease({ source, previousSource: source, subjects: ['feat(profil): x'] })).toThrow('n\'a pas été réécrit');
    expect(notesForRelease({ source, previousSource: source, subjects: ['ci: x', 'chore(deps): y'] }).text).toBe(NOTHING);
    expect(notesForRelease({ source, previousSource: undefined, subjects: ['feat: x'] }).text).toContain('Tes statistiques');
  });
});
