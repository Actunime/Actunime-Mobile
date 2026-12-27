import { router, useLocalSearchParams } from 'expo-router';
import { ChevronDown, Flame } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/tap';
import { Button } from '@/components/button';
import { MediaRail } from '@/components/media-rail';
import { CardListButton, MediaDetailedCard, MediaGridCard, MediaRowCard } from '@/components/cards/media-cards';
import { FilterBar } from '@/components/list/filter-bar';
import { EntityDirectory } from '@/components/entity/entity-directory';
import { MemberDirectory } from '@/components/member/member-directory';
import { ListViewSwitcher, type ViewMode } from '@/components/list/list-controls';
import { ManageEntry } from '@/components/list/manage-entry';
import { openMedia } from '@/components/media-row';
import { Screen } from '@/components/screen';
import { SearchTypeSheet } from '@/components/nav/search-type-sheet';
import { EmptyState, ErrorState } from '@/components/states';
import { Txt } from '@/components/tw';
import { ScreenGutter, Selected, Tw, alpha } from '@/constants/theme';
import { LIST_PANE_WIDTH, useLayout } from '@/hooks/use-layout';
import { useViewMode } from '@/hooks/use-view-mode';
import { mediaId, type IListEntry, type IMedia, type MediaKind } from '@/lib/api';
import { SEARCH_TYPES, isSearchType, type SearchType } from '@/lib/search-types';
import { DEFAULT_SEARCH_SORT, SEARCH_SORT_FIELDS, SEARCH_SORT_LABELS, type IListQuery, type IListSort } from '@/lib/list-filter';
import { useCatalogSearch, useFriendsByMedia, useStudioNames, useMetadataNames, useMyEntries, useSeasonAnimes, useTrending } from '@/lib/queries';
import { MediaDetail } from '../media/[kind]/[id]';

/**
 * Le type en titre-bouton « Animes ⌄ » : il ouvre le même tiroir « Que cherches-tu ? » que « Recherche » dans la barre
 * du bas, plutôt que de répéter les types en pastilles (choix du PO, 2026-12-13).
 */
