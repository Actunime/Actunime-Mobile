import { describe, expect, it } from 'vitest';

import type { IListEntry, IMedia } from './api';
import { behindAnimes, countdownLabel, countThisWeek, countWeek, estimatedAired, headline, pausedAnimes, releasedSince, toWatchList, isCaughtUp, listBreakdown, listTotals, nextBroadcast, weekSchedule } from './suivi';

// mercredi 28 octobre 2026, 12:00 local
const NOW = new Date(2026, 9, 28, 12, 0, 0);

/** Anime diffusé le mercredi à 18:30, première il y a `weeks` semaines. */
const weekly = (weeks: number, extra: Partial<IMedia> = {}): IMedia => {
  const start = new Date(NOW);
  start.setHours(18, 30, 0, 0);
  start.setDate(start.getDate() - weeks * 7);
  return { id: `a${weeks}`, status: 'AIRING', date: { start: start.toISOString() }, episodesInfo: { total: 24 }, ...extra } as IMedia;
};

const entry = (media: IMedia, over: Partial<IListEntry> = {}): IListEntry => (({
  id: `e-${media.id}`,
  mediaType: 'Anime',
  status: 'WATCHING',
  episodesWatched: 0,
  media,
  ...over,
} as never));

describe('estimatedAired', () => {
  it('compte une sortie par semaine depuis la première (l’épisode de ce soir n’est pas encore sorti à midi), bornée au total', () => {
    expect(estimatedAired(weekly(3), NOW)).toBe(3);
    expect(estimatedAired(weekly(40), NOW)).toBe(24);
  });

  it('vaut 0 avant la première diffusion', () => {
    expect(estimatedAired(weekly(-2), NOW)).toBe(0);
  });

  it('vaut 0 tant que le mois ou l’année annoncés ne sont pas finis, et tout le total pour une œuvre ancienne', () => {
    const dated = (start: string, startPrecision: 'month' | 'year') => weekly(0, { date: { start, startPrecision } } as Partial<IMedia>);
    expect(estimatedAired(dated('2026-01-01T00:00:00Z', 'year'), NOW)).toBe(0);
    expect(estimatedAired(dated('2026-10-01T00:00:00Z', 'month'), NOW)).toBe(0);
    expect(estimatedAired(dated('2013-01-01T00:00:00Z', 'year'), NOW)).toBe(24);
  });

  it('se recale sur le compteur du staff quand la diffusion est en pause', () => {
    expect(estimatedAired(weekly(10, { episodesInfo: { total: 24, airing: 6, broadcastPaused: true } }), NOW)).toBe(6);
  });
});

describe('nextBroadcast', () => {
  it('trouve le prochain créneau hebdomadaire', () => {
    const next = nextBroadcast(weekly(3), NOW);

    expect(next?.getDay()).toBe(3);
    expect(next?.getHours()).toBe(18);
  });

  it('ne donne pas le 1er janvier comme prochain rendez-vous d’une œuvre annoncée pour « 2027 »', () => {
    const media = weekly(0, { date: { start: '2027-01-01T00:00:00Z', startPrecision: 'year' } } as Partial<IMedia>);
    expect(nextBroadcast(media, NOW)).toBeNull();
  });

  it('ne calcule rien pour un film ni pour une diffusion en pause', () => {
    expect(nextBroadcast(weekly(3, { format: 'FILM' }), NOW)).toBeNull();
    expect(nextBroadcast(weekly(3, { episodesInfo: { broadcastPaused: true } }), NOW)).toBeNull();
  });
});

describe('behindAnimes', () => {
  it('liste les animes en cours en retard, le plus en retard d’abord', () => {
    const entries = [entry(weekly(3), { episodesWatched: 2 }), entry(weekly(5), { episodesWatched: 1 })];

    const behind = behindAnimes(entries, NOW);

    expect(behind.map((b) => b.behind)).toEqual([4, 1]);
  });

  it('ignore les animes à jour et ceux qui ne sont pas en cours', () => {
    const entries = [entry(weekly(3), { episodesWatched: 3 }), entry(weekly(5), { status: 'PLAN_TO_WATCH' })];

    expect(behindAnimes(entries, NOW)).toEqual([]);
  });
});

describe('weekSchedule', () => {
  it('place un anime diffusé le mercredi aujourd’hui, et sept jours plus tard', () => {
    const days = weekSchedule([entry(weekly(3))], NOW);

    expect(days).toHaveLength(7);
    expect(days[0]!.items).toHaveLength(1);
    expect(days.slice(1).every((day) => day.items.length === 0)).toBe(true);
  });

  it('ignore les animes terminés', () => {
    expect(weekSchedule([entry(weekly(3, { status: 'ENDED' }))], NOW)[0]!.items).toEqual([]);
  });
});

describe('bandeau et répartition', () => {
  it('choisit le titre du bandeau', () => {
    expect(headline(2, 5)).toBe("2 épisodes sortent aujourd'hui");
    expect(headline(0, 1)).toBe('1 épisode à rattraper');
    expect(headline(0, 0)).toBe("Rien de prévu aujourd'hui");
  });

  it('regroupe les statuts de la liste', () => {
    const segments = listBreakdown([
      { status: 'WATCHING', count: 2 },
      { status: 'READING', count: 1 },
      { status: 'DROPPED', count: 4 },
      { status: 'ON_HOLD', count: 1 },
    ]);

    expect(segments).toEqual([
      { label: 'En cours', value: 3, color: 'primary' },
      { label: 'En pause / abandonnés', value: 5, color: 'muted' },
    ]);
  });
});

