import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { Modal, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import { api } from '@/lib/api';
import { signOut, useAuth } from '@/lib/auth-store';
import { WEB_URL } from '@/lib/config';

const TERMS_QUERY_KEY = ['auth', 'terms'] as const;

function useTermsStatus() {
  const { auth } = useAuth();
  const { data, isPending } = useQuery({
    queryKey: TERMS_QUERY_KEY,
    queryFn: () => api.getTermsStatus(),
    enabled: auth !== null,
    staleTime: 5 * 60 * 1000,
  });
  return { data, open: auth !== null && data?.termsRequired === true, settled: auth !== null && !isPending };
}

/** Membre connecté et conditions acceptées : une autre demande peut s'afficher sans se superposer à celle-ci. */
export function useTermsSettled(): boolean {
  const { open, settled } = useTermsStatus();
  return settled && !open;
}

export function TermsGate() {
  const queryClient = useQueryClient();
  const { data, open } = useTermsStatus();
  const accept = useMutation({
    mutationFn: () => api.acceptTerms(data?.termsVersion ?? 1),
    onSuccess: () => queryClient.setQueryData(TERMS_QUERY_KEY, { ...data, termsRequired: false }),
  });

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => undefined} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card} accessibilityViewIsModal>
          <Txt size="base" weight="semibold">
            Les conditions ont changé
          </Txt>
          <Txt size="sm" color={Tw.color.mutedForeground}>
            Nous avons mis à jour les conditions générales d’utilisation d’Actunime. Pour continuer à utiliser votre compte, lisez-les puis acceptez-les.
          </Txt>
          {(data?.termsChanges ?? []).length > 0 ? (
            <View style={styles.changes}>
              <Txt size="sm" weight="semibold">
                Ce qui change :
              </Txt>
              {(data?.termsChanges ?? []).map((change) => (
                <Txt key={change} size="sm" color={Tw.color.mutedForeground}>
                  {`• ${change}`}
                </Txt>
              ))}
            </View>
          ) : null}
          <Pressable accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync(`${WEB_URL}/legal/cgu`).catch(() => undefined)}>
            <Txt size="sm" color={Tw.color.primary} style={styles.link}>
              Lire les conditions générales d’utilisation
            </Txt>
          </Pressable>
          {accept.isError ? (
            <Txt size="xs" color={Tw.color.destructive}>
              Impossible d’enregistrer votre accord, réessayez dans un instant.
            </Txt>
          ) : null}
          <View style={styles.actions}>
            <Button label="Me déconnecter" variant="outline" style={styles.action} disabled={accept.isPending} onPress={() => void signOut()} />
            <Button label="J’accepte" style={styles.action} disabled={accept.isPending} onPress={() => accept.mutate()} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: 'rgba(0, 6, 22, 0.8)' },
  card: { gap: 12, padding: 20, borderRadius: Tw.radius.xl, borderWidth: 1, borderColor: Tw.color.border, backgroundColor: Tw.color.card },
  link: { textDecorationLine: 'underline' },
  changes: { gap: 4 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  action: { flex: 1 },
});
