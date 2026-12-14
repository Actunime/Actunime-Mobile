import { Grid2x2, Grid3x3, LayoutList, List, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { ScreenGutter, Selected, Tw } from '@/constants/theme';
import type { ListStatus } from '@/lib/api';
import type { ListStatusFilter } from '@/lib/list-filter';
import { STATUS_LABELS } from '@/lib/list-form';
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
 * Bande de statuts du téléphone (`ListStatusStrip`) : une pastille par catégorie (icône + libellé + nombre) sur une
 * seule ligne qui défile horizontalement ; la pastille active est ramenée dans le champ visible à l'ouverture.
 */
export function ListStatusStrip({
  statuses,
  counts,
  value,
  onChange,
  bleed = ScreenGutter,
}: Readonly<{
  statuses: ListStatus[];
  counts: Record<string, number>;
  value: ListStatusFilter;
  onChange: (value: ListStatusFilter) => void;
  /** Marge latérale de la page, que la ligne déborde pour aller d'un bord à l'autre (24 dp sur tablette). */
  bleed?: number;
}>) {
  const items = [
    { key: 'ALL' as ListStatusFilter, label: 'Tous', Icon: ALL_STATUS_META.icon, color: ALL_STATUS_META.color },
    ...statuses.map((status) => ({
      key: status as ListStatusFilter,
      label: STATUS_LABELS[status],
      Icon: LIST_STATUS_META[status].icon,
      color: LIST_STATUS_META[status].color,
    })),
  ];

  const scroll = useRef<ScrollView>(null);
  // Position de chaque pastille dans la ligne, pour ramener la pastille active dans le champ visible.
  const chips = useRef(new Map<ListStatusFilter, { x: number; w: number }>());
  const [viewW, setViewW] = useState(0);
  const [measured, setMeasured] = useState(0);
  const offsetX = useRef(0);

  // À l'ouverture et à chaque changement de filtre, la pastille active est visible : on défile jusqu'à elle si besoin.
  useEffect(() => {
    const chip = chips.current.get(value);
    if (!chip || viewW <= 0) return;
    if (chip.x >= offsetX.current && chip.x + chip.w <= offsetX.current + viewW) return;
    scroll.current?.scrollTo({ x: Math.max(0, chip.x - 8), animated: false });
  }, [value, viewW, measured, statuses]);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      // La ligne occupe toute la largeur de l'écran ; son contenu garde la marge de l'écran au début et à la fin.
      style={{ marginHorizontal: -bleed }}
      onLayout={(event) => setViewW(event.nativeEvent.layout.width)}
      onScroll={(event) => {
        offsetX.current = event.nativeEvent.contentOffset.x;
      }}
      scrollEventThrottle={16}
    >
      <View accessibilityRole="radiogroup" accessibilityLabel="Catégorie de la liste" style={[styles.strip, { paddingHorizontal: bleed }]}>
        {items.map(({ key, label, Icon, color }) => {
          const selected = value === key;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${label}, ${counts[key] ?? 0}`}
              onPress={() => onChange(key)}
              onLayout={(event) => {
                chips.current.set(key, { x: event.nativeEvent.layout.x, w: event.nativeEvent.layout.width });
                if (key === value) setMeasured((n) => n + 1);
              }}
              style={[styles.stripItem, selected && styles.stripItemActive]}
            >
              <Icon size={14} color={selected ? color : Tw.color.mutedForeground} />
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', borderRadius: Tw.radius.md, borderWidth: 1, borderColor: Tw.color.border },
  switchButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  switchButtonActive: { borderWidth: 1, borderColor: Selected.borderColor, backgroundColor: Selected.backgroundColor },
  // Coins intérieurs du cadre (`rounded-md` moins la bordure) pour que le fond de l'actif suive l'arrondi.
  first: { borderTopLeftRadius: Tw.radius.base, borderBottomLeftRadius: Tw.radius.base },
  last: { borderTopRightRadius: Tw.radius.base, borderBottomRightRadius: Tw.radius.base },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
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
