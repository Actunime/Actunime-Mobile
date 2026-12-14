import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Tw } from '@/constants/theme';
import { setAudienceConsent, useAudienceChoices } from '@/lib/analytics';

export function PrivacyPrompt({ enabled }: Readonly<{ enabled: boolean }>) {
  const { consent, ready } = useAudienceChoices();
  const [dismissed, setDismissed] = useState(false);
  const router = useRouter();
  const open = enabled && ready && consent === null && !dismissed;
  return (
    <BottomSheet open={open} onClose={() => setDismissed(true)} title="Ta vie privée">
      <View style={styles.body}>
        <Txt size="sm" color={Tw.color.mutedForeground}>
          Actunime est en bêta : accepter les statistiques d’usage nous aide à l’améliorer. Nous mesurons les écrans ouverts, les fonctions utilisées et ton parcours dans l’app, sans lien avec ton compte et sans publicité.
        </Txt>
        <View style={styles.actions}>
          <Button label="Refuser" variant="outline" style={styles.action} onPress={() => setAudienceConsent(false)} />
          <Button label="Accepter" variant="outline" style={styles.action} onPress={() => setAudienceConsent(true)} />
        </View>
        <Pressable
          accessibilityRole="link"
          onPress={() => {
            setDismissed(true);
            router.push('/settings/confidentialite');
          }}
        >
          <Txt size="sm" color={Tw.color.mutedForeground} style={styles.link}>
            Personnaliser
          </Txt>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12, paddingBottom: 8 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
  link: { textAlign: 'center', textDecorationLine: 'underline' },
});
