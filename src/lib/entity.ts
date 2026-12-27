import { CharacterRoleObj, type ICharacterRole } from '@actunime/types';
import { entityDraftOf, type IQuickEntitySource } from '@actunime/validations';
import type { EntityKind, EntityRelation, IRelated } from './api';
import { formatLongDate } from './media';

/** Libellés français des champs d'un personnage, d'une musique, d'une société (`*Obj` des types partagés). */
export const CHARACTER_ROLE_LABELS: Record<string, string> = {
  PRINCIPAL: 'Principal',
  SECONDAIRE: 'Secondaire',
  FIGURANT: 'Figurant',
  ANTAGONISTE: 'Antagoniste',
  SOUTIEN: 'Soutien',
};
export const CHARACTER_GENDER_LABELS: Record<string, string> = {
  MASCULIN: 'Masculin',
  FEMININ: 'Féminin',
  NEUTRE: 'Neutre',
  TRANSGENRE: 'Transgenre',
  NON_BINAIRE: 'Non binaire',
  GENRE_FLUIDE: 'Genre fluide',
  AUTRE: 'Autre',
};
export const CHARACTER_SPECIES_LABELS: Record<string, string> = {
  HUMAIN: 'Humain',
  ELFE: 'Elfe',
  NAIN: 'Nain',
  LEZARD: 'Lézard',
  DRAGON: 'Dragon',
  ORC: 'Orc',
  AUTRE: 'Autre',
};
export const TRACK_TYPE_LABELS: Record<string, string> = { OPENING: 'Opening', ENDING: 'Ending', BGM: 'BGM', INSERT: 'INSERT' };
export const COMPANY_TYPE_LABELS: Record<string, string> = {
  STUDIO: 'Studio',
  PRODUCER: 'Producteur',
  PUBLISHER: 'Editeur',
  LABEL: 'Label',
};

const ENTITY_KINDS: readonly string[] = ['character', 'person', 'track', 'company'] satisfies EntityKind[];

/** Vrai pour un type de fiche qui n'est pas une œuvre (paramètre d'adresse à vérifier). */
export const isEntityKind = (kind: string): kind is EntityKind => ENTITY_KINDS.includes(kind);

export const entityId = (entity: { id: string }): string => entity.id;

export const entityName = (entity?: IRelated | null): string => entity?.name?.original?.trim() || 'Sans nom';

/** Visuel d'une entité : avatar (personnage, personne), pochette (musique) ou logo (société). */
export const entityImage = (entity?: IRelated | null): string | null =>
  entity?.avatarUrl ?? entity?.coverUrl ?? entity?.logoUrl ?? null;

/** Initiales d'un nom (deux mots au plus) : visuel d'une société sans logo, au lieu d'une icône générique (L10). */
export function initialsOf(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('');
}

/** Pastille sous le nom : rôle d'un personnage, type d'une musique ou d'une société. */
export function entityBadge(kind: EntityKind, entity?: IRelated | null): string | undefined {
  if (!entity) return undefined;
  if (kind === 'character') return entity.role ? (CHARACTER_ROLE_LABELS[entity.role] ?? entity.role) : undefined;
  if (kind === 'track') return entity.type ? (TRACK_TYPE_LABELS[entity.type] ?? entity.type) : undefined;
  if (kind === 'company') return entity.type ? (COMPANY_TYPE_LABELS[entity.type] ?? entity.type) : undefined;
  return undefined;
}

export interface IEntityRow {
  label: string;
  value: string;
}

/** Lignes d'informations de la fiche (colonne latérale du site) : espèce, genre, âge, naissance, sortie, fondation. */
export function entityInfoRows(kind: EntityKind, entity?: IRelated | null): IEntityRow[] {
  if (!entity) return [];
  const rows: (IEntityRow | null)[] = [];
  if (kind === 'character') {
    rows.push(
      entity.species ? { label: 'Espèce', value: CHARACTER_SPECIES_LABELS[entity.species] ?? entity.species } : null,
      entity.gender ? { label: 'Genre', value: CHARACTER_GENDER_LABELS[entity.gender] ?? entity.gender } : null,
      entity.age !== undefined && entity.age !== null ? { label: 'Âge', value: String(entity.age) } : null,
    );
  } else if (kind === 'person') {
    const { birthDate, deathDate } = entityDraftOf(entity as IQuickEntitySource, kind);
    const born = formatLongDate(birthDate);
    const died = formatLongDate(deathDate);
    rows.push(born ? { label: 'Naissance', value: born } : null, died ? { label: 'Décès', value: died } : null);
  } else if (kind === 'track') {
    const released = formatLongDate(entityDraftOf(entity as IQuickEntitySource, kind).date);
    rows.push(released ? { label: 'Sortie', value: released } : null);
  } else {
    const year = entityDraftOf(entity as IQuickEntitySource, kind).date?.slice(0, 4);
    rows.push(year ? { label: 'Fondée', value: year } : null);
  }
  return rows.filter((row): row is IEntityRow => row !== null);
}

export type RelatedKind = 'anime' | 'manga' | EntityKind;

export interface IEntitySection {
  relation: EntityRelation;
  title: string;
  /** Nature des éléments, pour savoir où ils mènent. */
  itemKind: RelatedKind;
}

