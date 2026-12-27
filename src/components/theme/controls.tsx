import { Check } from 'lucide-react-native';
import { useRef, type ReactNode } from 'react';
import { StyleSheet, Switch, View, type GestureResponderEvent, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { SettingsCard } from '@/components/settings/settings-ui';
import { Pressable } from '@/components/tap';
import { usePalette } from '@/components/theme-context';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';

/** Contrôles de l'éditeur de thème : les mêmes pièces que sur le site (`ThemeEditor/controls` de `@actunime/ui`). */

export function ThemeSection({ title, aside, children }: Readonly<{ title: string; aside?: ReactNode; children: ReactNode }>) {
  return (
    <SettingsCard>
      <View style={styles.head}>
        <Txt size="base" weight="semibold" accessibilityRole="header" style={styles.flex}>
          {title}
        </Txt>
        {aside}
      </View>
      {children}
    </SettingsCard>
  );
}

export function SettingRow({ first, style, children }: Readonly<{ first?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }>) {
  return <View style={[styles.row, !first && styles.line, style]}>{children}</View>;
}

/** Toute la ligne bascule l'interrupteur (règle E3). */
export function SwitchRow({ label, checked, onChange, aside, first }: Readonly<{ label: string; checked: boolean; onChange: (value: boolean) => void; aside?: ReactNode; first?: boolean }>) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked }} onPress={() => onChange(!checked)} style={[styles.row, !first && styles.line]}>
      <Txt size="sm" style={styles.flex}>
        {label}
      </Txt>
      {aside}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch value={checked} trackColor={{ true: Tw.color.primary, false: Tw.color.input }} thumbColor="#ffffff" />
      </View>
    </Pressable>
  );
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Suit le doigt sur une zone et rend sa position, de 0 à 1 dans chaque sens. La page ne défile pas pendant le geste.
 */
export function useDrag(onMove: (x: number, y: number) => void) {
  const box = useRef({ width: 1, height: 1, left: 0, top: 0 });
  const follow = ({ pageX, pageY }: { pageX: number; pageY: number }) => {
    const { width, height, left, top } = box.current;
    onMove(clamp((pageX - left) / width), clamp((pageY - top) / height));
  };
  return {
    onLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      box.current = { ...box.current, width: nativeEvent.layout.width, height: nativeEvent.layout.height };
    },
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: ({ nativeEvent }: GestureResponderEvent) => {
      box.current = { ...box.current, left: nativeEvent.pageX - nativeEvent.locationX, top: nativeEvent.pageY - nativeEvent.locationY };
      follow(nativeEvent);
      return true;
    },
    onResponderMove: ({ nativeEvent }: GestureResponderEvent) => follow(nativeEvent),
  };
}

export function SliderRow({ label, value, max, unit, onChange, aside, first }: Readonly<{ label: string; value: number; max: number; unit: string; onChange: (value: number) => void; aside?: ReactNode; first?: boolean }>) {
  const { primary } = usePalette();
  const drag = useDrag((x) => onChange(Math.round(x * max)));
  const step = (direction: 1 | -1) => onChange(Math.min(max, Math.max(0, value + direction * Math.max(1, Math.round(max / 20)))));
  const percent = `${(value / max) * 100}%` as const;
  return (
    <SettingRow first={first}>
      <Txt size="sm" style={styles.sliderLabel}>
        {label}
      </Txt>
      <View
        {...drag}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max, now: value, text: `${value} ${unit}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 1 : -1)}
        style={styles.slider}
      >
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.fill, { width: percent, backgroundColor: primary }]} />
          <View style={[styles.thumb, { left: percent, backgroundColor: primary }]} />
        </View>
      </View>
      <Txt size="sm" tabular style={styles.sliderValue}>
        {value} {unit}
      </Txt>
      {aside}
    </SettingRow>
  );
}

export function TileGroup({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.tiles}>
      {children}
    </View>
  );
}

/** Tuile à choisir : le dessin, le nom, la coche, et ce qui la débloque. `columns` : combien tiennent sur une ligne. */
export function Tile({ label, selected, onSelect, aside, disabled, columns = 2, children }: Readonly<{ label: string; selected: boolean; onSelect: () => void; aside?: ReactNode; disabled?: boolean; columns?: 2 | 3 | 4; children: ReactNode }>) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onSelect}
      style={[styles.tile, { flexBasis: columns === 2 ? '40%' : columns === 3 ? '28%' : '21%' }, selected && styles.tileOn, selected && !palette.isDefault && { borderColor: palette.primary, backgroundColor: palette.input }, disabled && styles.off]}
    >
      <View style={styles.tileArt}>{children}</View>
      <View style={styles.tileFoot}>
        <Txt size="xs" weight="medium" style={styles.tileLabel}>
          {label}
        </Txt>
        {aside}
        {selected ? <Check size={14} color={Tw.color.foreground} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6 },
  line: { borderTopWidth: 1, borderTopColor: Tw.color.border },
  sliderLabel: { width: 64 },
  sliderValue: { width: 48, textAlign: 'right' },
  slider: { flex: 1, height: 44, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: Tw.color.input },
  fill: { height: 6, borderRadius: 3 },
  thumb: { position: 'absolute', top: -7, marginLeft: -10, width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#ffffff' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexShrink: 1, minWidth: 0, padding: 8, borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: Tw.color.border },
  tileOn: { borderColor: Tw.color.primary, backgroundColor: 'rgba(43, 69, 135, 0.3)' },
  off: { opacity: 0.6 },
  tileArt: { flexGrow: 1 },
  tileFoot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, marginTop: 6, minHeight: 20 },
  tileLabel: { flexGrow: 1 },
});
