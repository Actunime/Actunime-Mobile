import { describeTasteCriterion, TasteCriterionLabels, tasteCriterionShare, type ITasteCriterion, type ITasteScore } from '@actunime/types';
import { ChevronRight } from 'lucide-react-native';
import { useId, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { ActIcon } from '@/components/act-icon';
import { Pressable } from '@/components/tap';
import { usePalette } from '@/components/theme-context';
import { Txt } from '@/components/tw';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { alpha, Tw } from '@/constants/theme';

const GRADIENT = ['#5ce1ff', '#94b8ff', '#c58bff'];

function TasteRing({ value, size, stroke, children }: Readonly<{ value: number; size: number; stroke: number; children?: ReactNode }>) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const circle = { cx: size / 2, cy: size / 2, r, fill: 'none', strokeWidth: stroke };
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`t${uid}`}>
            {GRADIENT.map((color, i) => (
              <Stop key={color} offset={String(i / 2)} stopColor={color} />
            ))}
          </LinearGradient>
        </Defs>
        <Circle {...circle} stroke={Tw.color.foreground} strokeOpacity={0.15} />
        {value > 0 ? (
          <Circle {...circle} stroke={`url(#t${uid})`} strokeLinecap="round" strokeDasharray={`${(value / 100) * length} ${length}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

/** Tous les critères, comptés ou non, avec leur part dans le total (`TasteCriteriaList` du site). */
function TasteCriteria({ criteria }: Readonly<{ criteria: ITasteCriterion[] }>) {
  const palette = usePalette();
  return (
    <View style={styles.criteria}>
      {criteria.map((c) => (
        <View key={c.key} style={styles.criterion}>
          <View style={styles.row}>
            <Txt size="sm" weight="medium" color={c.score === null ? Tw.color.mutedForeground : undefined}>
              {TasteCriterionLabels[c.key]}
            </Txt>
            {c.score === null ? null : (
              <Txt size="xs" color={Tw.color.mutedForeground}>
                {`compte pour ${tasteCriterionShare(c, criteria)} %`}
              </Txt>
            )}
            <Txt size="sm" weight="semibold" style={styles.end}>
              {c.score === null ? '—' : `${c.score} %`}
            </Txt>
          </View>
          {c.score === null ? null : (
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${c.score}%`, backgroundColor: palette.primary }]} />
            </View>
          )}
          <Txt size="xs" color={Tw.color.mutedForeground}>
            {describeTasteCriterion(c)}
          </Txt>
        </View>
      ))}
    </View>
  );
}

interface ICommonTastesProps {
  tastes: ITasteScore;
  /** `block` : profil ; `gauge` : statistiques ; `chip` : lignes. */
  layout?: 'block' | 'gauge' | 'chip';
  commonCount?: number;
}

/** Pourcentage de goûts en commun (`CommonTastes` du site) : un appui ouvre ce qui le compose, dans un tiroir. */
export function CommonTastes({ tastes, layout = 'block', commonCount = 0 }: Readonly<ICommonTastesProps>) {
  const [open, setOpen] = useState(false);
  const known = tastes.enoughData !== false;
  const value = known ? tastes.score : 0;
  const percent = known ? `${value} %` : '—';
  const title = known ? `${value} % de goûts en commun` : 'Goûts en commun : pas encore calculables';
  const works = commonCount === 0 ? 'Aucune œuvre en commun' : `${commonCount} œuvre${commonCount > 1 ? 's' : ''} en commun`;
  const criteria = tastes.criteria ?? [];

  const summary = {
    chip: (
      <>
        <ActIcon name="gouts" gradient="tastes" size={16} />
        <Txt size="xs" weight="semibold">
          {percent}
        </Txt>
      </>
    ),
    gauge: (
      <>
        <TasteRing value={value} size={144} stroke={16}>
          <ActIcon name="gouts" gradient="tastes" size={22} />
          <Txt size="2xl" weight="bold">
            {percent}
          </Txt>
        </TasteRing>
        <View style={styles.row}>
          <Txt size="sm" weight="semibold">
            Goûts en commun
          </Txt>
          <ChevronRight size={16} color={Tw.color.mutedForeground} />
        </View>
        <Txt size="sm" color={Tw.color.mutedForeground}>
          {works}
        </Txt>
      </>
    ),
    block: (
      <>
        <TasteRing value={value} size={52} stroke={5}>
          <ActIcon name="gouts" gradient="tastes" size={22} />
        </TasteRing>
        {known ? (
          <Txt size="2xl" weight="bold">
            {percent}
          </Txt>
        ) : null}
        <View style={styles.flex}>
          <Txt size="sm" weight="semibold">
            Goûts en commun
          </Txt>
          <Txt size="xs" color={Tw.color.mutedForeground}>
            {known ? works : 'Pas encore assez d’œuvres pour les calculer'}
          </Txt>
        </View>
        <ChevronRight size={16} color={Tw.color.mutedForeground} />
      </>
    ),
  }[layout];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}, voir le détail`}
        disabled={criteria.length === 0}
        hitSlop={layout === 'chip' ? { top: 10, bottom: 10, left: 6, right: 6 } : undefined}
        onPress={() => setOpen(true)}
        style={styles[layout]}
      >
        {summary}
      </Pressable>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={title}>
        <ScrollView>
          <TasteCriteria criteria={criteria} />
        </ScrollView>
      </BottomSheet>
    </>
  );
}

const SOFT = alpha(Tw.color.foreground, 0.06);

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  end: { marginLeft: 'auto' },
  criteria: { gap: 14, paddingBottom: 16 },
  criterion: { gap: 5 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: Tw.color.muted },
  fill: { height: 4, borderRadius: 2 },
  block: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: Tw.radius.lg, backgroundColor: SOFT },
  gauge: { alignItems: 'center', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28, paddingHorizontal: 8, borderRadius: 14, backgroundColor: SOFT },
});
