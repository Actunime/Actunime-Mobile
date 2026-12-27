import { AnimeFormatObj, MangaFormatObj, MediaSourceObj, type IListStatus } from '@actunime/types';
import { STATE_COLOR } from './state-tone';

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

export const STATUS_META: Record<IListStatus, { label: string; color: string }> = {
  WATCHING: { label: 'En cours', color: STATE_COLOR.progress },
  READING: { label: 'En lecture', color: STATE_COLOR.progress },
  COMPLETED: { label: 'Terminé', color: STATE_COLOR.done },
  ON_HOLD: { label: 'En pause', color: STATE_COLOR.waiting },
  DROPPED: { label: 'Abandonné', color: STATE_COLOR.stopped },
  PLAN_TO_WATCH: { label: 'Planifié', color: STATE_COLOR.planned },
  PLAN_TO_READ: { label: 'Planifié', color: STATE_COLOR.planned },
};

export const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] as const;

/** 12 → « 12 jours » ; 140 → « 5 mois » ; 800 → « 2,2 ans ». */
export function formatSpan(days: number): string {
  if (days < 1) return 'moins d’un jour';
  if (days < 60) return `${days} jour${days > 1 ? 's' : ''}`;
  if (days < 730) return `${Math.round(days / 30)} mois`;
  return `${(days / 365).toFixed(1).replace('.', ',').replace(',0', '')} ans`;
}

/** « 2026-03-04 » → « 4 mars 2026 ». */
export function formatDay(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
