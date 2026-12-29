import { beforeEach, describe, expect, it, vi } from 'vitest';

const memory = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: async (key: string) => data[key] ?? null,
    setItem: async (key: string, value: string) => void (data[key] = value),
  };
};

describe('accord au suivi des erreurs', () => {
  beforeEach(() => vi.resetModules());

  it('rien sans réponse, retenu après un accord, coupé après un refus', async () => {
    const storage = memory();
    const first = await import('./error-consent');
    await first.loadErrorConsent(storage);
    expect(first.hasErrorConsent()).toBe(false);
    const heard = vi.fn();
    first.onErrorConsentChange(heard);
    first.setErrorConsent(true);
    expect(first.hasErrorConsent()).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);

    vi.resetModules();
    const relaunched = await import('./error-consent');
    await relaunched.loadErrorConsent(storage);
    expect(relaunched.hasErrorConsent()).toBe(true);
    relaunched.setErrorConsent(false);
    expect(relaunched.hasErrorConsent()).toBe(false);
  });

  it('l’accord aux statistiques ne vaut pas accord aux erreurs', async () => {
    const mod = await import('./error-consent');
    await mod.loadErrorConsent(memory({ actunime_audience_consent: JSON.stringify({ version: 1, savedAt: Date.now(), accepted: true }) }));
    expect(mod.hasErrorConsent()).toBe(false);
  });
});
