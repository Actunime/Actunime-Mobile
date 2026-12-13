import { afterEach, describe, expect, it, vi } from 'vitest';

import { dismissUndo, offerUndo, runUndo, UNDO_MS, useUndoOffer } from './undo-store';

vi.mock('react', () => ({ useSyncExternalStore: (_s: unknown, get: () => unknown) => get() }));

afterEach(() => dismissUndo());

describe('undo-store', () => {
  it('défait le dernier geste une seule fois', () => {
    const undo = vi.fn();
    offerUndo('Ép. 4 marqué vu', undo);
    runUndo();
    runUndo();
    expect(undo).toHaveBeenCalledTimes(1);
  });
  it('se retire seul après le délai', () => {
    vi.useFakeTimers();
    offerUndo('Ép. 4 marqué vu', () => undefined);
    expect(useUndoOffer()?.message).toBe('Ép. 4 marqué vu');
    vi.advanceTimersByTime(UNDO_MS + 1);
    expect(useUndoOffer()).toBeNull();
    vi.useRealTimers();
  });
  it('un nouveau geste remplace le précédent', () => {
    const first = vi.fn();
    const second = vi.fn();
    offerUndo('a', first);
    offerUndo('b', second);
    runUndo();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
