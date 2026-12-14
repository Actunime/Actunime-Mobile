import type { IMemberListInsights } from '@actunime/types';
import { describe, expect, it } from 'vitest';

import { formatSpan } from './insights';
import { shadowOf } from './shadow';

const media = (id: string, value = 40) => ({ mediaId: id, value, title: `Œuvre ${id}`, posterUrl: `https://img/${id}.jpg` });

const base = (): IMemberListInsights =>
  ({
    mediaType: 'Anime',
    entryCount: 40,
    byStatus: [],
    score: { rated: 0, distribution: [] },
    progress: { units: 0, volumes: 0, withoutDuration: 0, rewatches: 0 },
    genres: [],
    themes: [],
    demographics: [],
    formats: [],
    sources: [],
    decades: [],
    studios: [],
    shelves: { topRated: [], inProgress: [], recentlyCompleted: [] },
    rhythm: { weekdays: [0, 0, 0, 0, 0, 0, 0], longestStreakDays: 0 },
    records: { bestRated: [], mostRewatched: [], dropped: { count: 0, units: 0 } },
    shadow: {
      stalled: { count: 0, ofInProgress: 0, items: [] },
      backlog: { planned: 0, ofEntries: 40, items: [] },
      onHold: { count: 0 },
      pace: { sample: 0 },
      dropping: {},
      silence: {},
      flops: [],
    },
  }) as IMemberListInsights;

describe('côté ombre', () => {
  it('ne montre rien quand rien n’est notable', () => {
    expect(shadowOf(base(), true)).toEqual({ cards: [], stalledShelf: false, backlogShelf: false, flops: false });
  });

  it('montre les œuvres à l’arrêt et la pile à regarder au-delà des seuils', () => {
    const data = base();
    data.shadow.stalled = { count: 3, ofInProgress: 5, longestIdleDays: 90, items: [media('a'), media('b'), media('c')] };
    data.shadow.backlog = { planned: 10, ofEntries: 40, oldestDays: 200, items: [media('d')] };
    const shadow = shadowOf(data, true);
    expect(shadow.cards.map((c) => c.key)).toEqual(['stalled', 'backlog']);
    expect(shadow.cards[0]!.title).toBe("3 sur 5 à l'arrêt");
    expect(shadow.cards[0]!.hint).toContain('(la pire : 3 mois)');
    expect(shadow.stalledShelf).toBe(true);
    expect(shadow.backlogShelf).toBe(false);
  });

  it('dit l’abandon en épisodes pour un anime et en chapitres pour un manga', () => {
    const data = base();
    data.records.dropped = { count: 4, units: 30, minutes: 300 };
    data.shadow.dropping = { rate: 0.2, typicalUnit: 3 };
    expect(shadowOf(data, true).cards[0]!.hint).toBe("4 abandons, environ 5 h vues avant d'arrêter · en général vers ép. 3");
    expect(shadowOf(data, false).cards[0]!.hint).toContain('vers ch. 3');
  });

  it('écrit une durée en jours, mois ou années', () => {
    expect(formatSpan(0)).toBe('moins d’un jour');
    expect(formatSpan(12)).toBe('12 jours');
    expect(formatSpan(140)).toBe('5 mois');
    expect(formatSpan(800)).toBe('2,2 ans');
    expect(formatSpan(730)).toBe('2 ans');
  });
});