/** Sections d'une fiche d'entité, dans l'ordre et avec les titres du site. */
export const ENTITY_SECTIONS: Record<EntityKind, IEntitySection[]> = {
  character: [
    { relation: 'animes', title: 'Animes', itemKind: 'anime' },
    { relation: 'mangas', title: 'Mangas', itemKind: 'manga' },
    { relation: 'actors', title: 'Doubleurs', itemKind: 'person' },
  ],
  person: [
    { relation: 'animes', title: 'Animes', itemKind: 'anime' },
    { relation: 'mangas', title: 'Mangas', itemKind: 'manga' },
    { relation: 'characters', title: 'Personnages doublés', itemKind: 'character' },
    { relation: 'tracks', title: 'Musiques', itemKind: 'track' },
  ],
  track: [
    { relation: 'animes', title: 'Diffusée dans', itemKind: 'anime' },
    { relation: 'artists', title: 'Artistes', itemKind: 'person' },
  ],
  company: [
    { relation: 'animes', title: 'Animes', itemKind: 'anime' },
    { relation: 'mangas', title: 'Mangas', itemKind: 'manga' },
  ],
};

/** Adresse de la fiche sur le site, pour la partager. */
export const ENTITY_SITE_PATH: Record<EntityKind, string> = { character: 'personnages', person: 'personnes', track: 'musiques', company: 'societes' };

/** Ce qui manque à une fiche, dit en mots, dans l'ordre où un membre le remarque (comme `missingFields` pour une œuvre). */
export function missingEntityFields(kind: EntityKind, entity: IRelated): string[] {
  const missing: string[] = [];
  if (!entity.description?.trim()) missing.push('la description');
  if (!entityImage(entity)) missing.push("l'image");
  if (entityInfoRows(kind, entity).length === 0) missing.push('des informations');
  return missing;
}

/** Personnes qu'on peut rattacher à la fiche : doubleurs d'un personnage, artistes d'une musique. */
export const ADDABLE_RELATION: Partial<Record<EntityKind, { relation: 'actors' | 'artists'; label: string; empty: string }>> = {
  character: { relation: 'actors', label: 'Ajouter un doubleur', empty: 'Aucun doubleur enregistré pour ce personnage.' },
  track: { relation: 'artists', label: 'Ajouter un artiste', empty: 'Aucun artiste enregistré pour cette musique.' },
};

/** Libellé de l'écran de liste « Voir tout » d'une relation d'une œuvre. */
export const MEDIA_RELATION_TITLES: Record<'characters' | 'staffs' | 'tracks' | 'companies', string> = {
  characters: 'Personnages',
  staffs: 'Staff',
  tracks: 'Musiques',
  companies: 'Sociétés',
};

export interface IVoice {
  id: string;
  name: string;
  imageUrl?: string | null;
}

interface IVoiceSource {
  actors?: { id: string; data?: { name?: { original?: string }; avatarUrl?: string | null } | null }[] | null;
  data?: { actors?: IVoiceSource['actors'] } | null;
}

/**
 * Doubleurs d'un personnage dans une œuvre (ADR-026) : ceux du lien s'il en porte, sinon ceux de la fiche,
 * comme sur le site. Les personnes sans nom chargé sont écartées.
 */
export function voicesOfLink(link: IVoiceSource): IVoice[] {
  const actors = link.actors ?? link.data?.actors ?? [];
  return actors.flatMap((actor) =>
    actor.data?.name?.original ? [{ id: actor.id, name: actor.data.name.original, imageUrl: actor.data.avatarUrl ?? null }] : [],
  );
}

/** Une ligne « Voix : A, B » (deux noms au plus) pour les cartes qui n'ont qu'une ligne de sous-titre. */
export function voiceLine(link: IVoiceSource): string | undefined {
  const names = voicesOfLink(link).map((voice) => voice.name);
  if (!names.length) return undefined;
  return `Voix : ${names.slice(0, 2).join(', ')}${names.length > 2 ? '…' : ''}`;
}

/** Rôle du personnage dans une œuvre (« Principal », « Secondaire »), lu dans les personnages de l'œuvre (E211). */
export function characterRoleIn(work: { characters?: { id?: string; role?: string }[] } | null | undefined, characterId: string): string | undefined {
  const role = work?.characters?.find((character) => character.id === characterId)?.role;
  return role ? (CharacterRoleObj[role as ICharacterRole]?.label ?? role) : undefined;
}

/** Poste d'une personne dans une œuvre (identifiant de métadonnée), lu dans le staff de l'œuvre (E211). */
export function staffJobIn(work: { staffs?: { id?: string; job?: number | string }[] } | null | undefined, personId: string): number | undefined {
  const job = work?.staffs?.find((staff) => staff.id === personId)?.job;
  return job === undefined || job === null ? undefined : Number(job);
}

/** Doubleurs, artistes, personnages doublés : l'API les enveloppe (`{ id, language, data: { name, avatarUrl } }`). */
export function unwrapRelated(item: IRelated & { data?: IRelated }): IRelated {
  if (!item.data || typeof item.data !== 'object') return item;
  const { data, ...relation } = item;
  return { ...data, ...relation, id: relation.id ?? data.id } as IRelated;
}
