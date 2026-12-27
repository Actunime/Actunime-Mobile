import { billingMode, type BillingMode, type IBillingAvailability, type IBillingStatus } from './billing-model';

/** Ce que voit le membre : tarifs et paiement seulement à l'ouverture (ou pour un administrateur, avant). */
export function supportMode(availability: IBillingAvailability | undefined, status: IBillingStatus | undefined): BillingMode {
  if (!availability) return 'soon';
  return billingMode({ open: availability.open, enabled: availability.enabled, isAdmin: !!status?.canUse && !availability.open });
}

/** Texte de l'état de l'abonnement d'un membre, ou `null` quand il n'a pas Ultinime. */
export function supportStatusLine(status: IBillingStatus | undefined, formatDate: (value: string) => string | null): string | null {
  if (!status?.isSupporter) return null;
  const sub = status.subscription;
  const end = formatDate(sub?.currentPeriodEnd ?? status.until ?? status.passUntil ?? '');
  if (sub?.cancelAtPeriodEnd && end) return `Abonnement résilié : vos avantages restent actifs jusqu’au ${end}.`;
  if (sub && end) return `Abonnement actif, renouvelé le ${end}.`;
  if (status.passUntil && end) return `Pass actif jusqu’au ${end}, sans renouvellement.`;
  return end ? `Ultinime actif jusqu’au ${end}.` : 'Ultinime actif.';
}
