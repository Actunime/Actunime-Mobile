import type { IListEntry, INewsArticle } from './api';

export type INewsRelatedMedia = INewsArticle['relatedMedia'][number];

export type IRankedNews = {
  article: INewsArticle;
  /** Œuvre liée mise en avant : celle de ma liste si l'actu en concerne une, sinon la première. */
  media: INewsRelatedMedia | null;
  /** Titre de l'œuvre liée (API, sinon aperçu de ma liste). */
  mediaTitle: string | null;
  inMyList: boolean;
};

/**
 * Les actus des œuvres de ma liste passent devant (« Dans ta liste »), puis les autres ; l'ordre de publication
 * est gardé dans chaque groupe (`rankNews` du site, E199).
 */
export function rankNews(articles: INewsArticle[], myList: IListEntry[]): IRankedNews[] {
  const titleById = new Map<string, string>();
  for (const entry of myList) {
    if (entry.mediaId) titleById.set(entry.mediaId, entry.preview?.title ?? '');
  }
  const ranked = articles.map((article): IRankedNews => {
    const mine = article.relatedMedia.find((m) => titleById.has(m.mediaId));
    const media = mine ?? article.relatedMedia[0] ?? null;
    const mediaTitle = media ? media.title || titleById.get(media.mediaId) || null : null;
    return { article, media, mediaTitle, inMyList: Boolean(mine) };
  });
  return [...ranked.filter((n) => n.inMyList), ...ranked.filter((n) => !n.inMyList)];
}
