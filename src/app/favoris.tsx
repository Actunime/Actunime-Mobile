import { MyMemberScreen } from '@/components/member/my-member-screen';

export default function FavoritesRoute() {
  return <MyMemberScreen tab="favoris" />;
}

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
