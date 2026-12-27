import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react-native';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { createContext, useContext, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActIcon } from '@/components/act-icon';
import { CardAction } from '@/components/cards/card-action';
import { ManageEntry } from '@/components/list/manage-entry';
import { openMedia } from '@/components/media-row';
import { SectionGrid } from '@/components/media/detail-parts';
import { SettingsCard, SettingsPage } from '@/components/settings/settings-ui';
import { useLayout } from '@/hooks/use-layout';
import { ErrorState, Loading } from '@/components/states';
import { Segmented } from '@/components/segmented';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import { api, type IListEntry } from '@/lib/api';
import { useAuth } from '@/lib/auth-store';
import { entryShortLabel } from '@/lib/list-form';
import { LIST_STATUS_META } from '@/lib/list-status';
import { useMedia } from '@/lib/queries';

type Period = '7d' | '30d' | 'season';
const PERIODS: { value: Period; label: string }[] = [
  { value: '7d', label: '7 jours' },
  { value: '30d', label: '30 jours' },
  { value: 'season', label: 'Saison' },
];

interface IMediaLine {
  mediaId: string;
  mediaType: 'Anime' | 'Manga';
  title: string | null;
  posterUrl?: string | null;
}

/** Mes entrées par œuvre, pour montrer « Ajouter » ou mon statut sur chaque ligne ; `null` hors connexion. */
const MineContext = createContext<Map<string, IListEntry> | null>(null);

/** « Ajouter » ouvre le choix du statut ; ou mon statut si l'œuvre est déjà dans ma liste (E212). */
function AddOrStatus({ item, onAdd }: Readonly<{ item: IMediaLine; onAdd: (item: IMediaLine) => void }>) {
  const mine = useContext(MineContext);
  if (!mine) return null;
  const entry = mine.get(item.mediaId);
  if (entry) {
    return (
      <View style={styles.status}>
        <ActIcon name={LIST_STATUS_META[entry.status].icon} color={LIST_STATUS_META[entry.status].color} />
        <Txt size="xs" weight="medium" numberOfLines={1}>
          {entryShortLabel(entry)}
        </Txt>
      </View>
    );
  }
  return (
    <CardAction icon={Plus} label="Ajouter" size="small" accessibilityLabel={`Ajouter ${item.title ?? 'cette œuvre'} à ma liste`} onPress={() => onAdd(item)} />
  );
}

function MediaLines({ items, right, onAdd }: Readonly<{ items: IMediaLine[]; right: (index: number) => string; onAdd: (item: IMediaLine) => void }>) {
  return (
    <View style={styles.lines}>
      {items.map((item, index) => (
        <Pressable key={`${item.mediaType}-${item.mediaId}`} accessibilityRole="button" onPress={() => openMedia(item.mediaType === 'Manga' ? 'manga' : 'anime', item.mediaId)} style={[styles.line, index > 0 && styles.lineSeparated]}>
          <Txt size="sm" weight="bold" color={Tw.color.mutedForeground} style={styles.rank}>
            {index + 1}
          </Txt>
          <View style={styles.thumb}>{item.posterUrl ? <Image source={{ uri: item.posterUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
          <View style={styles.flex}>
            <Txt size="sm" weight="medium" numberOfLines={2}>
              {item.title ?? 'Sans titre'}
            </Txt>
            <Txt size="xs" color={Tw.color.mutedForeground}>
              {right(index)}
            </Txt>
          </View>
          <View style={styles.right}>
            <AddOrStatus item={item} onAdd={onAdd} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Communauté (`/communaute` du site) : les chiffres de la période, ce qui se regarde en ce moment et les classements. */
export default function CommunityScreen() {
  const [period, setPeriod] = useState<Period>('7d');
  const [manageId, setManageId] = useState<string | null>(null);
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
  const manageItem = manageId
    ? [...(watching.data?.items ?? []), ...(added.data?.items ?? []), ...(rising.data?.items ?? [])].find((item) => item.mediaId === manageId) ?? null
    : null;
  const manageKind = manageItem?.mediaType === 'Manga' ? 'manga' : 'anime';
  // Même requête et même cache que la fiche : les lignes de la communauté n'ont pas tout `IMedia`.
  const manageMedia = useMedia(manageKind, manageId ?? undefined);

  return (
    <MineContext.Provider value={mine}>
    <SettingsPage wide title="Communauté" description="Ce que les membres suivent en ce moment sur Actunime.">
      <Segmented label="Période" options={PERIODS} value={period} onChange={setPeriod} />

      <View style={styles.first}>
        <Section title={watching.data?.season ? `En ce moment · ${watching.data.season}` : 'En ce moment'} query={watching}>
        {watching.data ? <MediaLines items={watching.data.items} onAdd={(item) => setManageId(item.mediaId)} right={(i) => `${watching.data!.items[i]!.membersCount} membre${watching.data!.items[i]!.membersCount > 1 ? 's' : ''}`} /> : null}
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
        {added.data ? <MediaLines items={added.data.items} onAdd={(item) => setManageId(item.mediaId)} right={(i) => `${added.data!.items[i]!.count} ajout${added.data!.items[i]!.count > 1 ? 's' : ''}`} /> : null}
      </Section>
      <Section title="En hausse" query={rising}>
        {rising.data ? <MediaLines items={rising.data.items} onAdd={(item) => setManageId(item.mediaId)} right={(i) => `${rising.data!.items[i]!.delta > 0 ? '+' : ''}${rising.data!.items[i]!.delta}`} /> : null}
      </Section>
      </SectionGrid>
      {manageId && manageMedia.isError ? <ErrorState error={manageMedia.error} onRetry={() => void manageMedia.refetch()} /> : null}
      <ManageEntry
        kind={manageKind}
        media={manageMedia.data ?? null}
        entry={manageId ? mine?.get(manageId) ?? null : null}
        open={!!manageId && !!manageMedia.data}
        onClose={() => setManageId(null)}
      />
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  counter: { flexGrow: 1, padding: 12, borderRadius: Tw.radius.base, backgroundColor: Tw.color.card, gap: 2 },
  lines: {},
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 64, paddingVertical: 8 },
  // Un filet entre deux lignes : chaque œuvre se distingue de la suivante.
  lineSeparated: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Tw.color.border },
  right: { alignItems: 'flex-end', maxWidth: 130 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rank: { width: 20, textAlign: 'center' },
  thumb: { width: 36, height: 50, borderRadius: Tw.radius.md, overflow: 'hidden', backgroundColor: Tw.color.muted },
});

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
