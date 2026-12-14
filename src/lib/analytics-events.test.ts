import { beforeEach, describe, expect, it, vi } from 'vitest';

const trackEvent = vi.fn();
vi.mock('./analytics', () => ({ trackEvent: (...args: unknown[]) => trackEvent(...args), pageSource: () => 'fiche' }));

import { instrumentClient, trackListPatch } from './analytics-events';

describe('analytics-events (app)', () => {
  beforeEach(() => trackEvent.mockReset());

  it('compte un ajout à la liste et un ajout rapide réussi', async () => {
    const api = {
      lists: {
        create: vi.fn().mockResolvedValue({ data: {} }),
        quickAdd: vi.fn().mockResolvedValueOnce({ data: { entry: { id: 'e' } } }).mockResolvedValueOnce({ data: { entry: null } }),
      },
    };
    instrumentClient(api as never);
    await (api.lists.create as (b: unknown) => Promise<unknown>)({ mediaType: 'Anime' });
    await (api.lists.quickAdd as (b: unknown) => Promise<unknown>)({ mediaType: 'Manga' });
    await (api.lists.quickAdd as (b: unknown) => Promise<unknown>)({ mediaType: 'Manga' });
    expect(trackEvent.mock.calls).toEqual([
      ['liste-ajout', { type: 'anime' }],
      ['liste-ajout', { type: 'manga', depuis: 'ajout-rapide' }],
    ]);
  });

  it('distingue progression, statut et note dans une modification', () => {
    trackListPatch({ episodesWatched: 4, status: 'COMPLETED', score: 9 });
    expect(trackEvent.mock.calls.map(([name]) => name)).toEqual(['liste-progression', 'liste-statut', 'liste-note']);
  });
});
