import type client from '@actunime/client';
import { pageSource, trackEvent } from './analytics';

type IEventData = Record<string, string | number | boolean>;
type IAnyMethod = (...args: unknown[]) => Promise<unknown>;
type IOnSuccess = (args: unknown[], result: unknown) => void;

const SEARCH_DELAY_MS = 1500;
const FILTER_DELAY_MS = 1500;
const IGNORED_FILTER_KEYS = new Set(['page', 'limit', 'search', 'name', 'query', 'text', 'q']);

let searchTimer: ReturnType<typeof setTimeout> | undefined;
let filterTimer: ReturnType<typeof setTimeout> | undefined;
let lastFilterSignature = '';

function lower(value: unknown, fallback = 'inconnu'): string {
  return typeof value === 'string' && value ? value.toLowerCase() : fallback;
}

function field(value: unknown, key: string): unknown {
  return value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined;
}

function dataOf(result: unknown): unknown {
  return field(result, 'data') ?? result;
}

export function countResults(data: unknown): number {
  if (Array.isArray(data)) return data.length;
  if (!data || typeof data !== 'object') return 0;
  const total = field(data, 'total');
  if (typeof total === 'number') return total;
  return Object.values(data).reduce<number>((sum, v) => sum + (Array.isArray(v) ? v.length : 0), 0);
}

export function resultBucket(count: number): string {
  if (count === 0) return '0';
  return count <= 10 ? '1-10' : '10+';
}

export function filterKeys(body: unknown): string[] {
  const source = (field(body, 'query') as Record<string, unknown> | undefined) ?? {};
  const keys = Object.entries(source)
    .filter(([key, value]) => !IGNORED_FILTER_KEYS.has(key) && value !== undefined && value !== null && value !== '')
    .filter(([, value]) => !Array.isArray(value) || value.length > 0)
    .map(([key]) => key);
  if (field(body, 'sort')) keys.push('tri');
  return [...new Set(keys)].sort();
}

function track(name: string, data: IEventData = {}): void {
  trackEvent(name, data);
}

function wrap(target: unknown, method: string, onSuccess: IOnSuccess): void {
  const owner = target as Record<string, unknown> | undefined;
  const original = owner?.[method];
  if (typeof original !== 'function' || (original as { tracked?: boolean }).tracked) return;
  const tracked = async function (this: unknown, ...args: unknown[]) {
    const result = await (original as IAnyMethod).apply(this ?? owner, args);
    try {
      onSuccess(args, result);
    } catch {
      return result;
    }
    return result;
  };
  (tracked as { tracked?: boolean }).tracked = true;
  owner![method] = tracked;
}

function trackSearch(result: unknown): void {
  clearTimeout(searchTimer);
  const resultats = resultBucket(countResults(dataOf(result)));
  const depuis = pageSource();
  searchTimer = setTimeout(() => trackEvent('recherche', { depuis, resultats }), SEARCH_DELAY_MS);
}

function trackFilters(catalogue: string, body: unknown): void {
  if (!['catalogue', 'recherche'].includes(pageSource())) return;
  const keys = filterKeys(body);
  const signature = `${catalogue}:${keys.join(',')}`;
  if (!keys.length || signature === lastFilterSignature) return;
  clearTimeout(filterTimer);
  filterTimer = setTimeout(() => {
    lastFilterSignature = signature;
    trackEvent('filtre', { catalogue, filtre: keys.join(',') });
  }, FILTER_DELAY_MS);
}

