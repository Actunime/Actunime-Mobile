import { StyleSheet, View, type PressableProps } from 'react-native';

import { Pressable } from '@/components/tap';
import { usePalette } from '@/components/theme-context';
import { ThemedText } from '@/components/themed-text';
import { Colors, Radius, Spacing } from '@/constants/theme';

type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: 'primary' | 'outline' | 'destructive';
  /** Pourquoi le bouton est grisé : affiché sous le bouton tant qu'il l'est (règle G3). */
  reason?: string;
};

/**
 * Bouton Actunime : plein bleu (`--primary`), contour (`--border`) ou rouge (`--destructive`) pour une action qui
 * détruit (règle G8). Grisé, il dit pourquoi quand `reason` est donné (règle G3).
 */
export function Button({ label, variant = 'primary', disabled, reason, style, ...rest }: ButtonProps) {
  const primary = variant === 'primary';
  const destructive = variant === 'destructive';
  const palette = usePalette();
  const themed = palette.isDefault || destructive ? null : { backgroundColor: primary ? palette.primary : palette.input };
  const button = (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={(state) => [
        styles.base,
        primary ? styles.primary : destructive ? styles.destructive : styles.outline,
        themed,
        disabled && styles.disabled,
        state.pressed && styles.pressed,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
    >
      <ThemedText type="smallBold" themeColor={primary ? 'primaryForeground' : 'text'} style={styles.label}>
        {label}
      </ThemedText>
    </Pressable>
  );
  if (!disabled || !reason) return button;
  return (
    <View style={styles.withReason}>
      {button}
      <ThemedText type="small" themeColor="textSecondary" style={styles.reason}>
        {reason}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: Colors.primary },
  outline: { backgroundColor: Colors.backgroundElement, borderWidth: 1, borderColor: Colors.border },
  destructive: { backgroundColor: Colors.destructive },
  withReason: { gap: Spacing.one },
  reason: { textAlign: 'center' },
  /** Toute la largeur du bouton : mesuré au plus juste, Android coupait parfois le libellé (« Ajouter un » pour « Ajouter un doubleur »). */
  label: { alignSelf: 'stretch', textAlign: 'center' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
});
