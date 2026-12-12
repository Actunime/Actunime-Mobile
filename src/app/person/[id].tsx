import { useLocalSearchParams } from 'expo-router';

import { EntityScreen } from '@/components/entity/entity-screen';

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EntityScreen kind="person" id={id} />;
}

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
