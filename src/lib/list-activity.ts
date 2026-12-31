import {
  getMediaTitle,
  type IActivity,
  type IActivityTarget,
  type IAnime,
  type IListStatus,
  type IManga,
} from '@actunime/types';

import type { LogoIconName } from '@/components/nav/logo-icons.data';
import type { MediaKind } from '@/lib/api';
import { LIST_STATUS_META } from '@/lib/list-status';
import type { StateTone } from '@/lib/state-tone';

// Copie de `ui/src/lib/list-activity.ts` (E248) : les mêmes phrases sur le site et dans l'app, à reporter des deux côtés.

export interface IListActivitySummary {
  /** Ce qui s'est passé, en quelques mots : « Anime terminé », « Épisode 10 vu ». */
  headline: string;
  icon: LogoIconName;
  /** Couleur de l'icône ; sans elle, l'icône prend celle du texte. */
  tone?: StateTone;
  /** Statut choisi à l'ajout : « Ajout à la liste » suivi de « Terminé ». */
  status?: IListStatus;
  kind: MediaKind;
  progress?: {
    from: number;
    done: number;
    total?: number;
    /** Épisodes ou chapitres déjà sortis : la barre s'y rapporte quand le total est inconnu. */
    available?: number;
    tone: StateTone;
  };
  score?: { value: number; from?: number };
}

const num = (value: unknown): number | undefined => (typeof value === 'number' ? value : undefined);

const isListStatus = (value: unknown): value is IListStatus =>
  typeof value === 'string' && value in LIST_STATUS_META;

/** L'œuvre visée par une activité de liste ou de favoris. */
export function getActivityMedia(activity: IActivity): IActivityTarget | undefined {
  return activity.targets?.find((target) => target.type === 'Anime' || target.type === 'Manga');
}

/** Nom de la fiche visée, quel que soit son type. */
export function getTargetName(target?: IActivityTarget): string | undefined {
  const entity = target?.target as { title?: IAnime['title']; name?: unknown } | null | undefined;
  if (!entity) return undefined;
  if (entity.title) return getMediaTitle(entity.title) || undefined;
  if (typeof entity.name === 'string') return entity.name;
  const name = entity.name as { first?: string; last?: string; default?: string } | undefined;
  return name?.default || [name?.first, name?.last].filter(Boolean).join(' ') || undefined;
}

function progressHeadline(kind: MediaKind, from: number, done: number): string {
  const unit = kind === 'anime' ? 'pisode' : 'hapitre';
  const first = kind === 'anime' ? 'É' : 'C';
  const verb = kind === 'anime' ? 'vu' : 'lu';
  if (done < from) return `Progression ramenée à ${done}`;
  const count = done - from;
  if (count <= 1) return `${first}${unit} ${done} ${verb}`;
  return `${first}${unit}s ${from + 1} ${count === 2 ? 'et' : 'à'} ${done} ${verb}s`;
}

function statusHeadline(kind: MediaKind, status: IListStatus, old: IListStatus | undefined): string {
  switch (LIST_STATUS_META[status].tone) {
    case 'done':
      return kind === 'anime' ? 'Anime terminé' : 'Manga terminé';
    case 'waiting':
      return 'Mis en pause';
    case 'stopped':
      return 'Abandonné';
    case 'planned':
      return 'Planifié';
    default:
      return !old || LIST_STATUS_META[old].tone === 'planned'
        ? kind === 'anime'
          ? 'Anime commencé'
          : 'Manga commencé'
        : 'Repris';
  }
}

function otherHeadline(kind: MediaKind, changes: string[]): string {
  const has = (...fields: string[]) => fields.some((field) => changes.includes(field));
  if (has('startedAt', 'completedAt', 'onHoldSince', 'watchedYear'))
    return kind === 'anime' ? 'Dates de visionnage modifiées' : 'Dates de lecture modifiées';
  if (has('notes')) return 'Notes personnelles modifiées';
  if (has('visibility', 'notesPublic')) return 'Visibilité modifiée';
  return 'Mise à jour de la liste';
}

/**
 * Dit précisément ce qu'une activité de liste raconte, d'après l'avant et l'après gardés dans `metadata` :
 * l'API n'écrit dans `describe` que le nom des champs modifiés. `null` pour une activité d'une autre famille.
 */
