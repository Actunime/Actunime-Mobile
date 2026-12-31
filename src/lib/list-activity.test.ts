import { describe, expect, it } from 'vitest';
import type { IActivity } from '@actunime/types';
import { describeListActivity, listStartCounts } from './list-activity';

const activity = (action: string, metadata: Record<string, unknown>, type: 'Anime' | 'Manga' = 'Anime', total = 13) =>
  describeListActivity({
    id: 'a1',
    type: 'MEMBER',
    action,
    metadata,
    targets: [
      {
        relation: 'related',
        targetId: 'm1',
        type,
        target: { id: 'm1', episodesInfo: { total }, chaptersInfo: { total } } as never,
      },
    ],
  } as unknown as IActivity);

describe('describeListActivity', () => {
  it('dit « Anime terminé » quand le statut passe à terminé, même avec d’autres champs modifiés', () => {
    const summary = activity('LIST_UPDATE', {
      status: 'COMPLETED',
      oldStatus: 'WATCHING',
      episodesWatched: 13,
      oldEpisodesWatched: 12,
      score: 5.5,
      changes: ['status', 'score', 'episodesWatched', 'completedAt'],
    });
    expect(summary).toMatchObject({
      headline: 'Anime terminé',
      tone: 'done',
      progress: { from: 12, done: 13, total: 13 },
      score: { value: 5.5 },
    });
  });

  it.each([
    [9, 10, 'Épisode 10 vu'],
    [9, 11, 'Épisodes 10 et 11 vus'],
    [7, 11, 'Épisodes 8 à 11 vus'],
    [null, 1, 'Épisode 1 vu'],
    [8, 6, 'Progression ramenée à 6'],
  ])('progression %s vers %s : %s', (from, to, headline) => {
    const summary = activity('LIST_PROGRESS', { status: 'WATCHING', episodesWatched: to, oldEpisodesWatched: from });
    expect(summary?.headline).toBe(headline);
  });

  it('parle de chapitres lus pour un manga, sans total quand il est inconnu', () => {
    const summary = activity('LIST_PROGRESS', { status: 'READING', chaptersRead: 18, oldChaptersRead: 16 }, 'Manga', 0);
    expect(summary).toMatchObject({
      headline: 'Chapitres 17 et 18 lus',
      progress: { from: 16, done: 18, total: undefined },
    });
  });

  it.each([
    ['PLAN_TO_WATCH', 'WATCHING', 'Anime commencé'],
    ['ON_HOLD', 'WATCHING', 'Repris'],
    ['WATCHING', 'ON_HOLD', 'Mis en pause'],
    ['WATCHING', 'DROPPED', 'Abandonné'],
    ['WATCHING', 'PLAN_TO_WATCH', 'Planifié'],
  ])('statut %s vers %s : %s', (oldStatus, status, headline) => {
    expect(activity('LIST_UPDATE', { status, oldStatus, changes: ['status'] })?.headline).toBe(headline);
  });

  it('ajouter une œuvre déjà vue reste un ajout, avec son statut', () => {
    expect(activity('LIST_ADD', { status: 'COMPLETED', episodesWatched: 13 })).toMatchObject({
      headline: 'Ajout à la liste',
      status: 'COMPLETED',
    });
  });

  it('montre l’ancienne et la nouvelle note', () => {
    const summary = activity('LIST_UPDATE', {
      status: 'COMPLETED',
      oldStatus: 'COMPLETED',
      score: 8,
      oldScore: 6,
      changes: ['score'],
    });
    expect(summary).toMatchObject({ headline: 'Note modifiée', score: { value: 8, from: 6 } });
  });

  it('nomme une modification de dates seule', () => {
    const metadata = { status: 'COMPLETED', oldStatus: 'COMPLETED', changes: ['startedAt', 'completedAt'] };
    expect(activity('LIST_UPDATE', metadata)?.headline).toBe('Dates de visionnage modifiées');
  });

  it('ignore les autres familles et supporte une activité ancienne sans détail', () => {
    expect(activity('PROPOSAL_CREATE', {})).toBeNull();
    expect(activity('LIST_UPDATE', {})?.headline).toBe('Mise à jour de la liste');
  });
});

describe('listStartCounts', () => {
  it('compte les animes et les mangas, sans citer un nombre nul', () => {
    expect(listStartCounts({ animes: 34, mangas: 1 })).toBe('34 animes et 1 manga');
    expect(listStartCounts({ animes: 0, mangas: 2 })).toBe('2 mangas');
    expect(listStartCounts(null)).toBeUndefined();
  });
});
