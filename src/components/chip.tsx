import { StyleSheet } from 'react-native';

import { Pressable } from '@/components/tap';
import { ThemedText } from '@/components/themed-text';
import { Colors, Radius, Selected, Spacing } from '@/constants/theme';

interface IChipProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}

/** Pastille de choix (filtre, statut, visibilité). */
export function Chip({ label, active, disabled, onPress }: Readonly<IChipProps>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, active && { borderColor: Selected.borderColor, backgroundColor: Selected.backgroundColor }, disabled && styles.disabled]}
    >
      <ThemedText type="small" style={active ? { color: Selected.color } : { color: Colors.textSecondary }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
});
