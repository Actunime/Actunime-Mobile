import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/tw';
import { Floating, Radius, Spacing, Tw } from '@/constants/theme';
import { runUndo, useUndoOffer } from '@/lib/undo-store';

/** Hauteur de la barre du bas, plus une marge : le bandeau se pose juste au-dessus. */
const ABOVE_NAV = 68 + Spacing.three;

/** Bandeau « Annuler » du dernier geste réversible (règle G1), au-dessus de la barre du bas. */
export function UndoBar() {
  const offer = useUndoOffer();
  const insets = useSafeAreaInsets();
  if (!offer) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + ABOVE_NAV }]}>
      <View style={styles.bar} accessibilityLiveRegion="polite">
        <Txt size="sm" style={styles.message} numberOfLines={2}>
          {offer.message}
        </Txt>
        <Pressable accessibilityRole="button" onPress={runUndo} hitSlop={8} style={styles.action}>
          <Txt size="sm" weight="bold" color={Tw.color.primary}>
            Annuler
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: Spacing.three },
  bar: { ...Floating, width: '100%', maxWidth: 560, flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two, paddingLeft: Spacing.three, paddingRight: Spacing.two, borderRadius: Radius.medium },
  message: { flex: 1 },
  action: { paddingHorizontal: Spacing.two, paddingVertical: Spacing.one },
});
