import type { IListEntry, IMedia, ListStatus } from './api';
import { dateLimit } from './media';

/**
 * Calculs de « Mon suivi », repris de `getEstimatedAired` / `getNextBroadcast` / `useMyListInsights` du site
 * (`types/src/utils/_mediaUtil.ts`, `Actunime-Web/src/hooks/useMyListInsights.ts`) : l'app n'embarque aucune
 * dépendance `@actunime/*`, ces fonctions sont recopiées. Seules les entrées de ma liste servent de source.
 */

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Épisodes estimés diffusés : semaines écoulées depuis la première, recalées sur le compteur `airing` du staff. Une
 * première au mois ou à l'année ne compte qu'une fois sa période finie.
 */
export function estimatedAired(media: IMedia, from = new Date()): number {
  const m = media;
  const info = m.episodesInfo;
  const total = info?.total;
  const clamp = (aired: number) => Math.max(0, Math.min(aired, total && total > 0 ? total : aired));
  const paused = Boolean(info?.broadcastPaused || m.status === 'PAUSED');

  if (typeof info?.airing === 'number' && info.airing >= 0) {
    const resume = info.nextAiringDate ? new Date(info.nextAiringDate) : null;
    if (resume && !Number.isNaN(resume.getTime())) {
      const extra = resume.getTime() <= from.getTime() ? Math.floor((from.getTime() - resume.getTime()) / WEEK_MS) + 1 : 0;
      return clamp(info.airing + extra);
    }
    if (paused) return clamp(info.airing);
  }

  const start = dateLimit(m.date?.start, m.date?.startPrecision);
  if (!start || start.getTime() > from.getTime()) return 0;
  return clamp(Math.floor((from.getTime() - start.getTime()) / WEEK_MS) + 1);
}

/** Prochaine diffusion du créneau hebdomadaire (même jour et heure que la première), ou `null` si indéterminée. */
export function nextBroadcast(media: IMedia, from = new Date()): Date | null {
  const m = media;
  if (m.format === 'FILM') return null;
  const info = m.episodesInfo;

  let resume: Date | null = null;
  if (info?.nextAiringDate) {
    const r = new Date(info.nextAiringDate);
    if (!Number.isNaN(r.getTime())) {
      if (r.getTime() >= from.getTime()) return r;
      resume = r;
    }
  }
  if (info?.broadcastPaused) return null;

  const precision = resume ? 'day' : m.date?.startPrecision;
  const anchor = resume ?? (m.date?.start ? new Date(m.date.start) : null);
  if (!anchor || Number.isNaN(anchor.getTime())) return null;
  if (precision && precision !== 'day') return null;
  if (anchor.getTime() >= from.getTime()) return anchor;

  const next = new Date(from);
  next.setHours(anchor.getHours(), anchor.getMinutes(), 0, 0);
  next.setDate(next.getDate() + ((anchor.getDay() - next.getDay() + 7) % 7));
  if (next.getTime() < from.getTime()) next.setDate(next.getDate() + 7);
  return next;
}

export interface IBehind {
  entry: IListEntry;
  media: IMedia;
  available: number;
  watched: number;
  behind: number;
}

/** Animes en cours avec des épisodes diffusés non vus, du plus en retard au moins en retard. */
export function behindAnimes(entries: IListEntry[], from = new Date()): IBehind[] {
  const items: IBehind[] = [];
  for (const entry of entries) {
    if (entry.mediaType !== 'Anime' || entry.status !== 'WATCHING' || !entry.media) continue;
    const available = estimatedAired(entry.media, from);
    const watched = entry.episodesWatched ?? 0;
    if (available - watched > 0) items.push({ entry, media: entry.media, available, watched, behind: available - watched });
  }
  return items.sort((a, b) => b.behind - a.behind);
}

