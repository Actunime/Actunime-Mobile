import type { LogoIconName } from '@/components/nav/logo-icons.data';
import { Tw } from '@/constants/theme';

import type { IListEntry, ListStatus, MediaKind } from './api';
import { ANIME_FORMAT_LABELS, MANGA_FORMAT_LABELS } from './media';
import { KIND_COLOR, STATE_COLOR, type StateTone } from './state-tone';

/** Icône, couleur et libellé court de chaque statut de liste (`LIST_STATUS_DISPLAY` de `@actunime/ui`). */
const meta = (tone: StateTone, icon: LogoIconName, short: string) => ({ tone, icon, short, color: STATE_COLOR[tone] });

export const LIST_STATUS_META: Record<ListStatus, { tone: StateTone; icon: LogoIconName; color: string; short: string }> = {
  WATCHING: meta('progress', 'encours', 'En cours'),
  READING: meta('progress', 'lecture', 'En cours'),
  COMPLETED: meta('done', 'check', 'Terminé'),
  ON_HOLD: meta('waiting', 'pause', 'En pause'),
  DROPPED: meta('stopped', 'abandon', 'Abandonné'),
  PLAN_TO_WATCH: meta('planned', 'planifie', 'Planifié'),
  PLAN_TO_READ: meta('planned', 'planifie', 'Planifié'),
};

export const ALL_STATUS_META = { icon: 'dashboard' as LogoIconName, color: Tw.color.primary };

/** Barres de progression et points d'avatar : la couleur du statut, jamais une autre nuance. */
export const LIST_STATUS_BAR = Object.fromEntries(
  Object.entries(LIST_STATUS_META).map(([status, { color }]) => [status, color]),
) as Record<ListStatus, string>;

/** Point coloré du statut de diffusion (`MEDIA_STATUS_TONE` de `@actunime/ui`). */
export const MEDIA_STATUS_COLOR: Record<string, string> = {
  AIRING: STATE_COLOR.progress,
  ENDED: STATE_COLOR.done,
  PAUSED: STATE_COLOR.waiting,
  POSTONED: STATE_COLOR.waiting,
  STOPPED: STATE_COLOR.stopped,
  SOON: STATE_COLOR.planned,
  UNKNOWN: STATE_COLOR.idle,
};

const NOVELS = new Set(['LIGHT_NOVEL', 'WEB_LOVEL', 'WEB_NOVEL']);

/** Icône, couleur de famille et mot d'un format ; un format inconnu dit simplement « Anime » ou « Manga ». */
export function formatDisplay(kind: MediaKind, format?: string | null): { label: string; icon: LogoIconName; color: string } {
  const labels = kind === 'anime' ? ANIME_FORMAT_LABELS : MANGA_FORMAT_LABELS;
  const known = format && format !== 'UNKNOWN' && format !== 'OTHER' ? format : undefined;
  const label = known ? (labels[known] ?? known) : kind === 'anime' ? 'Anime' : 'Manga';
  if (kind === 'manga') return known && NOVELS.has(known) ? { label, icon: 'roman', color: KIND_COLOR.roman } : { label, icon: 'manga', color: KIND_COLOR.manga };
  return { label, icon: known === 'FILM' ? 'film' : known === 'SPECIAL' ? 'special' : 'anime', color: KIND_COLOR.anime };
}

/** Texte de la pastille de progression : « 7/12 », « 34 ch. », « ★ 9 », ou le mot du statut quand il n'y a rien à compter. */
export function pillText(entry: IListEntry, kind: MediaKind, total?: number): string {
  const { tone, short } = LIST_STATUS_META[entry.status];
  const done = (kind === 'anime' ? entry.episodesWatched : entry.chaptersRead) ?? 0;
  if (tone === 'done') return entry.score ? `★ ${entry.score}` : short;
  if (tone === 'planned' || !done) return short;
  return total ? `${done}/${total}` : `${done} ${kind === 'anime' ? 'ép.' : 'ch.'}`;
}

/** Les badges de gauche tiennent-ils avec leur mot ? Même calcul que le site : sinon, un seul badge d'icônes. */
export function badgesFold(labels: string[], signal: string | null, width: number): boolean {
  if (labels.length > 1 && signal) return true;
  const all = signal ? [...labels, signal] : labels;
  return all.reduce((sum, label) => sum + 33 + label.length * 5.8, -3) > width;
}