describe('listTotals', () => {
  it('compte par statut, épisodes vus, chapitres lus et moyenne des notes, sans les entrées sans fiche', () => {
    const totals = listTotals([
      entry(weekly(1), { mediaId: 'a', episodesWatched: 5, score: 8 }),
      entry(weekly(2), { mediaId: 'b', episodesWatched: 3, score: 6, status: 'COMPLETED' }),
      entry(weekly(3), { mediaId: 'c', mediaType: 'Manga', chaptersRead: 10, status: 'READING' }),
      entry(weekly(4), { mediaId: undefined, episodesWatched: 99 }),
    ]);
    expect(totals).toMatchObject({ total: 3, animeCount: 2, mangaCount: 1, episodesWatched: 8, chaptersRead: 10, averageScore: 7 });
    expect(totals.byStatus).toHaveLength(3);
  });

  it('laisse la moyenne indéfinie sans aucune note', () => {
    expect(listTotals([entry(weekly(1), { mediaId: 'a' })]).averageScore).toBeUndefined();
  });
});

describe('isCaughtUp', () => {
  it('un anime dont tous les épisodes diffusés sont vus est à jour', () => {
    const media = weekly(3); // 4 épisodes diffusés
    expect(isCaughtUp(entry(media, { episodesWatched: 4 }), NOW)).toBe(true);
    expect(isCaughtUp(entry(media, { episodesWatched: 2 }), NOW)).toBe(false);
  });

  it('une œuvre dont on ignore ce qui est paru n\'est jamais à jour', () => {
    expect(isCaughtUp(entry({ id: 'x' } as IMedia, { episodesWatched: 5 }), NOW)).toBe(false);
  });

  it('un manga est à jour quand tous les chapitres parus sont lus', () => {
    const media = { id: 'm', chaptersInfo: { airing: 120, total: 0 } } as unknown as IMedia;
    expect(isCaughtUp(entry(media, { mediaType: 'Manga', chaptersRead: 120 }), NOW)).toBe(true);
    expect(isCaughtUp(entry(media, { mediaType: 'Manga', chaptersRead: 119 }), NOW)).toBe(false);
  });
});

const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString();

describe('toWatchList', () => {
  it('met en tête ce qui est sorti depuis la dernière visite, puis cette semaine, et range le retard ancien à la fin', () => {
    // dernière visite : lundi ; l'épisode de mercredi 18:30 de la semaine dernière est donc plus ancien
    const since = new Date(NOW.getTime() - 2 * DAY);
    const longue = entry(weekly(40, { id: 'longue', episodesInfo: { total: 0 } }), { episodesWatched: 2, updatedAt: ago(90) });
    const recente = entry(weekly(3, { id: 'recente' }), { episodesWatched: 0, updatedAt: ago(10) });
    const fraiche = entry(weekly(5, { id: 'fraiche', date: { start: new Date(NOW.getTime() - 4 * 7 * DAY - DAY).toISOString() } }), { episodesWatched: 4, updatedAt: ago(20) });
    const ajour = entry(weekly(2, { id: 'ajour' }), { episodesWatched: 2 });
    const list = toWatchList([longue, recente, fraiche, ajour], since, NOW);
    expect(list.map((item) => item.entry.media?.id)).toEqual(['fraiche', 'recente', 'longue']);
    expect(list[0]!.fresh).toBe(1);
    expect(list.at(-1)!.stale).toBe(true);
  });

  it('garde un manga en cours dont on ne connaît pas les chapitres parus', () => {
    const manga = { id: 'm1', mediaType: 'Manga', status: 'READING', chaptersRead: 10, media: { id: 'm1' }, updatedAt: ago(1) } as never;
    expect(toWatchList([manga], null, NOW)).toEqual([expect.objectContaining({ kind: 'manga', available: null, stale: false })]);
  });
});

describe('releasedSince', () => {
  it('compte les épisodes parus depuis la dernière visite, rien sans visite connue', () => {
    const since = new Date(NOW.getTime() - 15 * DAY);
    expect(releasedSince([entry(weekly(5))], since, NOW)).toBe(2);
    expect(releasedSince([entry(weekly(5))], null, NOW)).toBe(0);
  });
});

describe('pausedAnimes', () => {
  it('ne garde que les animes de ma liste dont la diffusion est en pause', () => {
    const paused = entry(weekly(4, { id: 'p', episodesInfo: { total: 12, airing: 3, broadcastPaused: true } }));
    expect(pausedAnimes([paused, entry(weekly(4))]).map((e) => e.media?.id)).toEqual(['p']);
  });
});

describe('countdownLabel', () => {
  it('dit dans combien de temps sort l’épisode', () => {
    expect(countdownLabel(new Date(NOW.getTime() + 25 * 60_000), NOW)).toBe('dans 25 min');
    expect(countdownLabel(new Date(NOW.getTime() + 3 * 3_600_000), NOW)).toBe('dans 3 h');
    expect(countdownLabel(new Date(NOW.getTime() + 30 * 3_600_000), NOW)).toBe('demain');
    expect(countdownLabel(new Date(NOW.getTime() - 60_000), NOW)).toBeNull();
  });
});

describe('countWeek / countThisWeek', () => {
  const byDay = { '2026-10-28': 3, '2026-10-26': 2, '2026-10-20': 4, '2026-10-15': 9 };
  it('compare les sept derniers jours aux sept d’avant', () => {
    expect(countWeek(byDay, 0, NOW)).toBe(5);
    expect(countWeek(byDay, 1, NOW)).toBe(13);
  });
  it('compte depuis lundi pour l’objectif', () => {
    expect(countThisWeek(byDay, NOW)).toBe(5);
  });
});