/**
 * Entrée à jour : rien de plus à regarder ou lire pour l'instant (tous les épisodes diffusés vus, ou tous les
 * chapitres parus lus). Une œuvre dont on ne sait pas ce qui est paru n'est jamais déclarée à jour.
 */
export function isCaughtUp(entry: IListEntry, from = new Date()): boolean {
  const media = entry.media;
  if (!media) return false;
  if (entry.mediaType === 'Manga') {
    const info = (media as { chaptersInfo?: { airing?: number; total?: number } }).chaptersInfo;
    const out = info?.airing ?? info?.total;
    return !!out && out > 0 && (entry.chaptersRead ?? 0) >= out;
  }
  const available = estimatedAired(media, from);
  return available > 0 && (entry.episodesWatched ?? 0) >= available;
}

export interface IScheduleItem {
  media: IMedia;
  at: Date;
  /** L'entrée de ma liste : statut (« Planifié ») et progression (« Vu »). */
  entry?: IListEntry;
  /** Numéro de l'épisode qui sort à `at`, s'il se calcule. */
  episode?: number;
}

export interface IScheduleDay {
  date: Date;
  items: IScheduleItem[];
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Sept jours à partir d'aujourd'hui, avec les animes de ma liste (en cours ou prévus) qui sortent chaque jour. */
export function weekSchedule(entries: IListEntry[], from = new Date()): IScheduleDay[] {
  const days: IScheduleDay[] = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(from);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + offset);
    return { date, items: [] };
  });
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  for (const entry of entries) {
    if (entry.mediaType !== 'Anime' || !entry.media) continue;
    if (entry.status !== 'WATCHING' && entry.status !== 'PLAN_TO_WATCH') continue;
    if (entry.media.status !== 'AIRING') continue;
    const at = nextBroadcast(entry.media, start);
    const day = at ? days.find((d) => sameDay(d.date, at)) : undefined;
    if (day && at) {
      const episode = estimatedAired(entry.media, new Date(at.getTime() + 60_000));
      day.items.push({ media: entry.media, at, entry, episode: episode > 0 ? episode : undefined });
    }
  }
  for (const day of days) day.items.sort((a, b) => a.at.getTime() - b.at.getTime());
  return days;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « Mercredi 28 octobre ». */
export function dayLabel(date: Date): string {
  return `${capitalize(WEEKDAYS[date.getDay()]!)} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export const shortDay = (date: Date): string => capitalize(WEEKDAYS[date.getDay()]!.slice(0, 3));

/** Titre du bandeau d'ouverture (même logique que `TodayBanner`). */
export function headline(todayCount: number, behindTotal: number): string {
  if (todayCount > 0) return `${todayCount} épisode${todayCount > 1 ? 's' : ''} sort${todayCount > 1 ? 'ent' : ''} aujourd'hui`;
  if (behindTotal > 0) return `${behindTotal} épisode${behindTotal > 1 ? 's' : ''} à rattraper`;
  return "Rien de prévu aujourd'hui";
}

export interface IBreakdownSegment {
  label: string;
  value: number;
  color: 'primary' | 'success' | 'info' | 'muted';
}

/** Répartition de la liste par statut (barre empilée de `ListBreakdown`). */
export function listBreakdown(byStatus: { status: ListStatus; count: number }[]): IBreakdownSegment[] {
  const count = (...statuses: ListStatus[]) => byStatus.filter((s) => statuses.includes(s.status)).reduce((n, s) => n + s.count, 0);
  return [
    { label: 'En cours', value: count('WATCHING', 'READING'), color: 'primary' as const },
    { label: 'Terminés', value: count('COMPLETED'), color: 'success' as const },
    { label: 'Planifiés', value: count('PLAN_TO_WATCH', 'PLAN_TO_READ'), color: 'info' as const },
    { label: 'En pause / abandonnés', value: count('ON_HOLD', 'DROPPED'), color: 'muted' as const },
  ].filter((segment) => segment.value > 0);
}

