import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';

export interface ISegmentedOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Choix exclusif court (période, vue), comme le `SegmentedControl` du site : un rail `bg-muted/50` `rounded-lg`, le choix
 * actif sur le fond de la page. La zone touchée dépasse le dessin pour atteindre 44 dp de haut.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: Readonly<{ options: readonly ISegmentedOption<T>[]; value: T; onChange: (value: T) => void; label?: string }>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.rail}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            hitSlop={{ top: 10, bottom: 10 }}
            onPress={() => onChange(option.value)}
            style={[styles.option, active && styles.active]}
          >
            <Txt size="xs" weight="medium" color={active ? Tw.color.foreground : Tw.color.mutedForeground}>
              {option.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'flex-start', gap: 4, padding: 2, borderRadius: Tw.radius.lg, backgroundColor: alpha(Tw.color.muted, 0.5) },
  option: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Tw.radius.md },
  active: {
    backgroundColor: Tw.color.background,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
});
