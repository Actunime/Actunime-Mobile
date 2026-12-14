import { describe, expect, it } from 'vitest';

import type { IListEntry, INewsArticle } from './api';
import { rankNews } from './news';

const article = (id: string, media: { mediaId: string; title?: string }[]) =>
  ({ id, title: id, relatedMedia: media.map((m) => ({ ...m, mediaType: 'Anime' })) }) as unknown as INewsArticle;
const entry = (mediaId: string, title: string) => ({ mediaId, preview: { title } }) as unknown as IListEntry;

describe('rankNews', () => {
  it('fait passer devant les actus des œuvres de ma liste, en gardant l’ordre de publication', () => {
    const ranked = rankNews(
      [article('a', [{ mediaId: 'x' }]), article('b', [{ mediaId: 'm1' }]), article('c', [{ mediaId: 'y' }]), article('d', [{ mediaId: 'm2' }])],
      [entry('m1', 'Un'), entry('m2', 'Deux')],
    );
    expect(ranked.map((n) => n.article.id)).toEqual(['b', 'd', 'a', 'c']);
    expect(ranked[0].inMyList).toBe(true);
    expect(ranked[2].inMyList).toBe(false);
  });

  it('met en avant l’œuvre de ma liste parmi les œuvres liées, avec le titre de ma liste à défaut de celui de l’API', () => {
    const [first] = rankNews([article('a', [{ mediaId: 'x', title: 'Autre' }, { mediaId: 'm1' }])], [entry('m1', 'Ma série')]);
    expect(first.media?.mediaId).toBe('m1');
    expect(first.mediaTitle).toBe('Ma série');
  });

  it('prend la première œuvre liée hors de ma liste, et rien sans œuvre liée', () => {
    const [withMedia, without] = rankNews([article('a', [{ mediaId: 'x', title: 'X' }]), article('b', [])], []);
    expect(withMedia.mediaTitle).toBe('X');
    expect(without.media).toBeNull();
    expect(without.mediaTitle).toBeNull();
  });
});
