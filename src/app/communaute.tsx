import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react-native';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { createContext, useContext, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { openMedia } from '@/components/media-row';
import { SectionGrid } from '@/components/media/detail-parts';
import { SettingsCard, SettingsPage } from '@/components/settings/settings-ui';
import { useLayout } from '@/hooks/use-layout';
import { ErrorState, Loading } from '@/components/states';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import { api, type IListEntry } from '@/lib/api';
import { useAuth } from '@/lib/auth-store';
import { entryShortLabel } from '@/lib/list-form';
import { useRemoveEntry, useSaveEntry } from '@/lib/queries';
import { isAlreadyInList, plannedStatus } from '@/lib/recommendations';
import { offerUndo } from '@/lib/undo-store';

type Period = '7d' | '30d' | 'season';
const PERIODS: { id: Period; label: string }[] = [
  { id: '7d', label: '7 jours' },
  { id: '30d', label: '30 jours' },
  { id: 'season', label: 'Saison' },
];

interface IMediaLine {
  mediaId: string;
  mediaType: 'Anime' | 'Manga';
  title: string | null;
  posterUrl?: string | null;
}

/** Mes entrées par œuvre, pour montrer « Ajouter » ou mon statut sur chaque ligne ; `null` hors connexion. */
const MineContext = createContext<Map<string, IListEntry> | null>(null);

