import type { IEntityInsights } from '@actunime/types';
import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { SectionCard } from '@/components/media/detail-parts';
import { ErrorState, Loading } from '@/components/states';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import { api, type EntityKind } from '@/lib/api';

const TOP = 5;

/** Statistiques d'un personnage, d'une personne ou d'une société : favoris, notes des œuvres, rôles, genres et formats. */
export function EntityStatsSection({ kind, id, onLayout }: Readonly<{ kind: Exclude<EntityKind, 'track'>; id: string; onLayout?: (y: number) => void }>) {
  const stats = useQuery({ queryKey: ['entity-insights', kind, id], queryFn: () => api.getEntityInsights(kind, id), staleTime: 5 * 60_000 });
  const works = stats.data?.works;
  const empty = !!works && works.animes + works.mangas === 0 && !stats.data?.favoriteCount;
  return (
    <SectionCard title="Statistiques" icon={BarChart3} onLayout={onLayout}>
      {stats.isPending ? (
        <Loading />
      ) : stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      ) : empty ? (
        <Txt size="sm" color={Tw.color.mutedForeground}>
          Pas encore de statistiques pour cette fiche.
        </Txt>
      ) : (
        <View style={styles.stack}>
          <View style={styles.counters}>
            <Counter value={String(stats.data.favoriteCount)} label="favoris" />
            <Counter value={stats.data.works.averageScore ? stats.data.works.averageScore.toFixed(1).replace('.', ',') : '–'} label="note moyenne des œuvres" />
            <Counter value={String(stats.data.works.listEntries)} label="ajouts à une liste" />
          </View>
          <Bars title={kind === 'person' ? 'Métiers' : 'Rôles'} rows={kind === 'company' ? [] : stats.data.roles} />
          <Bars title="Genres" rows={stats.data.genres} />
          <Bars title="Formats" rows={stats.data.formats} />
        </View>
      )}
    </SectionCard>
  );
}

function Counter({ value, label }: Readonly<{ value: string; label: string }>) {
  return (
    <View style={styles.counter}>
      <Txt size="xl" weight="bold">
        {value}
      </Txt>
      <Txt size="xs" color={Tw.color.mutedForeground}>
        {label}
      </Txt>
    </View>
  );
}

function Bars({ title, rows }: Readonly<{ title: string; rows: IEntityInsights['genres'] }>) {
  const shown = rows.slice(0, TOP);
  if (shown.length === 0) return null;
  const max = Math.max(...shown.map((row) => row.count));
  return (
    <View style={styles.bars}>
      <Txt size="sm" weight="semibold">
        {title}
      </Txt>
      {shown.map((row) => (
        <View key={row.key} style={styles.barRow}>
          <Txt size="xs" color={Tw.color.mutedForeground} numberOfLines={1} style={styles.barLabel}>
            {row.label ?? row.key}
          </Txt>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${Math.round((row.count / max) * 100)}%` }]} />
          </View>
          <Txt size="xs" style={styles.barCount}>
            {row.count}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  counters: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  counter: { flexGrow: 1, minWidth: 90 },
  bars: { gap: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 110 },
  barTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: Tw.color.muted, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: Tw.color.primary },
  barCount: { width: 32, textAlign: 'right' },
});
