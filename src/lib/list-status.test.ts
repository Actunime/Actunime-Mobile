import { describe, expect, it } from 'vitest';

import type { IListEntry } from './api';
import { badgesFold, formatDisplay, pillText } from './list-status';

const entry = (patch: Partial<IListEntry>) => ({ status: 'WATCHING', ...patch }) as IListEntry;

describe('pastille de progression', () => {
  it('dit où on en est, comme le site', () => {
    expect(pillText(entry({ episodesWatched: 7 }), 'anime', 12)).toBe('7/12');
    expect(pillText(entry({ status: 'READING', chaptersRead: 34 }), 'manga')).toBe('34 ch.');
    expect(pillText(entry({ status: 'COMPLETED', score: 9 }), 'anime', 12)).toBe('★ 9');
    expect(pillText(entry({ status: 'COMPLETED' }), 'anime', 12)).toBe('Terminé');
    expect(pillText(entry({ status: 'PLAN_TO_WATCH' }), 'anime', 12)).toBe('Planifié');
    expect(pillText(entry({}), 'anime', 12)).toBe('En cours');
  });
});

describe('badges de l’affiche', () => {
  it('distingue les formats', () => {
    expect(formatDisplay('anime', 'FILM')).toMatchObject({ label: 'Film', icon: 'film' });
    expect(formatDisplay('manga', 'LIGHT_NOVEL').icon).toBe('roman');
    expect(formatDisplay('manga', 'UNKNOWN')).toMatchObject({ label: 'Manga', icon: 'manga' });
  });

  it('se replient en icônes quand la place manque', () => {
    expect(badgesFold(['Série'], null, 110)).toBe(false);
    expect(badgesFold(['Série', 'Public averti'], null, 110)).toBe(true);
    expect(badgesFold(['Série', 'Public averti'], 'À vérifier', 400)).toBe(true);
  });
});
