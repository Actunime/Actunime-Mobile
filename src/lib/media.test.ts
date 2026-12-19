import { describe, expect, it } from 'vitest';

import { formatLabel, formatLongDate, formatStartDate, formatYear, linkLabel, newsCover, youtubeId, statusTone, mediaTitle, progressLabel, totalOf } from './media';

describe('media', () => {
  it('affiche le titre original puis le titre normal', () => {
    expect(mediaTitle({ title: { original: 'Frieren', normal: 'frieren' } })).toBe('Frieren');
    expect(mediaTitle({ title: { normal: 'frieren' } })).toBe('frieren');
    expect(mediaTitle(null)).toBe('Sans titre');
  });

  it('ignore un total à zéro (inconnu)', () => {
    expect(totalOf('anime', ({ episodesInfo: { total: 0 } } as never))).toBeUndefined();
    expect(totalOf('manga', ({ chaptersInfo: { total: 40 } } as never))).toBe(40);
  });

  it('formate la progression avec ou sans total', () => {
    expect(progressLabel(({ status: 'WATCHING', mediaType: 'Anime', episodesWatched: 5 } as never), { episodesInfo: { total: 12 } } as never)).toBe(
      '5 / 12 ép.',
    );
    expect(progressLabel(({ status: 'READING', mediaType: 'Manga', chaptersRead: 8 } as never))).toBe('8 ch.');
    expect(progressLabel(({ status: 'PLAN_TO_WATCH', mediaType: 'Anime' } as never))).toBeNull();
  });

  it('extrait l’année de début', () => {
    expect(formatYear(({ date: { start: '2026-01-16T00:00:00.000Z' } } as never))).toBe('2026');
    expect(formatYear(({} as never))).toBeNull();
  });

  it('dit ce qu’on sait de la date de début', () => {
    const before = new Date('2026-12-19T12:00:00Z');
    const during = new Date('2027-01-10T12:00:00Z');
    expect(formatStartDate('2027-01-01T00:00:00Z', 'year', during)).toBe('2027, date à préciser');
    expect(formatStartDate('2027-01-01T00:00:00Z', 'month', during)).toBe('janvier 2027 · à venir');
    expect(formatStartDate('2027-01-09T00:00:00Z', undefined, before)).toBe('9 janvier 2027 · à venir');
    expect(formatStartDate('2027-01-09T00:00:00Z', 'day', during)).toBe('9 janvier 2027');
    expect(formatStartDate('2013-01-01T00:00:00Z', 'year', before)).toBe('2013');
    expect(formatStartDate(null)).toBeNull();
  });

  it('rend le format lisible', () => {
    expect(formatLabel('SERIE_COURTE')).toBe('Série courte');
    expect(formatLabel('LIGHT_NOVEL')).toBe('Light novel');
    expect(formatLabel('UNKNOWN')).toBeNull();
  });

  it('traduit les libellés de liens anglais et garde les noms de services', () => {
    expect(linkLabel({ url: 'https://a.jp', name: 'Official Site' })).toBe('Site officiel');
    expect(linkLabel({ url: 'https://x.com/a', name: 'Twitter' })).toBe('X (Twitter)');
    expect(linkLabel({ url: 'https://www.crunchyroll.com/x', name: 'Crunchyroll' })).toBe('Crunchyroll');
    expect(linkLabel({ url: 'https://www.exemple.fr/page' })).toBe('exemple.fr');
  });

  it('teinte le statut de l’œuvre', () => {
    expect(statusTone('AIRING')).toBe('success');
    expect(statusTone('SOON')).toBe('warning');
    expect(statusTone('ENDED')).toBe('neutral');
  });

  it('formate une date longue en français', () => {
    expect(formatLongDate('2026-01-16T00:00:00.000Z')).toBe('16 janvier 2026');
    expect(formatLongDate(undefined)).toBeNull();
    expect(formatLongDate('nope')).toBeNull();
  });
});

describe('newsCover', () => {
  it('prend la bannière, puis la galerie, puis l’affiche', () => {
    expect(newsCover({ bannerUrl: 'b', visuals: ['v'], posterUrl: 'p' })).toBe('b');
    expect(newsCover({ bannerUrl: null, visuals: ['v'], posterUrl: 'p' })).toBe('v');
    expect(newsCover({ bannerUrl: null, visuals: [], posterUrl: 'p' })).toBe('p');
    expect(newsCover({ posterUrl: null })).toBeNull();
  });
});

describe('youtubeId', () => {
  it('lit l’identifiant des liens YouTube courants', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=4VhaNhMmlDk')).toBe('4VhaNhMmlDk');
    expect(youtubeId('https://youtu.be/Lt8uMd7Pxto')).toBe('Lt8uMd7Pxto');
    expect(youtubeId('https://www.youtube.com/embed/-TzkokU9NpY?si=x')).toBe('-TzkokU9NpY');
  });

  it('rend null pour un autre lien ou rien', () => {
    expect(youtubeId('https://vimeo.com/123')).toBeNull();
    expect(youtubeId(null)).toBeNull();
  });
});
