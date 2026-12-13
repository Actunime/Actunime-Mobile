import { describe, expect, it } from 'vitest';
import { missingFields, missingSentence } from './media-missing';

describe('missingFields', () => {
  it('dit ce qui manque en mots', () => {
    const missing = missingFields({ posterUrl: 'x', genres: [{}], format: 'TV', status: 'AIRING' } as never);
    expect(missingSentence(missing)).toBe('Il manque le synopsis et la date de début');
  });
  it("n'exige pas de synopsis pour une suite", () => {
    expect(missingFields({ posterUrl: 'x', genres: [{}], format: 'TV', status: 'AIRING', date: { start: '2020' } } as never, true)).toEqual([]);
    expect(missingSentence([])).toBeNull();
  });
});
