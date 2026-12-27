import type { IInsightRange } from '@actunime/types';
import { useSyncExternalStore } from 'react';

/** Période choisie dans les statistiques, commune aux onglets Animes et Mangas ; absente = depuis toujours. */
let current: IInsightRange | undefined;
const listeners = new Set<() => void>();

export function setStatsPeriod(range?: IInsightRange): void {
  current = range;
  listeners.forEach((listener) => listener());
}

export const getStatsPeriod = (): IInsightRange | undefined => current;

export const useStatsPeriod = (): IInsightRange | undefined =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, getStatsPeriod);

/** Journée locale d'une date, AAAA-MM-JJ. */
export function localDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
