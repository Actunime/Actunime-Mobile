/** Un morceau du texte d'une activité : du texte, ou un objet cité qui s'ouvre dans l'app quand il a un écran. */
export interface IDescribeSegment {
  text: string;
  route?: string;
}

const LINK = /\[([^\]]+)\]\(([A-Za-z]+)[:/]([^)]+)\)/g;

const ROUTES: Record<string, (id: string) => string> = {
  Anime: (id) => `/media/anime/${id}`,
  Manga: (id) => `/media/manga/${id}`,
  Character: (id) => `/character/${id}`,
  Person: (id) => `/person/${id}`,
  Company: (id) => `/company/${id}`,
  Track: (id) => `/track/${id}`,
};

/** Écran de l'app d'un objet cité, s'il en a un. */
export const entityRoute = (type: string, id: string): string | undefined => ROUTES[type]?.(id);

/** Découpe le format `[nom](Type:id)` de l'API, comme le site (`ui/src/lib/activity-describe.ts`), pour tous les types. */
export function parseDescribe(text: string): IDescribeSegment[] {
  const segments: IDescribeSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ text: text.slice(last, index) });
    const route = ROUTES[match[2]]?.(match[3]);
    segments.push(route ? { text: match[1], route } : { text: match[1] });
    last = index + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last) });
  return segments;
}

/** Le texte seul, sans balisage de lien. */
export function plainDescribe(text: string): string {
  return parseDescribe(text)
    .map((segment) => segment.text)
    .join('');
}
