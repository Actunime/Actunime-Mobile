import { useSyncExternalStore } from 'react';

/** Un geste réversible venant d'être fait : le message, et ce qui le défait (règle G1). */
export interface IUndoable {
  id: number;
  message: string;
  undo: () => void;
}

/** Durée pendant laquelle « Annuler » reste proposé. */
export const UNDO_MS = 5000;

let current: IUndoable | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/** Propose « Annuler » pour le dernier geste ; un geste nouveau remplace le précédent. */
export function offerUndo(message: string, undo: () => void): void {
  if (timer) clearTimeout(timer);
  const offer = { id: nextId++, message, undo };
  current = offer;
  timer = setTimeout(() => {
    if (current?.id === offer.id) dismissUndo();
  }, UNDO_MS);
  emit();
}

export function dismissUndo(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  current = null;
  emit();
}

/** Défait le geste proposé, une seule fois. */
export function runUndo(): void {
  const offer = current;
  dismissUndo();
  offer?.undo();
}

export function useUndoOffer(): IUndoable | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
