import { AnimeFormatObj, MangaFormatObj, MediaSourceObj } from '@actunime/types';

export const WEEKDAY_FULL = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'] as const;

/** 14 460 min → « 10 j 1 h » ; sous une heure → « 45 min ». */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  if (days > 0) return hours > 0 ? `${days} j ${hours} h` : `${days} j`;
  if (hours > 0) return `${hours} h`;
  return `${total} min`;
}

export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)} %`;
}

/** 7,25 → « 7,3 » : une décimale, virgule française. */
export function formatScore(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n > 1 ? 's' : ''}`;
}

/** Libellé lisible d'une clé de format, de source ou de décennie. */
export function labelFor(kind: 'format-anime' | 'format-manga' | 'source' | 'decade', key: string): string {
  if (kind === 'decade') return `${key}s`;
  const table: Record<string, { label: string }> =
    kind === 'format-anime' ? AnimeFormatObj : kind === 'format-manga' ? MangaFormatObj : MediaSourceObj;
  return table[key]?.label ?? key;
}
