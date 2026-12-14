import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';
import type { MediaKind } from '@/lib/api';
import { LIST_KINDS, listHref } from '@/lib/list-kinds';
import { LogoIcon } from './logo-icon';

/** Tiroir ouvert par « Ma liste » dans la barre du bas : on choisit la liste affichée, la page s'ouvre sur ce type. */
export function ListKindSheet({ open, current, onClose }: Readonly<{ open: boolean; current: MediaKind | null; onClose: () => void }>) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Quelle liste ?">
      <View style={styles.list}>
        {LIST_KINDS.map((kind) => {
          const active = kind.value === current;
          return (
            <Pressable
              key={kind.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                onClose();
                router.navigate(listHref(kind.value) as Href);
              }}
              style={[styles.row, active && styles.rowOn]}
            >
              <LogoIcon name={kind.icon} size={24} />
              <View style={styles.text}>
                <Txt size="base" weight="semibold">
                  {kind.label}
                </Txt>
                <Txt size="xs" color={Tw.color.mutedForeground}>
                  {kind.hint}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: 6, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingHorizontal: 12, borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: Tw.color.border },
  rowOn: { borderColor: Tw.color.primary, backgroundColor: alpha(Tw.color.primary, 0.12) },
  text: { flex: 1, gap: 1 },
});