/** Heure approximative de diffusion (« ~18:30 »). */
export const timeLabel = (date: Date): string =>
  `~${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

export interface IListTotals {
  byStatus: { status: ListStatus; count: number }[];
  total: number;
  animeCount: number;
  mangaCount: number;
  episodesWatched: number;
  chaptersRead: number;
  /** Moyenne de mes notes (entrées notées seulement), `undefined` sans note. */
  averageScore?: number;
}

/**
 * Totaux de ma liste calculés depuis les entrées (comme `useMyListStats` du site, dérivé du cache de la liste) :
 * `GET /lists/statistics` ne renvoie ni épisodes vus ni note moyenne. Les œuvres en attente de référencement
 * (sans fiche) ne comptent pas.
 */
export function listTotals(entries: IListEntry[]): IListTotals {
  const counted = entries.filter((e) => e.mediaId);
  const byStatus = new Map<ListStatus, number>();
  for (const e of counted) byStatus.set(e.status, (byStatus.get(e.status) ?? 0) + 1);
  const scores = counted.map((e) => e.score ?? 0).filter((s) => s > 0);
  return {
    byStatus: [...byStatus].map(([status, count]) => ({ status, count })),
    total: counted.length,
    animeCount: counted.filter((e) => e.mediaType === 'Anime').length,
    mangaCount: counted.filter((e) => e.mediaType === 'Manga').length,
    episodesWatched: counted.reduce((n, e) => n + (e.mediaType === 'Anime' ? e.episodesWatched ?? 0 : 0), 0),
    chaptersRead: counted.reduce((n, e) => n + (e.mediaType === 'Manga' ? e.chaptersRead ?? 0 : 0), 0),
    averageScore: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : undefined,
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Au-delà, une œuvre en retard qu'on n'a plus touchée se range en fin de rangée (choix du PO, 2026-12-13). */
export const STALE_DAYS = 30;

export interface IToWatch {
  entry: IListEntry;
  kind: 'anime' | 'manga';
  /** Épisodes ou chapitres parus non vus ; `null` quand on ne sait pas ce qui est paru (manga sans compteur). */
  available: number | null;
  /** Parus depuis la dernière visite. */
  fresh: number;
  /** Parus ces sept derniers jours. */
  week: number;
  /** En retard et pas touchée depuis `STALE_DAYS` jours (même si un épisode vient de sortir). */
  stale: boolean;
}

const mangaOut = (entry: IListEntry) => {
  const info = (entry.media as { chaptersInfo?: { airing?: number; total?: number } } | undefined)?.chaptersInfo;
  const out = info?.airing ?? info?.total;
  return out && out > 0 ? out : null;
};

/**
 * La rangée « À voir » de Mon suivi : les œuvres en cours qui ont quelque chose à voir ou lire, animes et mangas.
 * Ordre : sorti depuis ma dernière visite, puis sorti cette semaine, puis entamé récemment ; celles en retard
 * que je n'ai plus touchées depuis 30 jours ferment la rangée.
 */
export function toWatchList(entries: IListEntry[], since: Date | null, from = new Date()): IToWatch[] {
  const weekAgo = new Date(from.getTime() - 7 * DAY_MS);
  const items: IToWatch[] = [];
  for (const entry of entries) {
    if (!entry.media) continue;
    const touched = entry.updatedAt ? new Date(entry.updatedAt).getTime() : 0;
    const old = from.getTime() - touched > STALE_DAYS * DAY_MS;
    if (entry.mediaType === 'Manga') {
      if (entry.status !== 'READING') continue;
      const out = mangaOut(entry);
      const available = out === null ? null : Math.max(0, out - (entry.chaptersRead ?? 0));
      if (available === 0) continue;
      items.push({ entry, kind: 'manga', available, fresh: 0, week: 0, stale: old && available !== null });
      continue;
    }
    if (entry.status !== 'WATCHING') continue;
    const aired = estimatedAired(entry.media, from);
    const available = Math.max(0, aired - (entry.episodesWatched ?? 0));
    if (available === 0) continue;
    const fresh = since ? Math.min(available, Math.max(0, aired - estimatedAired(entry.media, since))) : 0;
    const week = Math.min(available, Math.max(0, aired - estimatedAired(entry.media, weekAgo)));
    items.push({ entry, kind: 'anime', available, fresh, week, stale: old });
  }
  const touched = (item: IToWatch) => (item.entry.updatedAt ? new Date(item.entry.updatedAt).getTime() : 0);
  return items.sort(
    (a, b) =>
      Number(a.stale) - Number(b.stale) ||
      Number(b.fresh > 0) - Number(a.fresh > 0) ||
      Number(b.week > 0) - Number(a.week > 0) ||
      touched(b) - touched(a),
  );
}

/** Épisodes parus depuis la dernière visite, sur mes animes en cours. */
export function releasedSince(entries: IListEntry[], since: Date | null, from = new Date()): number {
  if (!since) return 0;
  return entries.reduce((sum, entry) => {
    if (entry.mediaType !== 'Anime' || entry.status !== 'WATCHING' || !entry.media) return sum;
    return sum + Math.max(0, estimatedAired(entry.media, from) - estimatedAired(entry.media, since));
  }, 0);
}

/** Animes de ma liste dont la diffusion est en pause (alerte de Mon suivi). */
export function pausedAnimes(entries: IListEntry[]): IListEntry[] {
  return entries.filter(
    (entry) =>
      entry.mediaType === 'Anime' &&
      (entry.status === 'WATCHING' || entry.status === 'PLAN_TO_WATCH') &&
      !!entry.media &&
      ((entry.media as IMedia).episodesInfo?.broadcastPaused || entry.media.status === 'PAUSED'),
  );
}

/** « dans 25 min », « dans 3 h », « demain », ou `null` une fois sorti ou au-delà de deux jours. */
export function countdownLabel(at: Date, from = new Date()): string | null {
  const ms = at.getTime() - from.getTime();
  if (ms <= 0) return null;
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `dans ${Math.max(1, minutes)} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `dans ${hours} h`;
  if (hours < 48) return 'demain';
  return null;
}