/** « Ajouter » sans ouvrir la fiche, annulable ; ou mon statut si l'œuvre est déjà dans ma liste (E212). */
function AddOrStatus({ item }: Readonly<{ item: IMediaLine }>) {
  const mine = useContext(MineContext);
  const save = useSaveEntry();
  const remove = useRemoveEntry();
  const [failed, setFailed] = useState(false);
  if (!mine) return null;
  const entry = mine.get(item.mediaId);
  if (entry) {
    return (
      <Txt size="xs" weight="medium" color={Tw.color.primary} numberOfLines={1} style={styles.status}>
        {entryShortLabel(entry)}
      </Txt>
    );
  }
  const add = async () => {
    setFailed(false);
    try {
      const created = (await save.mutateAsync({ mediaId: item.mediaId, mediaType: item.mediaType, entry: null, fields: { status: plannedStatus(item.mediaType) }, update: {} })) as IListEntry | undefined;
      if (created?.id) offerUndo(`${item.title ?? 'Œuvre'} ajouté à ta liste`, () => remove.mutate({ entry: created, mediaId: item.mediaId }));
    } catch (error) {
      if (!isAlreadyInList(error)) setFailed(true);
    }
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Ajouter ${item.title ?? 'cette œuvre'} à ma liste`} disabled={save.isPending} onPress={() => void add()} style={[styles.add, save.isPending && { opacity: 0.6 }]}>
      <Plus size={14} color={Tw.color.primary} />
      <Txt size="xs" weight="medium" color={failed ? Tw.color.destructive : Tw.color.primary}>
        {failed ? 'Réessayer' : 'Ajouter'}
      </Txt>
    </Pressable>
  );
}

function MediaLines({ items, right }: Readonly<{ items: IMediaLine[]; right: (index: number) => string }>) {
  return (
    <View style={styles.lines}>
      {items.map((item, index) => (
        <Pressable key={`${item.mediaType}-${item.mediaId}`} accessibilityRole="button" onPress={() => openMedia(item.mediaType === 'Manga' ? 'manga' : 'anime', item.mediaId)} style={styles.line}>
          <Txt size="sm" weight="bold" color={Tw.color.mutedForeground} style={styles.rank}>
            {index + 1}
          </Txt>
          <View style={styles.thumb}>{item.posterUrl ? <Image source={{ uri: item.posterUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
          <Txt size="sm" weight="medium" numberOfLines={2} style={styles.flex}>
            {item.title ?? 'Sans titre'}
          </Txt>
          <View style={styles.right}>
            <Txt size="xs" color={Tw.color.mutedForeground}>
              {right(index)}
            </Txt>
            <AddOrStatus item={item} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Communauté (`/communaute` du site) : les chiffres de la période, ce qui se regarde en ce moment et les classements. */
export default function CommunityScreen() {
  const [period, setPeriod] = useState<Period>('7d');
  // Tablette : compteurs sur une ligne, classements en colonnes (M-9).
  const { tablet, landscape } = useLayout();
  const stats = useQuery({ queryKey: ['community', 'stats', period], queryFn: () => api.getCommunityStats(period), staleTime: 5 * 60_000 });
  const watching = useQuery({ queryKey: ['community', 'watching'], queryFn: () => api.getCommunityNowWatching(8), staleTime: 5 * 60_000 });
  const added = useQuery({ queryKey: ['community', 'rank', 'most-added', period], queryFn: () => api.getCommunityRankings('most-added', period, 8), staleTime: 5 * 60_000 });
  const rising = useQuery({ queryKey: ['community', 'rank', 'rising', period], queryFn: () => api.getCommunityRankings('rising', period, 8), staleTime: 5 * 60_000 });
  const { auth } = useAuth();
  const animeEntries = useQuery({ queryKey: ['my-list', 'entries', 'Anime'], queryFn: () => api.getAllMyEntries('Anime'), enabled: !!auth });
  const mangaEntries = useQuery({ queryKey: ['my-list', 'entries', 'Manga'], queryFn: () => api.getAllMyEntries('Manga'), enabled: !!auth });
  const mine = useMemo(() => {
    if (!auth) return null;
    const map = new Map<string, IListEntry>();
    for (const entry of [...(animeEntries.data ?? []), ...(mangaEntries.data ?? [])]) if (entry.mediaId) map.set(entry.mediaId, entry);
    return map;
  }, [auth, animeEntries.data, mangaEntries.data]);

  return (
    <MineContext.Provider value={mine}>
    <SettingsPage wide title="Communauté" description="Ce que les membres suivent en ce moment sur Actunime.">
      <View style={styles.chips}>
        {PERIODS.map((p) => (
          <Pressable key={p.id} accessibilityRole="button" accessibilityState={{ selected: period === p.id }} onPress={() => setPeriod(p.id)} style={[styles.chip, period === p.id && styles.chipOn]}>
            <Txt size="sm" weight="medium" color={period === p.id ? Tw.color.primaryForeground : Tw.color.mutedForeground}>
              {p.label}
            </Txt>
          </Pressable>
        ))}
      </View>

      <View style={styles.first}>
        <Section title={watching.data?.season ? `En ce moment · ${watching.data.season}` : 'En ce moment'} query={watching}>
        {watching.data ? <MediaLines items={watching.data.items} right={(i) => `${watching.data!.items[i]!.membersCount} membre${watching.data!.items[i]!.membersCount > 1 ? 's' : ''}`} /> : null}
        </Section>
      </View>

      {stats.isPending ? (
        <Loading />
      ) : stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <View style={styles.grid}>
          <Counter perRow={tablet ? (landscape ? 6 : 3) : 2} value={stats.data.week.episodesWatched} previous={stats.data.previousWeek.episodesWatched} label="épisodes vus" />
          <Counter perRow={tablet ? (landscape ? 6 : 3) : 2} value={stats.data.week.chaptersRead} previous={stats.data.previousWeek.chaptersRead} label="chapitres lus" />
          <Counter perRow={tablet ? (landscape ? 6 : 3) : 2} value={stats.data.week.listUpdates} previous={stats.data.previousWeek.listUpdates} label="mises à jour" />
          <Counter perRow={tablet ? (landscape ? 6 : 3) : 2} value={stats.data.activeMembers} label="membres actifs" onPress={() => router.push({ pathname: '/search', params: { kind: 'member' } } as Href)} />
          <Counter perRow={tablet ? (landscape ? 6 : 3) : 2} value={stats.data.newMembers} label="nouveaux membres" onPress={() => router.push({ pathname: '/search', params: { kind: 'member' } } as Href)} />
          <Counter perRow={tablet ? (landscape ? 6 : 3) : 2} value={stats.data.membersOnline} label="en ligne" />
        </View>
      )}

      <SectionGrid columns={tablet ? (landscape ? 3 : 2) : 1}>
      <Section title="Les plus ajoutés" query={added}>
        {added.data ? <MediaLines items={added.data.items} right={(i) => `${added.data!.items[i]!.count} ajout${added.data!.items[i]!.count > 1 ? 's' : ''}`} /> : null}
      </Section>
      <Section title="En hausse" query={rising}>
        {rising.data ? <MediaLines items={rising.data.items} right={(i) => `${rising.data!.items[i]!.delta > 0 ? '+' : ''}${rising.data!.items[i]!.delta}`} /> : null}
      </Section>
      </SectionGrid>
    </SettingsPage>
    </MineContext.Provider>
  );
}

/** Une tuile chiffrée (E212) : la valeur, l'écart avec la période d'avant et sa valeur, et sa liste quand elle en a une. */
function Counter({ value, label, perRow, previous, onPress }: Readonly<{ value: number; label: string; perRow: number; previous?: number; onPress?: () => void }>) {
  const delta = previous === undefined || previous === 0 ? null : Math.round(((value - previous) / previous) * 100);
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={[styles.counter, { width: `${Math.floor(100 / perRow) - 3}%` }]}>
      <Txt size="xl" weight="bold">
        {value.toLocaleString('fr-FR')}
        {delta !== null ? (
          <Txt size="sm" weight="medium" color={delta >= 0 ? Tw.color.primary : Tw.color.mutedForeground}>
            {`  ${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta)} %`}
          </Txt>
        ) : null}
      </Txt>
      <Txt size="xs" color={Tw.color.mutedForeground}>
        {label}
      </Txt>
      {previous !== undefined ? (
        <Txt size="11" color={Tw.color.mutedForeground}>
          avant : {previous.toLocaleString('fr-FR')}
        </Txt>
      ) : null}
    </Pressable>
  );
}

function Section({ title, query, children }: Readonly<{ title: string; query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown; data?: { items: unknown[] } }; children: React.ReactNode }>) {
  return (
    <SettingsCard>
      <Txt size="base" weight="medium">
        {title}
      </Txt>
      {query.isPending ? <Loading /> : query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : query.data && query.data.items.length === 0 ? <Txt size="sm" color={Tw.color.mutedForeground}>Rien pour le moment.</Txt> : children}
    </SettingsCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  first: { gap: 12 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: Tw.color.border, backgroundColor: Tw.color.card },
  chipOn: { backgroundColor: Tw.color.primary, borderColor: Tw.color.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  counter: { flexGrow: 1, padding: 12, borderRadius: Tw.radius.md, backgroundColor: Tw.color.card, borderWidth: 1, borderColor: Tw.color.border, gap: 2 },
  lines: { gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  right: { alignItems: 'flex-end', gap: 4, maxWidth: 130 },
  status: { textAlign: 'right' },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: Tw.color.primary },
  rank: { width: 20, textAlign: 'center' },
  thumb: { width: 36, height: 50, borderRadius: 6, overflow: 'hidden', backgroundColor: Tw.color.muted },
});

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