function TypeTitle({ value }: Readonly<{ value: SearchType }>) {
  const [open, setOpen] = useState(false);
  const label = SEARCH_TYPES.find((entry) => entry.value === value)?.label;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, changer ce que je cherche`} onPress={() => setOpen(true)} style={styles.typeTitle}>
        <Txt size="2xl" weight="bold">
          {label}
        </Txt>
        <ChevronDown size={22} color={Tw.color.mutedForeground} />
      </Pressable>
      <SearchTypeSheet open={open} current={value} onClose={() => setOpen(false)} />
    </>
  );
}

const COLUMNS: Record<ViewMode, number> = { grid: 2, dense: 3, list: 1, rows: 1 };
const GAP: Record<ViewMode, number> = { grid: 12, dense: 8, list: 12, rows: 8 };
const PERIODS = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7 jours' },
  { value: '30d', label: '30 jours' },
] as const;
type Period = (typeof PERIODS)[number]['value'];

/**
 * Recherche, transposée des pages Animes / Mangas du site (`Actunime-Web/src/routes/animes/index.tsx`) : titre et
 * nombre de résultats, disposition, tendances, barre de filtres (« Trier », « Filtres ») et cartes détaillées
 * avec ma progression quand l'œuvre est dans ma liste.
 */
function MediaSearch({ kind }: Readonly<{ kind: MediaKind }>) {
  const [query, setQuery] = useState<IListQuery>({});
  const [sort, setSort] = useState<IListSort>(DEFAULT_SEARCH_SORT);
  const [viewMode, setViewMode] = useViewMode();
  const [trending, setTrending] = useState<Period | null>(null);
  const [manageId, setManageId] = useState<string | null>(null);
  const [browse, setBrowse] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const idle = !browse && !trending && Object.keys(query).length === 0;
  const weekTrend = useTrending(kind, '7d', idle);
  const season = useSeasonAnimes('current');
  // Deux volets en paysage tablette (M-9), colonnes doublées en portrait tablette.
  const { tablet, twoPane, gutter } = useLayout();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const columns = COLUMNS[viewMode] * (tablet && !twoPane ? 2 : 1);

  const search = useCatalogSearch(kind, { query, sort, limit: 20, onlyVerified: true });
  const trend = useTrending(kind, trending ?? '7d', trending !== null);
  const mine = useMyEntries(kind === 'anime' ? 'Anime' : 'Manga');

  const results = useMemo(
    () => (trending ? (trend.data ?? []) : (search.data?.pages.flatMap((page) => page.results) ?? [])),
    [trending, trend.data, search.data],
  );
  const total = trending ? trend.data?.length : search.data?.pages[0]?.total;
  const loading = trending ? trend.isPending : search.isPending;
  const error = trending ? trend.error : search.error;

  const entryOf = useMemo(() => {
    const byMedia = new Map<string, IListEntry>();
    for (const entry of mine.data ?? []) if (entry.mediaId) byMedia.set(entry.mediaId, entry);
    return (media: IMedia) => byMedia.get(mediaId(media)) ?? null;
  }, [mine.data]);

  const pages = useMemo(() => (trending ? [trend.data ?? []] : (search.data?.pages.map((page) => page.results) ?? [])), [trending, trend.data, search.data]);
  const friends = useFriendsByMedia(useMemo(() => pages.map((page) => page.map(mediaId)), [pages]));
  const studios = useStudioNames(
    useMemo(() => (kind === 'anime' && viewMode === 'list' ? pages.map((page) => [...new Set(page.flatMap((m) => (m.companies ?? []).map((c) => c.id)))]) : []), [kind, viewMode, pages]),
  );

  const genreIds = useMemo(() => results.flatMap((m) => m.genres ?? []), [results]);
  const genres = useMetadataNames(genreIds);
  const genresOf = (media?: IMedia | null) =>
    (media?.genres ?? [])
      .map((id) => genres.data?.find((g) => String(g.id) === String(id)))
      .filter((g): g is NonNullable<typeof g> => !!g);

  const rows = useMemo(() => {
    const out: IMedia[][] = [];
    for (let i = 0; i < results.length; i += columns) out.push(results.slice(i, i + columns));
    return out;
  }, [results, columns]);
  // Le volet de droite n'est jamais vide : le premier résultat s'y affiche d'office.
  const shownId = selectedId && results.some((m) => mediaId(m) === selectedId) ? selectedId : results[0] ? mediaId(results[0]) : null;
  useEffect(() => {
    if (!twoPane) setSelectedId(null);
  }, [twoPane]);

  const manageMedia = manageId ? results.find((m) => mediaId(m) === manageId) ?? null : null;

  const renderCard = (media: IMedia) => {
    const id = mediaId(media);
    const entry = entryOf(media);
    const social = friends[id];
    const open = () => (twoPane ? setSelectedId(id) : openMedia(kind, id));
    const manage = () => setManageId(id);
    const action = <CardListButton entry={entry} onPress={manage} />;
    if (viewMode === 'grid' || viewMode === 'dense') {
      return <MediaGridCard kind={kind} media={media} entry={entry} social={social} onPress={open} dense={viewMode === 'dense'} />;
    }
    if (viewMode === 'rows') return <MediaRowCard kind={kind} media={media} entry={entry} social={social} onPress={open} action={action} />;
    return (
      <MediaDetailedCard
        kind={kind}
        media={media}
        entry={entry}
        social={social}
        studio={(media.companies ?? []).map((company) => studios[company.id]).find(Boolean)}
        onPress={open}
        genres={genresOf(media)}
        result
        action={action}
      />
    );
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <View style={styles.title}>
          <TypeTitle value={kind} />
          {!loading && total ? (
            <Txt size="sm" color={Tw.color.mutedForeground}>
              ({total} {trending ? 'tendances' : 'résultats'})
            </Txt>
          ) : null}
        </View>
        <View style={styles.tools}>
          <Pressable accessibilityRole="button" accessibilityLabel="Disposition" accessibilityState={{ expanded: moreOpen }} onPress={() => setMoreOpen((open) => !open)} style={styles.more}>
            <Txt size="base" weight="bold">
              ⋯
            </Txt>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tendances"
            accessibilityState={{ selected: trending !== null }}
            onPress={() => setTrending(trending ? null : '7d')}
            style={[styles.trend, trending ? { backgroundColor: Selected.backgroundColor, borderColor: Selected.borderColor } : styles.trendOff]}
          >
            <Flame size={14} color={trending ? Selected.color : Tw.color.mutedForeground} />
          </Pressable>
        </View>
      </View>
      {moreOpen ? (
        <View style={styles.moreRow}>
          <Txt size="sm" color={Tw.color.mutedForeground}>
            Disposition
          </Txt>
          <ListViewSwitcher value={viewMode} onChange={setViewMode} />
        </View>
      ) : null}
      {trending ? (
        <View style={styles.periods}>
          {PERIODS.map((period) => {
            const on = trending === period.value;
            return (
              <Pressable key={period.value} onPress={() => setTrending(period.value)} style={[styles.period, on && styles.periodOn]}>
                <Txt size="xs" weight="medium" color={on ? Tw.color.foreground : Tw.color.mutedForeground}>
                  {period.label}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <FilterBar
          key={kind}
          kind={kind}
          query={query}
          onQueryChange={setQuery}
          sort={sort}
          onSortChange={setSort}
          sortFields={SEARCH_SORT_FIELDS[kind]}
          sortLabels={SEARCH_SORT_LABELS}
        />
      )}
      {idle ? (
        <View style={styles.rails}>
          {(weekTrend.data ?? []).length > 0 ? (
            <View style={styles.rail}>
              <Txt size="lg" weight="semibold">
                Tendances de la semaine
              </Txt>
              <MediaRail kind={kind} items={weekTrend.data!.slice(0, 12)} />
            </View>
          ) : null}
          {kind === 'anime' && (season.data ?? []).length > 0 ? (
            <View style={styles.rail}>
              <Txt size="lg" weight="semibold">
                Saison en cours
              </Txt>
              <MediaRail kind={kind} items={season.data!.slice(0, 12)} />
            </View>
          ) : null}
          <Button label="Parcourir tout le catalogue" variant="outline" onPress={() => setBrowse(true)} />
        </View>
      ) : null}
    </View>
  );

  const listView = (
      <FlatList
        key={`cols-${columns}`}
        data={idle || loading || error ? [] : rows}
        keyExtractor={(row) => row.map(mediaId).join('-')}
        ListHeaderComponent={header}
        contentContainerStyle={[styles.content, { paddingHorizontal: twoPane ? 16 : gutter }]}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={6}
        onEndReached={() => !trending && search.hasNextPage && !search.isFetchingNextPage && search.fetchNextPage()}
        onEndReachedThreshold={0.6}
        renderItem={({ item }) => (
          <View style={[styles.row, { gap: GAP[viewMode], marginBottom: GAP[viewMode] }]}>
            {item.map((media) => (
              <View key={mediaId(media)} style={[styles.cell, twoPane && mediaId(media) === shownId && styles.selected]}>
                {renderCard(media)}
              </View>
            ))}
            {Array.from({ length: columns - item.length }, (_, i) => (
              <View key={`pad-${i}`} style={styles.cell} />
            ))}
          </View>
        )}
        ListEmptyComponent={
          idle ? null : loading ? (
            <ActivityIndicator color={Tw.color.primary} style={styles.loading} />
          ) : error ? (
            <ErrorState error={error} onRetry={() => (trending ? trend.refetch() : search.refetch())} />
          ) : (
            <Txt size="sm" color={Tw.color.mutedForeground} style={styles.empty}>
              {trending ? 'Aucune tendance pour cette période.' : kind === 'anime' ? 'Aucun anime trouvé' : 'Aucun manga trouvé'}
            </Txt>
          )
        }
        ListFooterComponent={search.isFetchingNextPage ? <ActivityIndicator color={Tw.color.primary} /> : null}
      />
  );

  return (
    <Screen wide>
      {twoPane ? (
        <View style={styles.panes}>
          <View style={styles.listPane}>{listView}</View>
          <View style={styles.detailPane}>
            {shownId ? (
              <MediaDetail key={`${kind}-${shownId}`} kind={kind} id={shownId} embedded />
            ) : (
              <EmptyState title={loading ? 'Recherche en cours…' : 'Aucun résultat à afficher'} />
            )}
          </View>
        </View>
      ) : (
        listView
      )}
      <ManageEntry
        kind={kind}
        media={manageMedia}
        entry={manageMedia ? entryOf(manageMedia) : null}
        open={!!manageMedia}
        onClose={() => setManageId(null)}
        genres={genresOf(manageMedia).map((g) => g.name)}
      />
    </Screen>
  );
}

/**
 * Recherche : animes et mangas (filtres, tendances, ajout à ma liste) ou personnages, personnes, musiques et
 * sociétés (recherche par nom). Le type n'est pas choisi sur la page : « Recherche » dans la barre du bas ouvre un
 * tiroir (`SearchTypeSheet`) qui arrive ici avec `?kind=…`.
 */
export default function SearchScreen() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const type: SearchType = isSearchType(params.kind) ? params.kind : 'anime';

  if (type === 'anime' || type === 'manga') return <MediaSearch key={type} kind={type} />;
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <TypeTitle value={type} />
        </View>
        {type === 'member' ? <MemberDirectory /> : <EntityDirectory key={type} kind={type} />}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: ScreenGutter, paddingBottom: 24 },
  header: { gap: 12, paddingVertical: 12, marginBottom: 16, borderBottomWidth: 1, borderColor: Tw.color.border },
  // Écran étroit : les outils passent sous le titre plutôt que de le couper au milieu d'un mot.
  typeTitle: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 12, flexShrink: 0 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trend: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  periods: { flexDirection: 'row', alignSelf: 'flex-start', gap: 4, backgroundColor: alpha(Tw.color.muted, 0.5), borderRadius: Tw.radius.lg, padding: 2 },
  period: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Tw.radius.md },
  // Segmenté de période, comme `components/segmented.tsx` validé sur Communauté : le choix actif sur le fond.
  periodOn: { backgroundColor: Tw.color.background },
  trendOff: { borderColor: Tw.color.border },
  row: { flexDirection: 'row' },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Tw.radius.md, borderWidth: 1, borderColor: Tw.color.border },
  moreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rails: { gap: 20, paddingTop: 8 },
  rail: { gap: 10 },
  panes: { flex: 1, flexDirection: 'row' },
  listPane: { width: LIST_PANE_WIDTH, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: Tw.color.border },
  detailPane: { flex: 1, minWidth: 0 },
  selected: { borderRadius: Tw.radius.xl, borderWidth: 2, borderColor: Selected.borderColor, backgroundColor: Selected.backgroundColor },
  cell: { flex: 1, minWidth: 0 },
  loading: { paddingVertical: 48 },
  empty: { paddingVertical: 32, textAlign: 'center' },
});

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
