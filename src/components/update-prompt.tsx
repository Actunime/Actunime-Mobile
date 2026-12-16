import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ReleaseNotes } from '@/components/release-notes';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Tw } from '@/constants/theme';
import { dismissLaunchUpdate, installUpdate, openUpdatePage, useLaunchUpdate } from '@/lib/update-store';

/** Mise à jour téléchargée au lancement : ce qui change, puis « Plus tard » ou « Installer ». Reste proposée dans Paramètres. */
export function UpdatePrompt({ allowed }: Readonly<{ allowed: boolean }>) {
  const update = useLaunchUpdate();
  if (!update) return null;
  const { info, path } = update;
  return (
    <BottomSheet open={allowed} onClose={dismissLaunchUpdate} title="Mise à jour prête">
      <View style={styles.body}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {info.notes ? <ReleaseNotes notes={info.notes} /> : null}
          <Txt size="xs" color={Tw.color.mutedForeground}>
            {`Version ${info.version}`}
          </Txt>
        </ScrollView>
        <View style={styles.actions}>
          <Button label="Plus tard" variant="outline" style={styles.action} onPress={dismissLaunchUpdate} />
          <Button label="Installer" style={styles.action} onPress={() => void installUpdate(info, path)} />
        </View>
        <Pressable accessibilityRole="link" onPress={() => void openUpdatePage(info)} style={styles.link}>
          <Txt size="sm" color={Tw.color.mutedForeground} style={styles.linkText}>
            Télécharger avec le navigateur
          </Txt>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { flexShrink: 1, gap: 12, paddingBottom: 8 },
  scroll: { flexShrink: 1 },
  content: { gap: 12 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
});