export function instrumentClient(api: typeof client): void {
  const c = api as unknown as Record<string, unknown>;

  wrap(c.search, 'global', (_a, r) => trackSearch(r));
  wrap(c.animes, 'paginate', ([body]) => trackFilters('anime', body));
  wrap(c.mangas, 'paginate', ([body]) => trackFilters('manga', body));

  wrap(c.auth, 'register', () => track('inscription', { methode: 'email' }));
  wrap(c.auth, 'login', () => track('connexion', { methode: 'email' }));
  wrap(c.auth, 'discordCallback', () => track('connexion', { methode: 'discord' }));

  wrap(c.lists, 'create', ([body]) => trackListAdd(field(body, 'mediaType') as string | undefined));
  wrap(c.lists, 'quickAdd', ([body], r) => {
    if (field(dataOf(r), 'entry')) trackListAdd(field(body, 'mediaType') as string | undefined, 'ajout-rapide');
  });
  wrap(c.lists, 'update', ([, patch]) => trackListPatch(patch));
  wrap(c.lists, 'scoreReview', () => track('liste-note', { depuis: 'revue-des-notes' }));
  wrap(c.lists, 'importAnilist', () => track('liste-import', { source: 'anilist' }));
  wrap(c.lists, 'importMyanimelist', () => track('liste-import', { source: 'myanimelist' }));
  wrap(c.lists, 'import', () => track('liste-import', { source: 'texte' }));
  wrap(c.lists, 'importFile', () => track('liste-import', { source: 'fichier' }));
  wrap(c.lists, 'export', () => track('liste-export'));

  wrap(c.favoris, 'toggle', ([body], r) =>
    track('favori', {
      cible: lower(field(body, 'targetType')),
      sens: field(dataOf(r), 'action') === 'removed' ? 'retrait' : 'ajout',
    })
  );

  wrap(c.notifications, 'confirmEpisode', ([, confirmed]) =>
    track('episode-confirme', { reponse: confirmed ? 'oui' : 'non' })
  );
  wrap(c.notifications, 'setMyPreferences', () => track('notifications-reglees'));

  wrap(c.friendships, 'request', () => track('ami', { action: 'demande' }));
  wrap(c.friendships, 'accept', () => track('ami', { action: 'accepte' }));
  wrap(c.friendships, 'reject', () => track('ami', { action: 'refuse' }));
  wrap(c.friendships, 'cancel', () => track('ami', { action: 'annule' }));
  wrap(c.friendships, 'remove', () => track('ami', { action: 'retire' }));

  wrap(c.follows, 'follow', () => track('suivre', { sens: 'ajout' }));
  wrap(c.follows, 'unfollow', () => track('suivre', { sens: 'retrait' }));

  wrap(c.recommendations, 'create', () => track('recommandation', { action: 'envoyee' }));
  wrap(c.recommendations, 'respond', ([, body]) =>
    track('recommandation', { action: lower(field(body, 'status'), 'reponse') })
  );

  wrap(c.community, 'createMessage', () => track('communaute-message'));

  wrap(c.proposals, 'create', ([body]) =>
    track('proposition-envoyee', { type: lower(field(body, 'entityType')), mode: lower(field(body, 'mode')) })
  );
  wrap(c.proposals, 'support', () => track('proposition-soutien', { sens: 'ajout' }));
  wrap(c.proposals, 'unsupport', () => track('proposition-soutien', { sens: 'retrait' }));
  wrap(c.proposals, 'createComment', () => track('proposition-commentaire'));

  wrap(c.reports, 'create', ([body]) => track('signalement', { cible: lower(field(body, 'targetType')) }));
}

export function trackListChange(
  previous: { status?: string; score?: number; episodesWatched?: number; chaptersRead?: number } | undefined,
  next: { status?: string; score?: number; episodesWatched?: number; chaptersRead?: number }
): void {
  if (!previous) return;
  const before = (previous.episodesWatched ?? 0) + (previous.chaptersRead ?? 0);
  const after =
    (next.episodesWatched ?? previous.episodesWatched ?? 0) + (next.chaptersRead ?? previous.chaptersRead ?? 0);
  if (after > before) track('liste-progression', { nombre: after - before === 1 ? '1' : 'plusieurs' });
  if (next.status && next.status !== previous.status) track('liste-statut', { statut: next.status.toLowerCase() });
  if (next.score !== undefined && next.score !== previous.score) track('liste-note');
}



export function trackListAdd(mediaType: string | undefined, source?: string): void {
  track('liste-ajout', { type: lower(mediaType), ...(source ? { depuis: source } : {}) });
}

export function trackListPatch(patch: unknown): void {
  if (field(patch, 'episodesWatched') !== undefined || field(patch, 'chaptersRead') !== undefined) track('liste-progression');
  const status = field(patch, 'status');
  if (typeof status === 'string') track('liste-statut', { statut: status.toLowerCase() });
  if (field(patch, 'score') !== undefined) track('liste-note');
}
