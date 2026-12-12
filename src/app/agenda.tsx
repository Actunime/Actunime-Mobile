import { AgendaScreen } from '@/components/agenda/agenda-screen';

export default function AgendaRoute() {
  return <AgendaScreen />;
}

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
