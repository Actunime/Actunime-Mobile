import { ALWAYS_FREE, ULTINIME_COLUMNS, ULTINIME_COMPARISON, ULTINIME_QUESTIONS } from '@actunime/types';
import { DEFAULT_MEMBER_APPEARANCE } from '@actunime/validations';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useEffect } from 'react';
import { Alert, AppState, Linking, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { SettingsCard, SettingsPage, StatusNote } from '@/components/settings/settings-ui';
import { ErrorState, Loading, errorMessage } from '@/components/states';
import { ThemePhoto } from '@/components/theme/theme-preview';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';
import { api } from '@/lib/api';
import { billingApi, canPay, PASS_OFFERS, SUPPORTER_OFFERS, type ISupporterOffer } from '@/lib/billing';
import { formatLongDate } from '@/lib/media';
import { supportMode, supportStatusLine } from '@/lib/support';

const AURAS = [
  ['ember', 'Braise'],
  ['aurora', 'Aurore'],
  ['sakura', 'Sakura'],
  ['stars', 'Étoiles'],
] as const;

/** Ouvre la page hébergée de Stripe dans le navigateur du téléphone : l'app ne voit jamais de donnée de carte. */
const openStripe = (url: string) => void Linking.openURL(url);

function Offer({ offer, busy, onChoose }: Readonly<{ offer: ISupporterOffer; busy: boolean; onChoose: (offer: ISupporterOffer) => void }>) {
  return (
    <View style={styles.offer}>
      <View style={styles.offerHead}>
        <Txt size="base" weight="semibold" style={styles.flex}>
          {offer.label}
        </Txt>
        {offer.highlight ? (
          <View style={styles.highlight}>
            <Txt size="xs" weight="semibold" color={Tw.color.green400}>
              {offer.highlight}
            </Txt>
          </View>
        ) : null}
      </View>
      <Txt size="lg" weight="bold">
        {offer.price} <Txt size="sm" color={Tw.color.mutedForeground}>{offer.period}</Txt>
      </Txt>
      <Txt size="xs" color={Tw.color.mutedForeground}>
        {offer.description}
      </Txt>
      <Button label={busy ? 'Ouverture…' : 'Choisir'} disabled={busy} onPress={() => onChoose(offer)} />
    </View>
  );
}

/** Ultinime, l'offre d'Actunime (`/soutenir` et `/settings/abonnement` du site) : avantages, offres, abonnement. */
export default function SupportScreen() {
  const client = useQueryClient();
  const availability = useQuery({ queryKey: ['billing', 'availability'], queryFn: billingApi.availability, retry: false });
  const status = useQuery({ queryKey: ['billing', 'status'], queryFn: billingApi.status, retry: false });

  const { data: profile } = useQuery({ queryKey: ['me', 'profile'], queryFn: () => api.getMyProfile(), staleTime: 60_000, retry: false });

  // Le paiement se termine dans le navigateur : au retour dans l'app, l'état est relu.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void client.invalidateQueries({ queryKey: ['billing'] });
        void client.invalidateQueries({ queryKey: ['my-appearance'] });
      }
    });
    return () => sub.remove();
  }, [client]);

  const checkout = useMutation({ mutationFn: (plan: ISupporterOffer['plan']) => billingApi.checkout(plan), onSuccess: ({ url }) => openStripe(url) });
  const portal = useMutation({ mutationFn: billingApi.portal, onSuccess: ({ url }) => openStripe(url) });
  const change = useMutation({
    mutationFn: (action: 'cancel' | 'resume') => (action === 'cancel' ? billingApi.cancel() : billingApi.resume()),
    onSuccess: (next) => client.setQueryData(['billing', 'status'], next),
  });

  if (availability.isPending || status.isPending) {
    return (
      <SettingsPage title="Ultinime">
        <Loading />
      </SettingsPage>
    );
  }
  // Une réponse vide se traite comme une erreur affichée, jamais comme un plantage (R1).
  if (availability.isError || status.isError || !availability.data || !status.data) {
    return (
      <SettingsPage title="Ultinime">
        <ErrorState error={availability.error ?? status.error ?? new Error('Offre indisponible')} onRetry={() => { void availability.refetch(); void status.refetch(); }} />
      </SettingsPage>
    );
  }

  const mode = supportMode(availability.data, status.data);
  const line = supportStatusLine(status.data, formatLongDate);
  const sub = status.data.subscription;
  const askCancel = () =>
    Alert.alert('Résilier l’abonnement ?', 'Vos avantages restent actifs jusqu’à la fin de la période déjà payée.', [{ text: 'Garder', style: 'cancel' }, { text: 'Résilier', style: 'destructive', onPress: () => change.mutate('cancel') }]);

  return (
    <SettingsPage title="Ultinime" description="Toute la personnalisation, sans attendre les paliers. Vous financez Actunime, qui reste gratuit : rien de ce qui existe ne devient payant.">
      {line ? <StatusNote tone="success">{line}</StatusNote> : null}

      <SettingsCard>
        <Txt size="base" weight="semibold" accessibilityRole="header">
          Quatre auras réservées à l’offre
        </Txt>
        <View style={styles.auras}>
          {AURAS.map(([style, label]) => (
            <View key={style} style={styles.aura}>
              <View style={styles.auraPhoto}>
                <ThemePhoto member={{ name: profile?.displayName ?? profile?.username ?? 'Aki', avatarUrl: profile?.avatarUrl }} appearance={{ ...DEFAULT_MEMBER_APPEARANCE, aura: { source: 'tier', profile: true, style } }} tier={0} size={64} />
              </View>
              <Txt size="sm" weight="semibold">
                {label}
              </Txt>
            </View>
          ))}
        </View>
      </SettingsCard>

      <SettingsCard>
        <Txt size="base" weight="semibold" accessibilityRole="header">
          Qui a quoi
        </Txt>
        {ULTINIME_COMPARISON.map(([label, ...cells], row) => (
          <View key={label} style={[styles.compare, row > 0 && styles.line]}>
            <Txt size="sm" weight="medium">
              {label}
            </Txt>
            {cells.map((cell, index) => (
              <View key={ULTINIME_COLUMNS[index]} accessible accessibilityLabel={`${ULTINIME_COLUMNS[index]} : ${cell === true ? 'oui' : cell || 'non'}`} style={styles.cell}>
                <Txt size="sm" color={Tw.color.mutedForeground} style={styles.column}>
                  {ULTINIME_COLUMNS[index]}
                </Txt>
                {cell === true ? (
                  <Check size={18} color={Tw.color.green400} />
                ) : (
                  <Txt size="sm" color={cell ? undefined : Tw.color.mutedForeground} style={styles.flex}>
                    {cell || 'Non'}
                  </Txt>
                )}
              </View>
            ))}
          </View>
        ))}
        <Button label="Voir ce que donne chaque palier" variant="outline" onPress={() => router.push('/contributeurs')} />
      </SettingsCard>

      {ULTINIME_QUESTIONS.map(([title, text]) => (
        <SettingsCard key={title}>
          <Txt size="base" weight="semibold" accessibilityRole="header">
            {title}
          </Txt>
          <Txt size="sm" color={Tw.color.mutedForeground}>
            {text}
          </Txt>
        </SettingsCard>
      ))}

      {mode === 'soon' ? (
        <StatusNote tone="info">Ultinime arrive bientôt. Les tarifs seront annoncés à l’ouverture ; d’ici là, la personnalisation se débloque en contribuant au catalogue.</StatusNote>
      ) : mode === 'unconfigured' ? (
        <StatusNote tone="info">Le paiement n’est pas encore configuré sur cette instance.</StatusNote>
      ) : (
        <>
          {mode === 'preview' ? <StatusNote tone="info">Aperçu administrateur : l’offre n’est pas encore ouverte au public.</StatusNote> : null}
          {status.data.isSupporter && sub ? (
            <SettingsCard>
              <Txt size="base" weight="semibold">
                Mon abonnement
              </Txt>
              {sub.cancelAtPeriodEnd ? (
                <Button label={change.isPending ? '…' : 'Réactiver l’abonnement'} disabled={change.isPending} onPress={() => change.mutate('resume')} />
              ) : (
                <Button label="Résilier l’abonnement" variant="outline" disabled={change.isPending} onPress={askCancel} />
              )}
              <Button label="Carte et factures" variant="outline" disabled={portal.isPending} onPress={() => portal.mutate()} />
            </SettingsCard>
          ) : null}
          {!sub && canPay(mode) ? (
            <>
              <Txt size="base" weight="semibold">
                Abonnement
              </Txt>
              {SUPPORTER_OFFERS.map((offer) => (
                <Offer key={offer.plan} offer={offer} busy={checkout.isPending} onChoose={(o) => checkout.mutate(o.plan)} />
              ))}
              <Txt size="base" weight="semibold">
                Sans renouvellement
              </Txt>
              {PASS_OFFERS.map((offer) => (
                <Offer key={offer.plan} offer={offer} busy={checkout.isPending} onChoose={(o) => checkout.mutate(o.plan)} />
              ))}
              <Txt size="xs" color={Tw.color.mutedForeground}>
                Le paiement se fait sur la page sécurisée de Stripe, dans votre navigateur : l’application ne voit jamais votre carte. Résiliation en ligne à tout moment.
              </Txt>
            </>
          ) : null}
          {checkout.isError || portal.isError || change.isError ? <StatusNote tone="error">{errorMessage(checkout.error ?? portal.error ?? change.error)}</StatusNote> : null}
        </>
      )}

      <SettingsCard>
        <Txt size="base" weight="semibold" accessibilityRole="header">
          Ce qui reste gratuit, pour tout le monde
        </Txt>
        {ALWAYS_FREE.map((item) => (
          <View key={item} style={styles.benefit}>
            <Check size={16} color={Tw.color.green400} />
            <Txt size="sm" color={Tw.color.mutedForeground} style={styles.flex}>
              {item}
            </Txt>
          </View>
        ))}
      </SettingsCard>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  benefit: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  auras: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  aura: { flexGrow: 1, flexBasis: '40%', alignItems: 'center', gap: 4 },
  auraPhoto: { height: 124, alignItems: 'center', justifyContent: 'center' },
  compare: { gap: 4, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: Tw.color.border },
  cell: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 24 },
  column: { width: 120 },
  offer: { gap: 8, padding: 16, borderRadius: Tw.radius.xl, backgroundColor: Tw.color.card },
  offerHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  highlight: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Tw.radius.full, backgroundColor: alpha(Tw.color.green400, 0.12) },
});

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
