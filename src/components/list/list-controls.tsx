import { Grid2x2, Grid3x3, LayoutList, List, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Selected, Tw } from '@/constants/theme';
import type { ListStatus } from '@/lib/api';
import type { ListStatusFilter } from '@/lib/list-filter';
import { STATUS_LABELS } from '@/lib/list-form';
import { ActIcon } from '@/components/act-icon';
import { ALL_STATUS_META, LIST_STATUS_META } from '@/lib/list-status';

export type ViewMode = 'grid' | 'dense' | 'list' | 'rows';

export const VIEW_MODE_OPTIONS: { value: ViewMode; label: string; icon: LucideIcon }[] = [
  { value: 'grid', label: 'Grille', icon: Grid2x2 },
  { value: 'dense', label: 'Grille compacte', icon: Grid3x3 },
  { value: 'list', label: 'Liste détaillée', icon: LayoutList },
  { value: 'rows', label: 'Liste compacte', icon: List },
];

/**
 * Choix de la disposition (`ListViewSwitcher` du site) : quatre boutons `size-8` dans un cadre `rounded-md border` ;
 * le choix actif prend le style neutre `Selected` (fond `input` à 30 %, bordure `input`, icône claire), sans bleu.
 */
export function ListViewSwitcher({ value, onChange }: Readonly<{ value: ViewMode; onChange: (mode: ViewMode) => void }>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Disposition de la liste" style={styles.switcher}>
      {VIEW_MODE_OPTIONS.map(({ value: mode, label, icon: Icon }, index) => {
        const active = value === mode;
        return (
          <Pressable
            key={mode}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={label}
            onPress={() => onChange(mode)}
            style={[
              styles.switchButton,
              index === 0 && styles.first,
              index === VIEW_MODE_OPTIONS.length - 1 && styles.last,
              active && styles.switchButtonActive,
            ]}
          >
            <Icon size={16} color={active ? Selected.color : Tw.color.mutedForeground} />
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Bande de statuts du téléphone (`ListStatusStrip`) : une pastille par catégorie (icône + libellé + nombre), qui
 * passent à la ligne comme sur le site, sans défilement horizontal.
 */
export function ListStatusStrip({
  statuses,
  counts,
  value,
  onChange,
}: Readonly<{
  statuses: ListStatus[];
  counts: Record<string, number>;
  value: ListStatusFilter;
  onChange: (value: ListStatusFilter) => void;
}>) {
  const items = [
    { key: 'ALL' as ListStatusFilter, label: 'Tous', icon: ALL_STATUS_META.icon, color: ALL_STATUS_META.color },
    ...statuses.map((status) => ({
      key: status as ListStatusFilter,
      label: STATUS_LABELS[status],
      icon: LIST_STATUS_META[status].icon,
      color: LIST_STATUS_META[status].color,
    })),
  ];

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Catégorie de la liste" style={styles.strip}>
      {items.map(({ key, label, icon, color }) => {
        const selected = value === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${label}, ${counts[key] ?? 0}`}
            onPress={() => onChange(key)}
            style={[styles.stripItem, selected && styles.stripItemActive]}
          >
            <ActIcon name={icon} size={15} color={color} />
            <Txt size="xs" weight="semibold" color={selected ? Selected.color : Tw.color.foreground}>
              {label}
            </Txt>
            <Txt size="xs" tabular color={Tw.color.mutedForeground}>
              {counts[key] ?? 0}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', borderRadius: Tw.radius.md, borderWidth: 1, borderColor: Tw.color.border },
  switchButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  switchButtonActive: { borderWidth: 1, borderColor: Selected.borderColor, backgroundColor: Selected.backgroundColor },
  // Coins intérieurs du cadre (`rounded-md` moins la bordure) pour que le fond de l'actif suive l'arrondi.
  first: { borderTopLeftRadius: Tw.radius.base, borderBottomLeftRadius: Tw.radius.base },
  last: { borderTopRightRadius: Tw.radius.base, borderBottomRightRadius: Tw.radius.base },
  strip: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  stripItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: Tw.radius.full,
    borderWidth: 1,
    borderColor: Tw.color.border,
    paddingHorizontal: 12,
  },
  // Actif neutre (PO, 2026-12-14) : seule l'icône garde la couleur du statut, le fond, la bordure et le libellé suivent `Selected`.
  stripItemActive: { borderColor: Selected.borderColor, backgroundColor: Selected.backgroundColor },
});
