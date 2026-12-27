import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { hexToHsv, hsvToHex, type IHsv } from '@/lib/hsv';
import { useDrag } from './controls';

const HUES = ['#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#ff0000'];

/** Couleur libre au doigt : le carré règle la force et la clarté, la barre règle la teinte. */
export function ColorPicker({ label, value, onChange }: Readonly<{ label: string; value: string; onChange: (value: string) => void }>) {
  const [own, setOwn] = useState<IHsv>(() => hexToHsv(value));
  // Une couleur venue d'ailleurs (pastille, code) remplace la position du doigt ; un gris garde la teinte choisie.
  const outside = hexToHsv(value);
  const hsv = hsvToHex(own) === value.toLowerCase() ? own : outside.s === 0 || outside.v === 0 ? { ...outside, h: own.h } : outside;
  const pick = (next: IHsv) => {
    setOwn(next);
    onChange(hsvToHex(next));
  };
  const area = useDrag((x, y) => pick({ ...hsv, s: x, v: 1 - y }));
  const hue = useDrag((x) => pick({ ...hsv, h: Math.min(x * 360, 359.9) }));
  return (
    <View style={styles.root}>
      <View {...area} accessibilityLabel={`${label} : force et clarté`} style={styles.area}>
        <View pointerEvents="none" style={styles.shade}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="white" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#fff" stopOpacity={1} />
                <Stop offset="1" stopColor="#fff" stopOpacity={0} />
              </LinearGradient>
              <LinearGradient id="black" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#000" stopOpacity={0} />
                <Stop offset="1" stopColor="#000" stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={hsvToHex({ h: hsv.h, s: 1, v: 1 })} />
            <Rect width="100%" height="100%" fill="url(#white)" />
            <Rect width="100%" height="100%" fill="url(#black)" />
          </Svg>
        </View>
        <View pointerEvents="none" style={[styles.knob, { left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: value }]} />
      </View>
      <View {...hue} accessibilityLabel={`${label} : teinte`} style={styles.hue}>
        <Svg pointerEvents="none" width="100%" height={16}>
          <Defs>
            <LinearGradient id="hue" x1="0" y1="0" x2="1" y2="0">
              {HUES.map((color, index) => (
                <Stop key={index} offset={index / (HUES.length - 1)} stopColor={color} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={16} rx={8} fill="url(#hue)" />
        </Svg>
        <View pointerEvents="none" style={[styles.knob, { left: `${(hsv.h / 360) * 100}%`, top: 22, backgroundColor: hsvToHex({ h: hsv.h, s: 1, v: 1 }) }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 4 },
  area: { height: 150 },
  shade: { flex: 1, borderRadius: 8, overflow: 'hidden' },
  hue: { height: 44, justifyContent: 'center' },
  knob: { position: 'absolute', width: 24, height: 24, marginLeft: -12, marginTop: -12, borderRadius: 12, borderWidth: 3, borderColor: '#ffffff' },
});
