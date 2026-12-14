import { describe, expect, it } from 'vitest';

import { formatDuration, formatPercent, formatScore, labelFor, plural } from './insights';

describe('statistiques de liste', () => {
  it('écrit une durée en jours, heures ou minutes', () => {
    expect(formatDuration(14460)).toBe('10 j 1 h');
    expect(formatDuration(2880)).toBe('2 j');
    expect(formatDuration(120)).toBe('2 h');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(-3)).toBe('0 min');
  });

  it('écrit un pourcentage, une note et un pluriel', () => {
    expect(formatPercent(0.666)).toBe('67 %');
    expect(formatScore(7.25)).toBe('7,3');
    expect(plural(1, 'œuvre')).toBe('1 œuvre');
    expect(plural(3, 'œuvre')).toBe('3 œuvres');
  });

  it('donne le libellé d’une décennie ou d’une clé inconnue', () => {
    expect(labelFor('decade', '1990')).toBe('1990s');
    expect(labelFor('source', 'INCONNUE')).toBe('INCONNUE');
  });
});
