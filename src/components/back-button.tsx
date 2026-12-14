import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { StyleSheet, type ViewStyle } from 'react-native';

import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';

/** Bouton « Retour » dessiné comme le site (≈ 32 dp de haut), zone touchée 44 dp via `hitSlop`. */
export function BackButton({ onPress, label = 'Retour', style }: Readonly<{ onPress: () => void; label?: string; style?: ViewStyle }>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6, left: 0, right: 0 }}
      style={[styles.back, style]}
    >
      <ArrowLeft size={16} color={Tw.color.foreground} />
      <Txt size="sm">{label}</Txt>
    </Pressable>
  );
}

/** Variante qui utilise `router.back()` ou une route de repli. */
export function RouterBackButton({ fallback, style }: Readonly<{ fallback: string; style?: ViewStyle }>) {
  return (
    <BackButton onPress={() => (router.canGoBack() ? router.back() : router.navigate(fallback))} style={style} />
  );
}

const styles = StyleSheet.create({
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Tw.radius.md,
    backgroundColor: Tw.color.muted,
  },
});
