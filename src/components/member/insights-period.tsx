import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import {
  insightBestDays,
  insightPeriodCurve,
  insightPeriodHeat,
  insightPeriodPresets,
  insightRangeLabel,
  type IInsightRange,
  type IMemberInsightPeriod,
} from '@actunime/types';
import { useRouter } from 'expo-router';
import { CalendarDays, Flame } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { SectionCard, SectionGrid } from '@/components/media/detail-parts';
import { ChartWithTop, SmoothArea, TopList } from '@/components/member/insight-charts';
import { Segmented } from '@/components/segmented';
import { Pressable } from '@/components/tap';
import { usePalette } from '@/components/theme-context';
import { UltinimeEmblem } from '@/components/tier-emblem';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';
import { WEEKDAY_LABELS, formatDay, plural } from '@/lib/insights';
import { localDay, setStatsPeriod } from '@/lib/stats-period-store';

const atNoon = (day: string) => new Date(`${day}T12:00:00`);

/** Le temps que le premier sélecteur se ferme : ouvert trop tôt, le second ne s'affiche pas. */
const PICKER_CLOSE_MS = 350;

function pickLastDay(from: Date, range: IInsightRange | undefined): void {
  const today = new Date();
  DateTimePickerAndroid.open({
    value: range && atNoon(range.to) > from ? atNoon(range.to) : today,
    mode: 'date',
    positiveButton: { label: 'Finir ce jour' },
    negativeButton: { label: 'Annuler' },
    minimumDate: from,
    maximumDate: today,
    onChange: (event, to) => {
      if (event.type === 'set' && to) setStatsPeriod({ from: localDay(from), to: localDay(to) });
    },
  });
}

/** Deux sélecteurs natifs à la suite : le premier jour, puis le dernier. */
function pickDates(range: IInsightRange | undefined): void {
  const today = new Date();
  DateTimePickerAndroid.open({
    value: range ? atNoon(range.from) : today,
    mode: 'date',
    positiveButton: { label: 'Commencer ce jour' },
    negativeButton: { label: 'Annuler' },
    maximumDate: today,
    onChange: (event, from) => {
      if (event.type === 'set' && from) setTimeout(() => pickLastDay(from, range), PICKER_CLOSE_MS);
    },
  });
}

/** Choix de la période (`StatsPeriodBar` du site) : réservé à Ultinime, sur son propre profil. */
export function StatsPeriodBar({ available, since, range }: Readonly<{ available: boolean; since?: string; range?: IInsightRange }>) {
  const router = useRouter();
  if (!available) {
    return (
      <Pressable accessibilityRole="link" onPress={() => router.push('/settings/soutenir')} style={styles.locked}>
        <Txt size="sm" color={Tw.color.mutedForeground} style={styles.flex}>
          <Txt size="sm" weight="medium">
            Depuis toujours.
          </Txt>{' '}
          Choisis une année, les 30 derniers jours ou tes propres dates.
        </Txt>
        <View style={styles.offer}>
          <UltinimeEmblem size={16} />
          <Txt size="xs" weight="semibold">
            Avec Ultinime
          </Txt>
        </View>
      </Pressable>
    );
  }
  const presets = insightPeriodPresets(localDay(new Date()), since);
  const active = range ? presets.find((p) => p.from === range.from && p.to === range.to)?.key : 'all';
  return (
    <View style={styles.bar}>
      <View accessibilityLabel="Période" style={styles.chips}>
        <Chip label="Depuis toujours" active={active === 'all'} onPress={() => setStatsPeriod(undefined)} />
        {presets.map((p) => (
          <Chip key={p.key} label={p.label} active={active === p.key} onPress={() => setStatsPeriod({ from: p.from, to: p.to })} />
        ))}
        <Chip label={active ? 'Choisir les dates' : 'Mes dates'} active={!active} onPress={() => pickDates(range)} />
      </View>
      {range ? (
        <Txt size="sm" color={Tw.color.mutedForeground}>
          {`Seulement les œuvres ajoutées ou avancées ${insightRangeLabel(range)}, d’après ce que tu as noté sur Actunime. Une liste importée n’a pas de dates : elle n’y figure pas.`}
        </Txt>
      ) : null}
    </View>
  );
}

export function PeriodEmpty({ message }: Readonly<{ message: string }>) {
  return (
    <View style={styles.empty}>
      <Txt size="sm" color={Tw.color.mutedForeground} style={styles.center}>
        {message}
      </Txt>
      <Button label="Voir depuis toujours" variant="outline" onPress={() => setStatsPeriod(undefined)} />
    </View>
  );
}

type ICurve = 'units' | 'added' | 'completed';