/** Clé `AAAA-MM-JJ` en heure locale (les timelines de l'API sont agrégées par jour). */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Épisodes et chapitres sur sept jours glissants finissant `offset` semaines avant aujourd'hui (0 = cette semaine). */
export function countWeek(byDay: Readonly<Record<string, number>>, offset = 0, today = new Date()): number {
  const cursor = new Date(today);
  cursor.setHours(0, 0, 0, 0);
  cursor.setDate(cursor.getDate() - 7 * offset);
  let total = 0;
  for (let i = 0; i < 7; i += 1) {
    total += byDay[dayKey(cursor)] ?? 0;
    cursor.setDate(cursor.getDate() - 1);
  }
  return total;
}

export const DEFAULT_WEEKLY_GOAL = 7;
export const MAX_WEEKLY_GOAL = 70;
/** Objectif de la semaine, borné comme sur le site (`Actunime-Web/src/lib/suivi-progress.ts`). */
export function clampGoal(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_WEEKLY_GOAL;
  return Math.min(MAX_WEEKLY_GOAL, Math.max(1, Math.round(value)));
}

/** Progressions depuis le lundi de la semaine en cours (objectif de la semaine, comme le site). */
export function countThisWeek(byDay: Readonly<Record<string, number>>, today = new Date()): number {
  const cursor = new Date(today);
  cursor.setHours(0, 0, 0, 0);
  cursor.setDate(cursor.getDate() - ((cursor.getDay() + 6) % 7));
  let total = 0;
  while (cursor.getTime() <= today.getTime()) {
    total += byDay[dayKey(cursor)] ?? 0;
    cursor.setDate(cursor.getDate() + 1);
  }
  return total;
}
