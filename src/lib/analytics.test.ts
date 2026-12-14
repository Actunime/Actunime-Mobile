import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function load(websiteId = 'site-mobile') {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_UMAMI_WEBSITE_ID', websiteId);
  vi.stubEnv('EXPO_PUBLIC_WEB_URL', 'https://beta.example');
  const analytics = await import('./analytics');
  await analytics.configureAnalytics({
    userAgent: analytics.userAgentFor('0.1.0-beta.42', 34),
    screen: () => '412x915',
    storage: { getItem: async () => null, setItem: async () => undefined },
  });
  return analytics;
}

const fetchMock = vi.fn();

function sent() {
  return fetchMock.mock.calls.map(([url, init]) => ({
    url,
    headers: (init as RequestInit).headers as Record<string, string>,
    body: JSON.parse((init as RequestInit).body as string),
  }));
}

async function flush() {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

describe('analytics (app)', () => {
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue({ json: async () => ({ cache: 'jeton-cache' }) });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('se présente avec son propre agent, que le filtre anti-robots d’Umami accepte', async () => {
    const analytics = await load();
    expect(analytics.userAgentFor('0.1.0-beta.42', 34)).toBe('Actunime-Mobile/0.1.0-beta.42 (Android 34)');
  });

  it('reconnaît l’écran d’où part une action', async () => {
    const analytics = await load();
    expect(analytics.pageSource('/')).toBe('suivi');
    expect(analytics.pageSource('/media/anime/123')).toBe('fiche');
    expect(analytics.pageSource('/person/9')).toBe('fiche-liee');
    expect(analytics.pageSource('/member/pseudo')).toBe('profil');
    expect(analytics.pageSource('/reading')).toBe('lecture');
    expect(analytics.pageSource('/settings/theme')).toBe('settings');
  });

  it('envoie un écran vu au relais du site, sans paramètre sensible, puis réutilise le jeton de session', async () => {
    const analytics = await load();
    analytics.trackScreen('/auth/callback?code=secret');
    await flush();
    analytics.trackScreen('/media/anime/1');
    await flush();
    const [first, second] = sent();
    expect(first.url).toBe('https://beta.example/a/api/send');
    expect(first.headers['User-Agent']).toContain('Actunime-Mobile/');
    expect(first.body.payload).toMatchObject({ website: 'site-mobile', hostname: 'app.actunime.fr', url: '/auth/callback?code=[Filtered]', screen: '412x915' });
    expect(second.headers['x-umami-cache']).toBe('jeton-cache');
  });

  it('n’envoie plus rien dès l’opposition', async () => {
    const analytics = await load();
    analytics.setAudienceObjection(true);
    analytics.trackEvent('liste-ajout', { type: 'anime' });
    analytics.trackScreen('/list');
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(analytics.isAudienceMeasured()).toBe(false);
  });

  it('n’envoie rien sans identifiant de site', async () => {
    const analytics = await load('');
    analytics.trackEvent('recherche');
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('joint l’écran de départ à chaque événement', async () => {
    const analytics = await load();
    analytics.trackScreen('/media/manga/5');
    await flush();
    fetchMock.mockClear();
    analytics.trackEvent('favori', { sens: 'ajout' });
    await flush();
    expect(sent()[0].body.payload).toMatchObject({ name: 'favori', data: { depuis: 'fiche', sens: 'ajout' } });
  });
});
