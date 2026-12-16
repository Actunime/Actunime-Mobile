import { StyleSheet, View } from 'react-native';

import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';

/** Note de version (`NOUVEAUTES.md`) : un titre par section, une ligne à puce par changement. */
export function ReleaseNotes({ notes }: Readonly<{ notes: string }>) {
  const lines = notes.split('\n').map((line) => line.trim()).filter(Boolean);
  return (
    <View style={styles.notes}>
      {lines.map((line) =>
        line.startsWith('• ') ? (
          <View key={line} style={styles.item}>
            <Txt size="sm" color={Tw.color.primary}>
              •
            </Txt>
            <Txt size="sm" color={Tw.color.mutedForeground} style={styles.itemText}>
              {line.slice(2)}
            </Txt>
          </View>
        ) : (
          <Txt key={line} size="sm" weight="semibold">
            {line}
          </Txt>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  notes: { gap: 8 },
  item: { flexDirection: 'row', gap: 8 },
  itemText: { flex: 1 },
});
