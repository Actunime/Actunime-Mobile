import { alphaOf, APPEARANCE_PRESET_COLORS, baseColor, closestReadable, CONTRAST_TEXT_MIN, readsWell, SITE_THEME_COLORS, THEME_PRESETS, withAlpha, type IThemeLock } from '@actunime/validations';
import { Check, ChevronDown, ChevronRight, X } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Pressable } from '@/components/tap';
import { usePalette } from '@/components/theme-context';
import { Txt } from '@/components/tw';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Tw } from '@/constants/theme';
import { normalizeHex } from '@/lib/appearance-edit';
import { exactColor } from '@/lib/color-remap';
import { ColorPicker } from './color-picker';
import { SettingRow, SliderRow } from './controls';
import { LockTag } from './lock-tag';

const SURFACE_COLORS = [
  ...new Set(
    THEME_PRESETS.flatMap(({ colors }) => {
      const { background, card } = colors ?? SITE_THEME_COLORS;
      return [background, card];
    }),
  ),
].slice(0, 12);

export interface IColorShortcut {
  label: string;
  color: string;
  active: boolean;
  onPick: () => void;
}

export interface IColorRowProps {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  lock?: IThemeLock | null;
  freeLock?: IThemeLock | null;
  alphaLock?: IThemeLock | null;
  /** Couleur de surface : teintes sombres et opacité réglable. */
  surface?: boolean;
  presets?: readonly string[];
  /** Fonds sur lesquels la couleur doit se lire. */
  against?: readonly string[];
  min?: number;
  shortcuts?: readonly IColorShortcut[];
  first?: boolean;
}

function HexInput({ label, value, onChange }: Readonly<{ label: string; value: string; onChange: (value: string) => void }>) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <TextInput
      value={typed ?? value.toUpperCase()}
      onChangeText={(next) => {
        setTyped(next);
        const hex = next.trim().length >= 6 ? normalizeHex(next) : null;
        if (hex) onChange(hex);
      }}
      onBlur={() => setTyped(null)}
      autoCapitalize="characters"
      autoCorrect={false}
      maxLength={7}
      accessibilityLabel={`${label}, code couleur`}
      style={styles.hex}
    />
  );
}

/** Une couleur du thème : la même ligne et la même feuille de choix partout dans l'éditeur. */
export function ColorRow({ label, hint, value, onChange, lock, freeLock, alphaLock, surface, presets = surface ? SURFACE_COLORS : APPEARANCE_PRESET_COLORS, against, min = CONTRAST_TEXT_MIN, shortcuts, first }: Readonly<IColorRowProps>) {
  const palette = usePalette();
  const [open, setOpen] = useState(false);
  const [free, setFree] = useState(false);
  const color = baseColor(value);
  const set = (next: string) => onChange(surface ? withAlpha(next, alphaOf(value)) : next);
  const readable = !against || readsWell(color, against, min);

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Ouvre le choix de la couleur" onPress={() => setOpen(true)}>
        <SettingRow first={first}>
          <View style={[styles.sample, { backgroundColor: exactColor(value) }]} />
          <View style={styles.flex}>
            <Txt size="sm" weight="medium">
              {label}
            </Txt>
            {hint ? (
              <Txt size="xs" color={Tw.color.mutedForeground}>
                {hint}
              </Txt>
            ) : null}
          </View>
          {lock ? <LockTag lock={lock} /> : null}
          <ChevronRight size={16} color={Tw.color.foreground} />
        </SettingRow>
      </Pressable>

      <BottomSheet open={open} onClose={() => setOpen(false)} title={label} maxHeight={0.62} clear>
        <ScrollView contentContainerStyle={styles.sheet} keyboardShouldPersistTaps="handled">
          {shortcuts?.map((shortcut) => (
            <Pressable key={shortcut.label} accessibilityRole="button" accessibilityState={{ selected: shortcut.active }} onPress={shortcut.onPick} style={[styles.shortcut, { backgroundColor: palette.input }]}>
              <View style={[styles.dot, { backgroundColor: exactColor(shortcut.color) }]} />
              <Txt size="sm" style={styles.flex}>
                {shortcut.label}
              </Txt>
              {shortcut.active ? <Check size={16} color={Tw.color.foreground} /> : null}
            </Pressable>
          ))}

          <View style={styles.swatches}>
            {presets.map((preset) => {
              const active = preset.toLowerCase() === color.toLowerCase();
              return (
                <Pressable key={preset} accessibilityRole="button" accessibilityLabel={`Utiliser ${preset}`} accessibilityState={{ selected: active }} onPress={() => set(preset)} style={styles.swatchBox}>
                  <View style={[styles.ring, active && styles.ringOn]}>
                    <View style={[styles.swatch, { backgroundColor: exactColor(preset) }]} />
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Pressable accessibilityRole="button" accessibilityState={{ expanded: free }} onPress={() => setFree(!free)} style={styles.free}>
            <Txt size="sm" weight="medium" numberOfLines={1} style={styles.freeLabel}>
              Autre couleur
            </Txt>
            <View style={free && styles.flip}>
              <ChevronDown size={16} color={Tw.color.foreground} />
            </View>
            {freeLock ? <LockTag lock={freeLock} /> : null}
          </Pressable>
          {free ? (
            <>
              <ColorPicker label={label} value={color} onChange={set} />
              <View style={styles.code}>
                <Txt size="sm" color={Tw.color.mutedForeground} style={styles.flex}>
                  Code couleur
                </Txt>
                <HexInput label={label} value={color} onChange={set} />
              </View>
            </>
          ) : null}

          {surface ? <SliderRow first label="Opacité" value={Math.round(alphaOf(value) * 100)} max={100} unit="%" onChange={(percent) => onChange(withAlpha(color, percent / 100))} aside={alphaLock ? <LockTag lock={alphaLock} compact /> : null} /> : null}

          {against ? (
            <View accessibilityLiveRegion="polite" style={styles.verdict}>
              {readable ? <Check size={16} color={Tw.color.green400} /> : <X size={16} color={Tw.color.destructive} />}
              <Txt size="sm" style={styles.flex}>
                {readable ? 'Se lit bien' : 'Se lit mal ici'}
              </Txt>
              {readable ? null : (
                <Pressable accessibilityRole="button" onPress={() => set(closestReadable(color, against, min))} style={styles.fix}>
                  <Txt size="sm" weight="medium">
                    Corriger juste assez
                  </Txt>
                </Pressable>
              )}
            </View>
          ) : null}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sample: { width: 32, height: 32, borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)' },
  sheet: { gap: 12, paddingBottom: 16 },
  shortcut: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12, borderRadius: Tw.radius.md },
  dot: { width: 16, height: 16, borderRadius: 8 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  swatchBox: { width: '16.66%', alignItems: 'center' },
  ring: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  ringOn: { borderColor: '#ffffff' },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.25)' },
  free: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  freeLabel: { flexShrink: 0, minWidth: 100 },
  flip: { transform: [{ rotate: '180deg' }] },
  code: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hex: { width: 112, minHeight: 44, paddingHorizontal: 10, borderRadius: Tw.radius.md, backgroundColor: Tw.color.input, color: Tw.color.foreground, fontFamily: 'monospace', fontSize: 14 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  fix: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: Tw.radius.md, borderWidth: 1, borderColor: Tw.color.input },
});
