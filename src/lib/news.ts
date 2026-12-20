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

/** Repère dans chaque actu l'œuvre de ma liste, sans changer l'ordre reçu (`markNews` du site). */
export function markNews(articles: INewsArticle[], myList: IListEntry[]): IRankedNews[] {
  const titleById = new Map<string, string>();
  for (const entry of myList) {
    if (entry.mediaId) titleById.set(entry.mediaId, entry.preview?.title ?? '');
  }
  return articles.map((article): IRankedNews => {
    const mine = article.relatedMedia.find((m) => titleById.has(m.mediaId));
    const media = mine ?? article.relatedMedia[0] ?? null;
    const mediaTitle = media ? media.title || titleById.get(media.mediaId) || null : null;
    return { article, media, mediaTitle, inMyList: Boolean(mine) };
  });
}

const MY_LIST_PRIORITY_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Les actus des œuvres de ma liste passent devant pendant 7 jours, puis tout reste dans l'ordre de publication
 * (`rankNews` du site, E221) : une actu ancienne ne cache plus les nouvelles.
 */
export function rankNews(articles: INewsArticle[], myList: IListEntry[], now = Date.now()): IRankedNews[] {
  const marked = markNews(articles, myList);
  const first = (n: IRankedNews) => n.inMyList && now - new Date(n.article.publishedAt ?? 0).getTime() <= MY_LIST_PRIORITY_MS;
  return [...marked.filter(first), ...marked.filter((n) => !first(n))];
}
