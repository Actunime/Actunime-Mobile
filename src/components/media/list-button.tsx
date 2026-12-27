import { Pencil, Plus } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { ActIcon } from '@/components/act-icon';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import type { IListEntry } from '@/lib/api';
import { STATUS_LABELS } from '@/lib/list-form';
import { LIST_STATUS_META } from '@/lib/list-status';

/**
 * Bouton « Ajouter à ma liste » / « Terminé ✎ » de la barre d'actions de la fiche : pleine largeur sur téléphone,
 * ouvre le tiroir de gestion de l'entrée.
 */
export function ListEntrySheetTrigger({ entry, loading, onPress }: Readonly<{ entry: IListEntry | null; loading?: boolean; onPress: () => void }>) {
  const label = entry ? STATUS_LABELS[entry.status] : 'Ajouter à ma liste';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={entry ? `Modifier : ${label}` : label}
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [styles.button, entry && styles.inList, (pressed || loading) && { opacity: 0.8 }]}
    >
      {entry ? <ActIcon name={LIST_STATUS_META[entry.status].icon} size={18} color={LIST_STATUS_META[entry.status].color} /> : <Plus size={16} color={Tw.color.primaryForeground} />}
      <Txt size="sm" weight="medium" color={entry ? Tw.color.foreground : Tw.color.primaryForeground} numberOfLines={1} style={styles.label}>
        {label}
      </Txt>
      {entry ? <Pencil size={14} color={Tw.color.foreground} style={{ opacity: 0.7 }} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 12, borderRadius: Tw.radius.lg, backgroundColor: Tw.color.primary },
  inList: { backgroundColor: Tw.color.input },
  label: { flex: 1 },
});
