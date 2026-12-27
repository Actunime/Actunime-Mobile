import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { StatusNote } from '@/components/settings/settings-ui';
import { Pressable } from '@/components/tap';
import { usePalette } from '@/components/theme-context';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import type { IThemeEditor } from '@/hooks/use-theme-draft';
import { LockTag } from './lock-tag';

/** Barre d'enregistrement : ce qui attend un palier est nommé, le reste s'enregistre sans attendre. */
export function SaveBar({ editor, saving, error, onSave, onTiers }: Readonly<{ editor: IThemeEditor; saving: boolean; error: string | null; onSave: () => void; onTiers: () => void }>) {
  const palette = usePalette();
  const { outcome, dirty } = editor;
  if (!outcome || !dirty) return null;
  const { locked, problems, hasChanges } = outcome;
  return (
    <View style={[styles.bar, !palette.isDefault && { borderColor: palette.border, backgroundColor: palette.backgroundImage ? '#000000' : palette.background }]}>
      {locked.length > 0 ? (
        <View style={styles.locked}>
          <View style={styles.row}>
            <Txt size="sm" weight="semibold" style={styles.flex}>
              Pas encore débloqué
            </Txt>
            <Pressable accessibilityRole="link" onPress={onTiers} hitSlop={12}>
              <Txt size="sm" style={styles.link}>
                Voir les paliers
              </Txt>
            </Pressable>
          </View>
          {locked.slice(0, 3).map(({ label, lock }) => (
            <View key={label} style={styles.row}>
              <Txt size="sm" style={styles.flex}>
                {label}
              </Txt>
              <LockTag lock={lock} />
            </View>
          ))}
          {locked.length > 3 ? (
            <Txt size="xs" color={Tw.color.mutedForeground}>
              et {locked.length - 3} autre{locked.length > 4 ? 's' : ''}
            </Txt>
          ) : null}
        </View>
      ) : null}
      {hasChanges ? problems.map((problem) => <StatusNote key={problem} tone="error">{problem}</StatusNote>) : null}
      {error ? <StatusNote tone="error">{error}</StatusNote> : null}
      <View style={styles.actions}>
        <View style={styles.flex}>
          <Button label={saving ? 'Enregistrement…' : locked.length > 0 && hasChanges ? 'Enregistrer le reste' : 'Enregistrer'} disabled={!hasChanges || problems.length > 0 || saving} onPress={onSave} />
        </View>
        <Button label="Annuler" variant="outline" disabled={saving} onPress={editor.reset} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: { gap: 10, padding: 12, borderRadius: Tw.radius.xl, borderWidth: 1, borderColor: Tw.color.border, backgroundColor: Tw.color.card },
  locked: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 24 },
  link: { textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', gap: 8 },
});
