import { buildEntityImage, buildEntityUpdate, type IEntityDraft, type IQuickChange, type IQuickLink } from '@actunime/validations';

import type { EntityKind } from './api';

/** Adresses MyAnimeList et AniList : ajoutées toutes seules à l'affichage, elles ne se modifient pas à la main (comme sur le site). */
export const isAutoLink = (url: string): boolean => /myanimelist\.net|anilist\.co/.test(url);

const filled = (link: IQuickLink) => link.name.trim() !== '' || link.url.trim() !== '';

/** Lignes vides retirées, espaces compris : ce qui part vraiment. */
export const cleanEntityDraft = (draft: IEntityDraft): IEntityDraft => ({
  ...draft,
  aliases: draft.aliases.map((alias) => alias.trim()).filter(Boolean),
  links: draft.links.filter(filled).map((link) => ({ name: link.name.trim(), url: link.url.trim() })),
});

/** Ce qui empêche l'envoi, dit au membre, ou `null`. */
export function entityDraftProblem(draft: IEntityDraft): string | null {
  if (!draft.name.trim()) return 'Le nom ne peut pas être vide.';
  if (draft.birthDate && draft.deathDate && draft.birthDate > draft.deathDate) return 'La date de décès ne peut pas précéder la date de naissance.';
  if (draft.links.filter(filled).some((link) => !link.name.trim() || !/^https?:\/\/\S+\.\S+/.test(link.url.trim()))) {
    return 'Chaque lien a besoin d’un nom et d’une adresse qui commence par https://.';
  }
  return null;
}

/** Tout ce que le membre a changé, en une seule proposition ; vide : rien à envoyer. */
export function entityChanges(kind: EntityKind, original: IEntityDraft, draft: IEntityDraft, image: string | null): IQuickChange[] {
  const main = buildEntityUpdate(kind, original, cleanEntityDraft(draft));
  return [
    ...(Object.keys(main).length > 0 ? [{ key: 'fields', label: 'Informations', main }] : []),
    ...(image ? [{ key: 'image', label: 'Image', relation: buildEntityImage(kind, image) }] : []),
  ];
}
