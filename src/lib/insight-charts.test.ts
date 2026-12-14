import { describe, expect, it } from 'vitest';

import { areaPath, donutArcs, radarPoints, visibleTicks } from './insight-charts';

describe('géométrie des graphiques', () => {
  it('découpe un anneau en parts, une part seule donne un anneau plein', () => {
    const arcs = donutArcs([1, 0, 3], 50, 40, 25);
    expect(arcs[1]).toEqual({ d: '', full: false });
    expect(arcs[0]!.d.startsWith('M50 10')).toBe(true);
    expect(arcs[2]!.d).toContain('A40 40 0 1 1');
    expect(donutArcs([0, 5], 50, 40, 25)[1]).toEqual({ d: '', full: true });
    expect(donutArcs([0, 0], 50, 40, 25).every((a) => a.d === '' && !a.full)).toBe(true);
  });

  it('place les sommets du radar, le premier en haut', () => {
    const points = radarPoints([10, 5, 0, 5], 10, 100, 100, 100);
    expect(points[0]).toEqual({ x: 100, y: 0 });
    expect(points[1]).toEqual({ x: 150, y: 100 });
    expect(points[2]).toEqual({ x: 100, y: 100 });
  });

  it('trace une courbe qui ne dépasse jamais le cadre', () => {
    const { line, area, points } = areaPath([0, 10, 0, 4, 4], 200, 100, 8);
    expect(points).toHaveLength(5);
    expect(points[1]!.y).toBe(8);
    expect(area.endsWith('Z')).toBe(true);
    const ys = [...line.matchAll(/-?\d+(?:\.\d+)? (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...ys)).toBeLessThanOrEqual(92);
  });

  it('garde la première et la dernière étiquette, et celles qui ont la place', () => {
    const notes = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
    expect(visibleTicks(notes, 320)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const decades = ['1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s'];
    const kept = visibleTicks(decades, 200);
    expect(kept[0]).toBe(0);
    expect(kept[kept.length - 1]).toBe(6);
    expect(kept.length).toBeLessThan(7);
  });
});
