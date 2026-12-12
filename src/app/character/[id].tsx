import { useLocalSearchParams } from 'expo-router';

import { EntityScreen } from '@/components/entity/entity-screen';

export default function CharacterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EntityScreen kind="character" id={id} />;
}

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
