import { describe, expect, it } from 'vitest';

import { getStatsPeriod, localDay, setStatsPeriod } from './stats-period-store';

describe('période des statistiques', () => {
  it('se choisit puis revient à depuis toujours', () => {
    expect(getStatsPeriod()).toBeUndefined();
    setStatsPeriod({ from: '2026-01-01', to: '2026-12-27' });
    expect(getStatsPeriod()).toEqual({ from: '2026-01-01', to: '2026-12-27' });
    setStatsPeriod(undefined);
    expect(getStatsPeriod()).toBeUndefined();
  });

  it('garde la journée locale', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
