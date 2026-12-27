import { buildQuickImage, type IQuickChange } from '@actunime/validations';

import type { IMedia, MediaKind } from './api';

/** Ce que le membre peut corriger depuis l'app sur une fiche existante. */
export interface IMediaDraft {
  synopsis: string;
  total?: number;
  status?: string;
  start: string | null;
  end: string | null;
}

export function draftOf(media: IMedia, kind: MediaKind): IMediaDraft {
  return {
    synopsis: media.synopsis ?? '',
    total: kind === 'manga' ? media.chaptersInfo?.total : media.episodesInfo?.total,
    status: media.status,
    start: media.date?.start ? String(media.date.start) : null,
    end: media.date?.end ? String(media.date.end) : null,
  };
}

const sameDay = (a: string | null, b: string | null) => (a ?? '').slice(0, 10) === (b ?? '').slice(0, 10);

/**
 * Corps `mainDependency` d'une proposition de mise à jour : seulement les champs que le membre a changés
 * (l'API compare à la fiche et ne retient que les différences). Vide : rien à proposer.
 */
export function buildMediaUpdate(kind: MediaKind, original: IMediaDraft, draft: IMediaDraft): Record<string, unknown> {
  const update: Record<string, unknown> = {};
  if (draft.synopsis.trim() !== original.synopsis.trim()) update.synopsis = draft.synopsis.trim();
  // Vidé = `null`, que l'API comprend comme « à effacer » (B145).
  if ((draft.total ?? null) !== (original.total ?? null)) {
    update[kind === 'manga' ? 'chaptersInfo' : 'episodesInfo'] = { total: draft.total ?? null };
  }
  if ((draft.status ?? null) !== (original.status ?? null)) update.status = draft.status ?? null;
  const date: Record<string, string | null> = {};
  // L'API attend des jours (AAAA-MM-JJ), pas des horodatages.
  if (!sameDay(draft.start, original.start)) date.start = draft.start?.slice(0, 10) || null;
  if (!sameDay(draft.end, original.end)) date.end = draft.end?.slice(0, 10) || null;
  if (Object.keys(date).length > 0) update.date = date;
  return update;
}

/** Relations qu'un membre peut ajouter à une fiche depuis l'app. */
export type RelationKind = 'tracks' | 'companies' | 'characters' | 'staffs';

export interface IRelationPick {
  id: string;
  /** Musique : épisodes concernés (ouverture sur les épisodes 1 à 12, par exemple), facultatifs. */
  startEpisode?: number;
  endEpisode?: number;
  /** Personnage : rôle dans l'œuvre (`PRINCIPAL`…), obligatoire côté app. */
  role?: string;
  /** Staff : identifiant du poste (métadonnée `JOB`), obligatoire. */
  job?: number;
}

/** Corps d'une proposition qui ajoute une relation (musique, société) à une fiche existante, sans toucher à ses champs. */
export function buildRelationAdd(what: RelationKind, pick: IRelationPick): Record<string, unknown> {
  if (what === 'companies') return { companies: [{ id: pick.id }] };
  if (what === 'staffs') return { staffs: [{ id: pick.id, job: pick.job }] };
  if (what === 'characters') return { characters: [pick.role ? { id: pick.id, role: pick.role } : { id: pick.id }] };
  const track: Record<string, unknown> = { id: pick.id };
  // 0 = champ laissé vide (le sélecteur affiche 0 tant qu'on n'a rien choisi).
  if (pick.startEpisode && pick.startEpisode > 0) track.startEpisode = pick.startEpisode;
  if (pick.endEpisode && pick.endEpisode > 0) track.endEpisode = pick.endEpisode;
  return { tracks: [track] };
}

export interface IRelationCreate {
  /** Nom ou titre de l'élément à créer. */
  name: string;
  /** Type de la musique (`OPENING`…) ou de la société (`STUDIO`…) ; sans objet pour un personnage. */
  type?: string;
  /** Personnage : rôle dans l'œuvre (porté par la relation) et genre (facultatif). */
  role?: string;
  gender?: string;
  job?: number;
  startEpisode?: number;
  endEpisode?: number;
}

/**
 * Proposition qui CRÉE l'élément manquant avec le strict minimum (nom et type) et le rattache à la fiche : l'élément
 * est une dépendance de la proposition, désignée par un identifiant provisoire `temp_…` que l'API remplace à la validation.
 */
export function buildRelationCreate(what: RelationKind, input: IRelationCreate, tempId = newTempId()): Record<string, unknown> {
  const name = { original: input.name.trim() };
  const entityType = what === 'tracks' ? 'Track' : what === 'companies' ? 'Company' : what === 'staffs' ? 'Person' : 'Character';
  const mainDependency: Record<string, unknown> =
    what === 'characters' ? { name, ...(input.gender ? { gender: input.gender } : {}) } : what === 'staffs' ? { name } : { name, type: input.type };
  const dependency = { tempId, entityType, mainDependency };
  const relation = buildRelationAdd(what, { id: tempId, startEpisode: input.startEpisode, endEpisode: input.endEpisode, role: input.role, job: input.job });
  return { ...relation, dependencies: [dependency] };
}

export function newTempId(): string {
  return `temp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Tout ce que le membre a changé sur un anime ou un manga, en une seule proposition ; vide : rien à envoyer. */
export function mediaChanges(kind: MediaKind, original: IMediaDraft, draft: IMediaDraft, images: { poster: string | null; banner: string | null }): IQuickChange[] {
  const main = buildMediaUpdate(kind, original, draft);
  return [
    ...(Object.keys(main).length > 0 ? [{ key: 'fields', label: 'Informations', main }] : []),
    ...(images.poster ? [{ key: 'poster', label: 'Affiche', relation: buildQuickImage('POSTER', images.poster) }] : []),
    ...(images.banner ? [{ key: 'banner', label: 'Bannière', relation: buildQuickImage('BANNER', images.banner) }] : []),
  ];
}
