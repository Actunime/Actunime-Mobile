import { router } from 'expo-router';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Screen } from '@/components/screen';
import { useLayout } from '@/hooks/use-layout';
import { Pressable } from '@/components/tap';
import { usePalette } from '@/components/theme-context';
import { Txt } from '@/components/tw';
import { Colors, ScreenGutter, Tw, alpha } from '@/constants/theme';
import { cardOverride } from '@/lib/palette';
import { RouterBackButton } from '@/components/back-button';

/** Page de réglages : retour, titre, explication, contenu qui défile. */
/**
 * Page de réglages. `wide` : toute la largeur, pour une page de cartes et de listes (Communauté, Contributeurs) ; un
 * formulaire de réglages garde la colonne de lecture.
 */
export function SettingsPage({ title, description, wide = false, children }: Readonly<{ title: string; description?: string; wide?: boolean; children: React.ReactNode }>) {
  const palette = usePalette();
  const { gutter } = useLayout();
  return (
    <Screen wide={wide}>
      <ScrollView contentContainerStyle={[styles.content, wide && { paddingHorizontal: gutter }]} keyboardShouldPersistTaps="handled">
        <RouterBackButton fallback="/settings" style={!palette.isDefault ? { backgroundColor: palette.input } : undefined} />
        <View style={styles.head}>
          <Txt size="2xl" weight="bold">
            {title}
          </Txt>
          {description ? (
            <Txt size="sm" color={Tw.color.mutedForeground}>
              {description}
            </Txt>
          ) : null}
        </View>
        {children}
      </ScrollView>
    </Screen>
  );
}

/** Carte de réglages, comme les `SettingsSection` du site. */
export function SettingsCard({ children }: Readonly<{ children: React.ReactNode }>) {
  const palette = usePalette();
  return <View style={[styles.card, cardOverride(palette)]}>{children}</View>;
}

/** Ligne qui mène à un écran de réglages. */
export function SettingsLink({ icon: Icon, label, hint, onPress }: Readonly<{ icon: LucideIcon; label: string; hint?: string; onPress: () => void }>) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
      <Icon size={22} color={Tw.color.mutedForeground} />
      <View style={styles.flex}>
        <Txt size="sm" weight="semibold">
          {label}
        </Txt>
        {hint ? (
          <Txt size="xs" color={Tw.color.mutedForeground}>
            {hint}
          </Txt>
        ) : null}
      </View>
      <ChevronRight size={20} color={Tw.color.mutedForeground} />
    </Pressable>
  );
}

/** Réglage à deux états : toute la ligne bascule l'interrupteur (règle E3), annoncée une seule fois au lecteur d'écran. */
export function SettingsSwitch({ label, hint, value, onChange }: Readonly<{ label: string; hint?: string; value: boolean; onChange: (next: boolean) => void }>) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={styles.link}>
      <View style={styles.flex}>
        <Txt size="sm" weight="semibold">
          {label}
        </Txt>
        {hint ? (
          <Txt size="xs" color={Tw.color.mutedForeground}>
            {hint}
          </Txt>
        ) : null}
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch value={value} trackColor={{ false: Colors.backgroundSelected, true: Colors.primary }} thumbColor={Colors.text} />
      </View>
    </Pressable>
  );
}

/** Message d'état d'une action (enregistré, erreur). */
export function StatusNote({ tone, children }: Readonly<{ tone: 'success' | 'error' | 'info'; children: React.ReactNode }>) {
  const color = tone === 'success' ? Tw.color.green400 : tone === 'error' ? Tw.color.destructive : Tw.color.mutedForeground;
  return (
    <View style={[styles.note, { borderColor: alpha(color, 0.4), backgroundColor: alpha(color, 0.1) }]}>
      <Txt size="sm" color={color}>
        {children}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  // Haut à 8 dp : le bouton « Retour » à la même hauteur que sur les fiches et le profil (règle C4).
  content: { padding: ScreenGutter, paddingTop: 8, gap: 16, paddingBottom: 32 },
  head: { gap: 6 },
  card: { backgroundColor: Tw.color.card, borderRadius: Tw.radius.base, padding: 16, gap: 12, overflow: 'hidden' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6 },
  note: { padding: 12, borderRadius: Tw.radius.lg, borderWidth: 1 },
});
