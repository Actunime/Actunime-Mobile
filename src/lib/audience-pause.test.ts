import { describe, expect, it } from 'vitest';

import { AUDIENCE_PAUSE_MS, isAudiencePaused, needsAudienceWarning } from './audience-pause';

describe('pause de l’avertissement « Public averti » (B150)', () => {
  it('dure 24 h, puis l’avertissement revient', () => {
    const until = 1000 + AUDIENCE_PAUSE_MS;
    expect(isAudiencePaused(until, 1000)).toBe(true);
    expect(isAudiencePaused(until, until - 1)).toBe(true);
    expect(isAudiencePaused(until, until)).toBe(false);
  });

  it('ignore une valeur absente, illisible ou trop lointaine', () => {
    expect(isAudiencePaused(0, 1000)).toBe(false);
    expect(isAudiencePaused(Number.NaN, 1000)).toBe(false);
    expect(isAudiencePaused(1001 + AUDIENCE_PAUSE_MS, 1000)).toBe(false);
  });

  it('suspend « Public averti », jamais « Zone rouge »', () => {
    expect(needsAudienceWarning('MATURE', { accepted: false, paused: true })).toBe(false);
    expect(needsAudienceWarning('RED_ZONE', { accepted: false, paused: true })).toBe(true);
    expect(needsAudienceWarning('MATURE', { accepted: false, paused: false })).toBe(true);
    expect(needsAudienceWarning('RED_ZONE', { accepted: true, paused: false })).toBe(false);
    expect(needsAudienceWarning(null, { accepted: false, paused: false })).toBe(false);
  });
});
