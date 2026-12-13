import type { IMedia } from './api';

/** Ce qui manque à une fiche, dit en mots, dans l'ordre où un membre le remarque (E206). */
export function missingFields(media: IMedia, sequel = false): string[] {
  const missing: string[] = [];
  if (!media.posterUrl) missing.push("l'affiche");
  if (!media.synopsis && !sequel) missing.push('le synopsis');
  if (!media.genres?.length) missing.push('les genres');
  if (!media.date?.start) missing.push('la date de début');
  if (!media.format || media.format === 'UNKNOWN') missing.push('le format');
  if (!media.status || media.status === 'UNKNOWN') missing.push('le statut');
  return missing;
}

/** « Il manque le synopsis et la date de début », ou `null` si rien ne manque. */
export function missingSentence(missing: readonly string[]): string | null {
  if (missing.length === 0) return null;
  if (missing.length === 1) return `Il manque ${missing[0]}`;
  return `Il manque ${missing.slice(0, -1).join(', ')} et ${missing.at(-1)}`;
}
