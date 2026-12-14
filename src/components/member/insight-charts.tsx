import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Line, Path, Polygon, Stop, Text as SvgText } from 'react-native-svg';

import { usePalette } from '@/components/theme-context';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';
import { areaPath, donutArcs, radarPoints, visibleTicks } from '@/lib/insight-charts';

/** Couleurs des parts d'un anneau (`DONUT_COLORS` du site). */
export const DONUT_COLORS = ['#f97316', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#eab308', '#14b8a6', '#ef4444'];

export interface IChartEntry {
  label: string;
  value: number;
}

export interface IDonutEntry extends IChartEntry {
  color: string;
}

/** Largeur du bloc, mesurée : les graphiques se dessinent à la place qu'ils ont. */
function useWidth(): [number, (event: LayoutChangeEvent) => void] {
  const [width, setWidth] = useState(0);
  return [width, (event) => setWidth(Math.round(event.nativeEvent.layout.width))];
}

/** Anneau avec un total au centre (`Donut` du site) ; la légende est le top posé à côté. */
export function Donut({ entries, centerValue, centerLabel }: Readonly<{ entries: IDonutEntry[]; centerValue: string; centerLabel: string }>) {
  const size = 176;
  const arcs = donutArcs(
    entries.map((e) => e.value),
    size / 2,
    size * 0.46,
    size * 0.31,
  );
  return (
    <View style={[styles.donut, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {arcs.map((arc, i) =>
          arc.full ? (
            <Circle key={i} cx={size / 2} cy={size / 2} r={(size * 0.46 + size * 0.31) / 2} stroke={entries[i]!.color} strokeWidth={size * 0.15} fill="none" />
          ) : (
            <Path key={i} d={arc.d} fill={entries[i]!.color} />
          ),
        )}
      </Svg>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
        <Txt size="2xl" weight="bold">
          {centerValue}
        </Txt>
        <Txt size="11" color={Tw.color.mutedForeground}>
          {centerLabel}
        </Txt>
      </View>
    </View>
  );
}

/** Radar (`RadarShape` du site) : une valeur par axe, trois axes au moins. Les libellés tiennent dans le bloc (M5). */
export function RadarShape({ data, height = 260 }: Readonly<{ data: IChartEntry[]; height?: number }>) {
  const palette = usePalette();
  const [width, onLayout] = useWidth();
  const longest = Math.max(...data.map((d) => d.label.length), 1);
  const labelWidth = longest * 7;
  const radius = Math.max(40, Math.min(height / 2 - 22, width / 2 - labelWidth - 10));
  const cx = width / 2;
  const cy = height / 2;
  const max = Math.max(...data.map((d) => d.value), 1);
  const grid = [0.25, 0.5, 0.75, 1].map((level) => radarPoints(data.map(() => level), 1, radius, cx, cy));
  const shape = radarPoints(data.map((d) => d.value), max, radius, cx, cy);
  const labels = radarPoints(data.map(() => 1), 1, radius + 12, cx, cy);
  return (
    <View style={{ height }} onLayout={onLayout}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          {grid.map((ring, i) => (
            <Polygon key={i} points={ring.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={palette.primary} strokeOpacity={0.18} />
          ))}
          {grid[3]!.map((p, i) => (
            <Line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={palette.primary} strokeOpacity={0.18} />
          ))}
          <Polygon points={shape.map((p) => `${p.x},${p.y}`).join(' ')} fill={palette.primary} fillOpacity={0.35} stroke={palette.primary} strokeWidth={2} />
          {labels.map((p, i) => {
            const dx = p.x - cx;
            const anchor = Math.abs(dx) < radius * 0.2 ? 'middle' : dx > 0 ? 'start' : 'end';
            const dy = p.y < cy - radius * 0.8 ? -2 : p.y > cy + radius * 0.8 ? 10 : 4;
            return (
              <SvgText key={i} x={p.x} y={p.y + dy} fontSize={12} fill={palette.primary} fillOpacity={0.75} textAnchor={anchor}>
                {data[i]!.label}
              </SvgText>
            );
          })}
        </Svg>
      ) : null}
    </View>
  );
}

/** Courbe lissée (`SmoothArea` du site) : notes de 1 à 10, époques. Première et dernière étiquette toujours, les autres selon la place. */
export function SmoothArea({ data, height = 190 }: Readonly<{ data: IChartEntry[]; height?: number }>) {
  const palette = usePalette();
  const [width, onLayout] = useWidth();
  const axis = 20;
  const { line, area, points } = areaPath(
    data.map((d) => d.value),
    width,
    height - axis,
    8,
  );
  const ticks = visibleTicks(
    data.map((d) => d.label),
    width,
  );
  return (
    <View style={{ height }} onLayout={onLayout}>
      {width > 0 && points.length > 0 ? (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="aire" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={palette.primary} stopOpacity={0.55} />
              <Stop offset="1" stopColor={palette.primary} stopOpacity={0.03} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill="url(#aire)" />
          <Path d={line} fill="none" stroke={palette.primary} strokeWidth={2.5} />
          <G>
            {ticks.map((i) => (
              <SvgText
                key={i}
                x={points[i]!.x}
                y={height - 4}
                fontSize={12}
                fill={palette.primary}
                fillOpacity={0.7}
                textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
              >
                {data[i]!.label}
              </SvgText>
            ))}
          </G>
        </Svg>
      ) : null}
    </View>
  );
}

/** Jauge circulaire d'un pourcentage (`RingGauge` du site) : l'affinité entre deux membres. */
export function RingGauge({ value, label, size = 144 }: Readonly<{ value: number; label: string; size?: number }>) {
  const palette = usePalette();
  const clamped = Math.max(0, Math.min(100, value));
  const stroke = size * 0.14;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={palette.primary} strokeOpacity={0.15} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={palette.primary}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${(length * clamped) / 100} ${length}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
        <Txt size="2xl" weight="bold" style={styles.gauge}>
          {`${clamped} %`}
        </Txt>
        <Txt size="11" color={Tw.color.mutedForeground}>
          {label}
        </Txt>
      </View>
    </View>
  );
}

/** Bleu de la seconde forme du radar à deux séries (`#38bdf8` du site). */
export const DUEL_COLOR = '#38bdf8';

/** Radar à deux séries (`DuelRadar` du site) : les goûts de deux membres sur les mêmes axes, en part de leur liste. */
export function DuelRadar({ data, aName, bName, height = 280 }: Readonly<{ data: Array<{ label: string; a: number; b: number }>; aName: string; bName: string; height?: number }>) {
  const palette = usePalette();
  const [width, onLayout] = useWidth();
  const longest = Math.max(...data.map((d) => d.label.length), 1);
  const radius = Math.max(40, Math.min(height / 2 - 22, width / 2 - longest * 7 - 10));
  const cx = width / 2;
  const cy = height / 2;
  const max = Math.max(...data.flatMap((d) => [d.a, d.b]), 1);
  const grid = [0.25, 0.5, 0.75, 1].map((level) => radarPoints(data.map(() => level), 1, radius, cx, cy));
  const toPoints = (values: number[]) =>
    radarPoints(values, max, radius, cx, cy)
      .map((p) => `${p.x},${p.y}`)
      .join(' ');
  const labels = radarPoints(data.map(() => 1), 1, radius + 12, cx, cy);
  return (
    <View style={styles.duel}>
      <View style={{ height }} onLayout={onLayout}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {grid.map((ring, i) => (
              <Polygon key={i} points={ring.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={palette.primary} strokeOpacity={0.18} />
            ))}
            {grid[3]!.map((p, i) => (
              <Line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={palette.primary} strokeOpacity={0.18} />
            ))}
            <Polygon points={toPoints(data.map((d) => d.a))} fill={palette.primary} fillOpacity={0.3} stroke={palette.primary} strokeWidth={2} />
            <Polygon points={toPoints(data.map((d) => d.b))} fill={DUEL_COLOR} fillOpacity={0.25} stroke={DUEL_COLOR} strokeWidth={2} />
            {labels.map((p, i) => {
              const dx = p.x - cx;
              const anchor = Math.abs(dx) < radius * 0.2 ? 'middle' : dx > 0 ? 'start' : 'end';
              const dy = p.y < cy - radius * 0.8 ? -2 : p.y > cy + radius * 0.8 ? 10 : 4;
              return (
                <SvgText key={i} x={p.x} y={p.y + dy} fontSize={12} fill={palette.primary} fillOpacity={0.75} textAnchor={anchor}>
                  {data[i]!.label}
                </SvgText>
              );
            })}
          </Svg>
        ) : null}
      </View>
      <View style={styles.legend}>
        {[
          { name: aName, color: palette.primary },
          { name: bName, color: DUEL_COLOR },
        ].map((serie) => (
          <View key={serie.name} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: serie.color }]} />
            <Txt size="xs" color={Tw.color.mutedForeground} numberOfLines={1}>
              {serie.name}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

export interface ITopItem {
  key: string;
  label: string;
  value: string;
  hint?: string;
  color?: string;
  image?: string | null;
}

/** Top 5 posé à côté d'un graphique (`TopList` du site) : rang ou pastille de couleur, image, libellé, valeur. */
export function TopList({ items }: Readonly<{ items: ITopItem[] }>) {
  const palette = usePalette();
  return (
    <View style={styles.top}>
      {items.map((item, i) => (
        <View key={item.key} style={styles.topRow}>
          {item.color ? (
            <View style={[styles.dot, { backgroundColor: item.color }]} />
          ) : (
            <View style={[styles.rank, { backgroundColor: alpha(palette.primary, 0.15) }]}>
              <Txt size="xs" weight="bold" color={palette.primary}>
                {i + 1}
              </Txt>
            </View>
          )}
          {item.image ? <Image source={{ uri: item.image }} style={styles.topImage} contentFit="cover" transition={120} /> : null}
          <Txt size="sm" weight="medium" numberOfLines={2} style={styles.flex}>
            {item.label}
          </Txt>
          <View style={styles.topValue}>
            <Txt size="sm" weight="semibold">
              {item.value}
            </Txt>
            {item.hint ? (
              <Txt size="11" color={Tw.color.mutedForeground}>
                {item.hint}
              </Txt>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * Un graphique et son top (`ChartWithTop` du site) : côte à côte quand le bloc est assez large (selon sa largeur, pas
 * celle de l'écran), l'un sous l'autre sinon.
 */
export function ChartWithTop({ chart, top }: Readonly<{ chart: ReactNode; top: ReactNode }>) {
  const [width, onLayout] = useWidth();
  const side = width >= 560;
  return (
    <View onLayout={onLayout} style={[styles.withTop, side && styles.withTopSide]}>
      {chart ? <View style={[styles.chart, side && styles.half]}>{chart}</View> : null}
      <View style={side && chart ? styles.half : undefined}>{top}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  donut: { alignSelf: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  top: { gap: 8 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Tw.radius.lg,
    borderWidth: 1,
    borderColor: alpha('#ffffff', 0.06),
    backgroundColor: alpha(Tw.color.background, 0.4),
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  rank: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  topImage: { width: 36, height: 36, borderRadius: Tw.radius.md },
  topValue: { alignItems: 'flex-end' },
  withTop: { gap: 20 },
  withTopSide: { flexDirection: 'row', alignItems: 'center' },
  chart: { justifyContent: 'center' },
  half: { flex: 1, minWidth: 0 },
  gauge: { fontSize: 30, lineHeight: 36 },
  duel: { gap: 8 },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '45%' },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
});
