import { useQueryClient } from '@tanstack/react-query';
import { router, type ErrorBoundaryProps } from 'expo-router';
import { TriangleAlert } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Txt } from '@/components/tw';
import { ScreenGutter, Tw } from '@/constants/theme';
import { BackButton } from '@/components/back-button';
import { reportScreenError } from '@/lib/error-reports';

/**
 * Garde d'erreur de chaque écran (export `ErrorBoundary` d'Expo Router) : une erreur imprévue reste dans l'écran,
 * dite en français avec « Réessayer », au lieu de fermer toute l'app (règles R1, R2). La barre du bas reste utilisable.
 */
export function RouteError({ error, retry }: Readonly<ErrorBoundaryProps>) {
  const client = useQueryClient();
  useEffect(() => reportScreenError(error), [error]);
  const again = async () => {
    // Recharge les données de l'écran : une réponse inattendue gardée en cache referait échouer l'affichage.
    await client.invalidateQueries();
    await retry();
  };
  return (
    <Screen>
      {router.canGoBack() ? (
        <View style={styles.top}>
          <BackButton onPress={() => router.back()} />
        </View>
      ) : null}
      <View style={styles.center}>
        <TriangleAlert size={36} color={Tw.color.amber500} />
        <Txt size="lg" weight="semibold" style={styles.text}>
          Cet écran n’a pas pu s’afficher
        </Txt>
        <Txt size="sm" color={Tw.color.mutedForeground} style={styles.text}>
          Actunime a renvoyé une réponse inattendue. Le reste de l’application fonctionne.
        </Txt>
        <Button label="Réessayer" onPress={again} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: ScreenGutter, paddingTop: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  text: { textAlign: 'center' },
});
