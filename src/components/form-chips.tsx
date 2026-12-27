import { StyleSheet, View } from 'react-native';

import { Field } from '@/components/form-fields';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Selected, Tw } from '@/constants/theme';

interface IFormChipsProps {
  label: string;
  hint?: string;
  options: { value: string; label: string }[];
  value: string | null | undefined;
  onChange: (value: string) => void;
}

/** Choix unique en pastilles dans un formulaire. */
export function FormChips({ label, hint, options, value, onChange }: Readonly<IFormChipsProps>) {
  return (
    <Field label={label} hint={hint}>
      <View style={styles.chips}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onChange(option.value)} style={[styles.chip, selected && styles.chipSelected]}>
              <Txt size="sm" weight="semibold" color={selected ? Selected.color : Tw.color.mutedForeground}>
                {option.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </Field>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: Tw.color.border, backgroundColor: Tw.color.card },
  chipSelected: { backgroundColor: Selected.backgroundColor, borderColor: Selected.borderColor },
});