/** Courbe, plus grosses journées et carte de chaleur de la période (`PeriodActivity` du site). */
export function PeriodActivity({ period, unitWord, columns }: Readonly<{ period: IMemberInsightPeriod; unitWord: string; columns: 1 | 2 }>) {
  const [curve, setCurve] = useState<ICurve>('units');
  const { step, points } = insightPeriodCurve(period);
  const best = insightBestDays(period);
  const total = period.days.reduce((sum, d) => sum + d[curve], 0);
  const what = curve === 'units' ? plural(total, unitWord) : `${plural(total, 'œuvre')} ${curve === 'added' ? 'ajoutée' : 'terminée'}${total > 1 ? 's' : ''}`;
  return (
    <SectionGrid columns={columns}>
      <SectionCard icon={CalendarDays} title="Mon activité">
        <View style={styles.stack}>
          <Txt size="xs" color={Tw.color.mutedForeground}>{`${what}, par ${step}`}</Txt>
          <Segmented
            label="Courbe affichée"
            value={curve}
            onChange={setCurve}
            options={[
              { value: 'units', label: unitWord === 'épisode' ? 'Épisodes' : 'Chapitres' },
              { value: 'added', label: 'Ajouts' },
              { value: 'completed', label: 'Terminés' },
            ]}
          />
          <ChartWithTop
            chart={<SmoothArea data={points.map((p) => ({ label: p.label, value: p[curve] }))} />}
            top={
              best.length > 0 ? (
                <View style={styles.best}>
                  <Txt size="sm" weight="medium">
                    Tes plus grosses journées
                  </Txt>
                  <TopList items={best.map((d) => ({ key: d.day, label: formatDay(d.day), value: plural(d.units, unitWord) }))} />
                </View>
              ) : (
                <Txt size="sm" color={Tw.color.mutedForeground}>{`Aucun ${unitWord} noté pendant cette période.`}</Txt>
              )
            }
          />
        </View>
      </SectionCard>
      <PeriodHeat period={period} unitWord={unitWord} />
    </SectionGrid>
  );
}

function PeriodHeat({ period, unitWord }: Readonly<{ period: IMemberInsightPeriod; unitWord: string }>) {
  const palette = usePalette();
  const scroller = useRef<ScrollView>(null);
  const heat = insightPeriodHeat(period);
  if (heat.activeDays === 0) return null;
  const levels = [alpha(Tw.color.foreground, 0.06), alpha(palette.primary, 0.3), alpha(palette.primary, 0.5), alpha(palette.primary, 0.75), palette.primary];
  const clipped = heat.from !== period.from ? `, ${insightRangeLabel({ from: heat.from, to: period.to })}` : '';
  const summary = `${plural(heat.activeDays, 'jour')} avec au moins un ${unitWord}${clipped}`;
  return (
    <SectionCard icon={Flame} title="Jour après jour">
      <View style={styles.stack}>
        <Txt size="xs" color={Tw.color.mutedForeground}>
          {summary}
        </Txt>
        <View style={styles.heat} accessible accessibilityLabel={summary}>
          <View style={styles.week}>
            {WEEKDAY_LABELS.map((label, i) => (
              <View key={label} style={styles.dayLabel}>
                {i % 2 === 0 ? (
                  <Txt size="10" color={Tw.color.mutedForeground}>
                    {label}
                  </Txt>
                ) : null}
              </View>
            ))}
          </View>
          <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
            <View style={styles.weeks}>
              {heat.weeks.map((week, w) => (
                <View key={week.find(Boolean)?.day ?? w} style={styles.week}>
                  {week.map((cell, i) => (
                    <View key={cell?.day ?? i} style={[styles.cell, cell && { backgroundColor: levels[cell.level] }]} />
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
        <View style={styles.legend} importantForAccessibility="no-hide-descendants">
          <Txt size="xs" color={Tw.color.mutedForeground}>
            Moins
          </Txt>
          {levels.map((color) => (
            <View key={color} style={[styles.key, { backgroundColor: color }]} />
          ))}
          <Txt size="xs" color={Tw.color.mutedForeground}>
            Plus
          </Txt>
        </View>
      </View>
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  bar: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  locked: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: Tw.radius.xl,
    borderWidth: 1,
    borderColor: Tw.color.border,
  },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  empty: { alignItems: 'center', gap: 16, paddingVertical: 40 },
  center: { textAlign: 'center' },
  stack: { gap: 14 },
  best: { gap: 8 },
  heat: { flexDirection: 'row', gap: 8 },
  weeks: { flexDirection: 'row', gap: 4 },
  week: { gap: 4 },
  dayLabel: { height: 16, justifyContent: 'center' },
  cell: { width: 16, height: 16, borderRadius: 3 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  key: { width: 12, height: 12, borderRadius: 3 },
});
