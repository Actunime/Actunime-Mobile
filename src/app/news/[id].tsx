import { useLocalSearchParams } from 'expo-router';

import { NewsArticleScreen } from '@/components/news/news-screens';

export default function NewsArticleRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <NewsArticleScreen id={id} />;
}

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