export function describeListActivity(activity: IActivity): IListActivitySummary | null {
  const media = getActivityMedia(activity);
  const meta = activity.metadata ?? {};
  const kind: MediaKind = (media?.type ?? meta.mediaType) === 'Manga' ? 'manga' : 'anime';

  if (activity.action === 'FAVORIS_ADD') return { kind, headline: 'Ajout aux favoris', icon: 'heart' };
  if (activity.action === 'FAVORIS_REMOVE') return { kind, headline: 'Retrait des favoris', icon: 'heart' };
  if (activity.action === 'LIST_REMOVE') return { kind, headline: 'Retrait de la liste', icon: 'trash' };
  if (!['LIST_ADD', 'LIST_UPDATE', 'LIST_PROGRESS'].includes(activity.action)) return null;

  const status = isListStatus(meta.status) ? meta.status : undefined;
  const oldStatus = isListStatus(meta.oldStatus) ? meta.oldStatus : undefined;
  const changes = Array.isArray(meta.changes) ? (meta.changes as string[]) : [];
  const display = status && LIST_STATUS_META[status];
  const tone = display?.tone ?? 'progress';

  const done = num(kind === 'anime' ? meta.episodesWatched : meta.chaptersRead);
  const from = num(kind === 'anime' ? meta.oldEpisodesWatched : meta.oldChaptersRead) ?? 0;
  const entity = media?.target as Partial<IAnime & IManga> | null | undefined;
  const knownTotal = (kind === 'anime' ? entity?.episodesInfo?.total : entity?.chaptersInfo?.total) || undefined;
  // Un total plus petit que l'avancée du membre est un total périmé : on ne le montre pas.
  const total = knownTotal && knownTotal >= (done ?? 0) ? knownTotal : undefined;
  const released = (kind === 'anime' ? entity?.episodesInfo?.airing : entity?.chaptersInfo?.airing) || undefined;
  const available = !total && released && released >= (done ?? 0) ? released : undefined;
  const progress =
    done && tone !== 'planned' ? { from: Math.min(from, done), done, total, available, tone } : undefined;

  const value = num(meta.score) || undefined;
  const oldValue = num(meta.oldScore) || undefined;
  const scoreChanged = activity.action === 'LIST_UPDATE' && value !== oldValue && changes.includes('score');
  const score =
    value && (scoreChanged || tone === 'done')
      ? { value, from: scoreChanged && oldValue ? oldValue : undefined }
      : undefined;

  const base = { kind, progress, score, tone, icon: display?.icon ?? LIST_STATUS_META.WATCHING.icon };

  if (activity.action === 'LIST_ADD')
    return { ...base, headline: 'Ajout à la liste', status, progress: progress && { ...progress, from: 0 } };

  const statusChanged = status && (oldStatus ? oldStatus !== status : changes.includes('status'));
  if (statusChanged) return { ...base, headline: statusHeadline(kind, status, oldStatus) };
  if (changes.includes('rewatchCount')) return { ...base, headline: kind === 'anime' ? 'Anime revu' : 'Manga relu' };
  if (done !== undefined && (activity.action === 'LIST_PROGRESS' || done !== from))
    return { ...base, headline: progressHeadline(kind, from, done) };
  if (scoreChanged) {
    const headline = !value ? 'Note retirée' : oldValue ? 'Note modifiée' : 'Note donnée';
    return { ...base, headline, icon: 'etincelle', tone: undefined, progress: undefined };
  }
  return { ...base, headline: otherHeadline(kind, changes), icon: 'pencil', tone: undefined, progress: undefined };
}

/** « 34 animes et 1 manga » pour l'activité « a commencé sa liste » (E256). */
export function listStartCounts(metadata: IActivity['metadata']): string | undefined {
  const animes = num(metadata?.animes) ?? 0;
  const mangas = num(metadata?.mangas) ?? 0;
  const parts = [
    animes > 0 ? `${animes} anime${animes > 1 ? 's' : ''}` : null,
    mangas > 0 ? `${mangas} manga${mangas > 1 ? 's' : ''}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' et ') : undefined;
}
