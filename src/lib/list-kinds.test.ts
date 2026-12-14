import { describe, expect, it } from 'vitest';

import { LIST_KINDS, isListKind, listHref } from './list-kinds';

describe('types de Ma liste', () => {
  it('propose animes puis mangas, chacun avec libellé, aide et icône', () => {
    expect(LIST_KINDS.map((kind) => kind.value)).toEqual(['anime', 'manga']);
    for (const kind of LIST_KINDS) {
      expect(kind.label.length).toBeGreaterThan(0);
      expect(kind.hint.length).toBeGreaterThan(0);
      expect(kind.icon).toBe(kind.value);
    }
  });

  it('reconnaît un type de liste valide, et seulement lui', () => {
    expect(isListKind('anime')).toBe(true);
    expect(isListKind('manga')).toBe(true);
    expect(isListKind('character')).toBe(false);
    expect(isListKind('')).toBe(false);
    expect(isListKind(undefined)).toBe(false);
  });

  it('construit la route de Ma liste avec le type en paramètre', () => {
    expect(listHref('anime')).toBe('/list?kind=anime');
    expect(listHref('manga')).toBe('/list?kind=manga');
  });
});
