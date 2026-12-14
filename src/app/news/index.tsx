import { NewsListScreen } from '@/components/news/news-screens';

export default function NewsListRoute() {
  return <NewsListScreen />;
}

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
