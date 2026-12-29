import type { ErrorEvent } from '@sentry/react-native';
import { describe, expect, it } from 'vitest';

import { ApiError } from './api-error';
import { prepareBreadcrumb, prepareEvent, scrubText } from './error-event';

const API = 'https://api.example';

describe('rapport d’erreur', () => {
  it('retire adresses, courriels et titres cités', () => {
    expect(scrubText('Échec sur https://site.example/chapitre-3?x=1 pour a@b.fr, « Mon titre »')).toBe(
      'Échec sur [adresse] pour [courriel], « … »',
    );
    expect(scrubText('intent://lecture/12 refusé')).toBe('[adresse] refusé');
  });

  it('ne garde ni compte, ni nom d’appareil, ni contenu', () => {
    const event = {
      type: undefined,
      user: { id: '1', ip_address: '1.2.3.4' },
      extra: { saisie: 'texte' },
      request: { url: 'https://site.example' },
      contexts: { device: { id: 'installation', name: 'Téléphone de Léa', model: 'Pixel 7' }, culture: { timezone: 'Europe/Paris' } },
      exception: { values: [{ type: 'TypeError', value: 'lecture de https://site.example/x' }] },
    } as unknown as ErrorEvent;
    const sent = prepareEvent(event, {}, '/media/anime/1');
    expect(sent).toEqual({
      type: undefined,
      contexts: { device: { model: 'Pixel 7' } },
      exception: { values: [{ type: 'TypeError', value: 'lecture de [adresse]' }] },
      tags: { app: 'mobile', route: '/media/anime/1' },
    });
  });

  it('laisse à l’API le suivi de ses propres refus', () => {
    expect(prepareEvent({} as ErrorEvent, { originalException: new ApiError(500, 'non') }, '/')).toBeNull();
  });

  it('fil d’Ariane : notre API seulement, sans paramètre ni pseudo', () => {
    const http = (url: string) => prepareBreadcrumb({ category: 'fetch', message: url, data: { url, method: 'GET', status_code: 200 } }, API);
    expect(http('https://site.example/chapitre-3')).toBeNull();
    expect(http('https://api.example.pirate/x')).toBeNull();
    expect(prepareBreadcrumb({ category: 'console', message: 'texte' }, API)).toBeNull();
    expect(http(`${API}/members/profile/lea?x=1`)?.data).toEqual({ url: '/members/profile/[membre]', method: 'GET', status_code: 200 });
    expect(http(`${API}/animes?search=titre`)).not.toHaveProperty('message');
  });
});
