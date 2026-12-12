import { useLocalSearchParams } from 'expo-router';

import { MemberScreen } from '@/components/member/member-screen';

export default function MemberRoute() {
  const { username } = useLocalSearchParams<{ username: string }>();
  return <MemberScreen username={username} />;
}

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
