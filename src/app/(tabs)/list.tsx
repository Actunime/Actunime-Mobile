import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { WEB_URL } from '@/lib/config';
import { readOf } from '@/lib/resume';
import { offerUndo, UNDO_MS } from '@/lib/undo-store';
import { useLastReads } from '@/lib/use-last-reads';
import { ChevronDown, CircleX, Clock } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { CardActionButton, MediaDetailedCard, MediaGridCard, MediaRowCard } from '@/components/cards/media-cards';
import { FilterBar } from '@/components/list/filter-bar';
import { ListStatusStrip, ListViewSwitcher, type ViewMode } from '@/components/list/list-controls';
import { ManageEntry } from '@/components/list/manage-entry';
import { openMedia } from '@/components/media-row';
import { Screen } from '@/components/screen';
import { ListKindSheet } from '@/components/nav/list-kind-sheet';
import { EmptyState, ErrorState, Loading } from '@/components/states';
import { Txt } from '@/components/tw';
import { Overlay, ScreenGutter, Selected, Tw, alpha } from '@/constants/theme';
import { LIST_PANE_WIDTH, useLayout } from '@/hooks/use-layout';
import { useViewMode } from '@/hooks/use-view-mode';
import { api, type IListEntry, type IMedia, type ListStatus, type MediaKind } from '@/lib/api';
import {
  LIST_SORT_FIELDS,
  LIST_SORT_LABELS,
  countByStatus,
  filterListEntries,
  groupListEntries,
  type IListQuery,
  type IListSort,
  type ListStatusFilter,
} from '@/lib/list-filter';
import { mediaOf } from '@/lib/entry-media';
import { ANIME_STATUSES, MANGA_STATUSES, STATUS_LABELS } from '@/lib/list-form';
import { LIST_KINDS, isListKind } from '@/lib/list-kinds';
import { useMetadataNames, useMyEntries, usePatchEntry } from '@/lib/queries';
import { MediaDetail } from '../media/[kind]/[id]';

const COLUMNS: Record<ViewMode, number> = { grid: 2, dense: 3, list: 1, rows: 1 };
const GAP: Record<ViewMode, number> = { grid: 12, dense: 8, list: 12, rows: 8 };

type Item =
  | { type: 'section'; key: string; label: string; count: number; first: boolean }
  | { type: 'row'; key: string; entries: IListEntry[] };

/** Lignes de la liste : un titre par section puis les cartes, regroupées par colonne en grille. */
function buildItems(sections: { key: string; label: string; entries: IListEntry[] }[] | null, flat: IListEntry[], columns: number): Item[] {
  const items: Item[] = [];
  const pushRows = (entries: IListEntry[], prefix: string) => {
    for (let i = 0; i < entries.length; i += columns) {
      const chunk = entries.slice(i, i + columns);
      items.push({ type: 'row', key: `${prefix}-${chunk.map((e) => e.id).join('-')}`, entries: chunk });
    }
  };
  if (sections) {
    sections.forEach((section, index) => {
      items.push({ type: 'section', key: `s-${section.key}`, label: section.label, count: section.entries.length, first: index === 0 });
      pushRows(section.entries, section.key);
    });
  } else pushRows(flat, 'flat');
  return items;
}

/**
 * Le type en titre-bouton « Animes ⌄ » : il ouvre le même tiroir « Quelle liste ? » que « Ma liste » dans la barre
 * du bas, plutôt que de répéter les types en bascule (choix du PO, 2026-12-14).
 */
function ListKindTitle({ value }: Readonly<{ value: MediaKind }>) {
  const [open, setOpen] = useState(false);
  const label = LIST_KINDS.find((entry) => entry.value === value)?.label;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ma liste : ${label}, changer de liste`} onPress={() => setOpen(true)} style={styles.typeTitle}>
        <Txt size="2xl" weight="bold">
          {label}
        </Txt>
        <ChevronDown size={22} color={Tw.color.mutedForeground} />
      </Pressable>
      <ListKindSheet open={open} current={value} onClose={() => setOpen(false)} />
    </>
  );
}

/**
 * Ma liste, transposée de `Actunime-Web/src/routes/_authenticated/suivi/animes.tsx` et `mangas.tsx` (téléphone) :
 * en-tête et disposition, bande de statuts, barre de filtres, sections par statut, cartes avec bande de gestion,
 * tiroir de modification rapide. Le type (anime / manga) vient de l'adresse `?kind=…` : le tiroir ouvert par
 * « Ma liste » dans la barre du bas et le titre-bouton y mènent.
 */
export default function MyListScreen() {
  const params = useLocalSearchParams<{ kind?: string }>();
  // « anime » par défaut quand l'adresse ne dit rien.
  const kind: MediaKind = isListKind(params.kind) ? params.kind : 'anime';
  const mediaType = kind === 'anime' ? 'Anime' : 'Manga';
  const [status, setStatus] = useState<ListStatusFilter>('ALL');
  const [query, setQuery] = useState<IListQuery>({});
  const [sort, setSort] = useState<IListSort>({});
  const [viewMode, setViewMode] = useViewMode();
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [removing, setRemoving] = useState<ReadonlySet<string>>(new Set());
  const [moreOpen, setMoreOpen] = useState(false);
  const [statusPicker, setStatusPicker] = useState(false);
  const reads = useLastReads();
  const client = useQueryClient();
  const selecting = selected.size > 0;
  const insets = useSafeAreaInsets();
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  // Deux volets (tablette en paysage, M-9) : l'œuvre affichée à droite ; en grille (tablette en portrait), deux fois plus de colonnes.
  const { tablet, twoPane, gutter } = useLayout();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const columns = COLUMNS[viewMode] * (tablet && !twoPane ? 2 : 1);

  const list = useMyEntries(mediaType);
  const patch = usePatchEntry();
  const all = useMemo(() => (list.data ?? []).filter((entry) => !removing.has(entry.id)), [list.data, removing]);

  const genreIds = useMemo(() => all.flatMap((e) => e.media?.genres ?? []), [all]);
  const genres = useMetadataNames(genreIds);
  const genresOf = (media?: IMedia | null) =>
    (media?.genres ?? []).map((id) => genres.data?.find((g) => String(g.id) === String(id))).filter((g): g is NonNullable<typeof g> => !!g);

  const counts = useMemo(() => countByStatus(all), [all]);
  const filtered = useMemo(() => filterListEntries(all, status, query, sort), [all, status, query, sort]);
  const sections = useMemo(() => groupListEntries(filtered, kind, status, query, sort, STATUS_LABELS), [filtered, kind, status, query, sort]);
  const items = useMemo(() => buildItems(sections, filtered, columns), [sections, filtered, columns]);
  // Le volet de droite n'est jamais vide : la première œuvre de la liste filtrée s'y affiche d'office.
  const firstMediaId = filtered.find((e) => e.mediaId)?.mediaId ?? null;
  const shownId = selectedId && filtered.some((e) => e.mediaId === selectedId) ? selectedId : firstMediaId;
  useEffect(() => {
    if (!twoPane) setSelectedId(null);
  }, [twoPane]);
  const hasQuery = Object.keys(query).length > 0;

  // Le type change par le tiroir : on repart de zéro, comme l'ancienne bascule « Animes | Mangas ».
  const seenKind = useRef(kind);
  useEffect(() => {
    if (seenKind.current === kind) return;
    seenKind.current = kind;
    setStatus('ALL');
    setQuery({});
    setSort({});
  }, [kind]);

  const sheetEntry = sheetId ? all.find((e) => e.id === sheetId) ?? null : null;

  const chosen = () => all.filter((entry) => selected.has(entry.id) && entry.media && entry.mediaId);
  const changeStatus = (next: ListStatus) => {
    const targets = chosen();
    const before = targets.map((entry) => ({ entry, status: entry.status }));
    targets.forEach((entry) => patch.mutate({ entry, patch: { status: next }, undoing: true }));
    setSelected(new Set());
    setStatusPicker(false);
    offerUndo(`${targets.length} œuvre${targets.length > 1 ? 's' : ''} : ${STATUS_LABELS[next]}`, () =>
      before.forEach(({ entry, status: previous }) => patch.mutate({ entry: { ...entry, status: next }, patch: { status: previous }, undoing: true })),
    );
  };
  const removeSelected = () => {
    const ids = chosen().map((entry) => entry.id);
    setSelected(new Set());
    setRemoving((prev) => new Set([...prev, ...ids]));
    let cancelled = false;
    offerUndo(`${ids.length} œuvre${ids.length > 1 ? 's' : ''} retirée${ids.length > 1 ? 's' : ''}`, () => {
      cancelled = true;
      setRemoving((prev) => new Set([...prev].filter((id) => !ids.includes(id))));
    });
    setTimeout(() => {
      if (cancelled) return;
      void Promise.allSettled(ids.map((id) => api.deleteListEntry(id))).then(() => client.invalidateQueries({ queryKey: ['my-list'] }));
    }, UNDO_MS);
  };

  const renderCard = (entry: IListEntry) => {
    const media = mediaOf(entry);
    const pending = !entry.mediaId && !!entry.proposalId;
    const rejected = entry.listEntryStatus === 'REJECTED';
    const manageable = !!entry.media && !!entry.mediaId;
    const id = entry.id;
    const mediaId = entry.mediaId;
    const open = mediaId ? () => (twoPane ? setSelectedId(mediaId) : openMedia(kind, mediaId)) : undefined;
    // En deux volets, toucher une carte affiche sa fiche à droite ; « Gérer dans ma liste » reste sur la fiche.
    const editAction = twoPane && open ? open : () => setSheetId(id);
    const edit = selecting ? () => toggle(id) : editAction;
    const longPress = () => toggle(id);
    const footer = pending ? (
      <View style={[styles.notice, styles.noticePending]}>
        <Clock size={14} color={Tw.color.primary} />
        <Txt size="xs" weight="medium" color={Tw.color.primary}>
          En attente de référencement
        </Txt>
      </View>
    ) : rejected ? (
      <View style={[styles.notice, styles.noticeRejected]}>
        <CircleX size={14} color={Tw.color.destructive} />
        <Txt size="xs" weight="medium" color={Tw.color.destructive}>
          Proposition rejetée
        </Txt>
      </View>
    ) : undefined;

    if (viewMode === 'grid' || viewMode === 'dense') {
      return <MediaGridCard kind={kind} media={media} entry={entry} onPress={selecting ? longPress : manageable ? edit : open} onLongPress={longPress} dense={viewMode === 'dense'} />;
    }
    if (viewMode === 'rows') {
      return (
        <MediaRowCard
          kind={kind}
          media={media}
          entry={entry}
          onPress={selecting ? longPress : open}
          onLongPress={longPress}
          action={manageable ? <CardActionButton icon="edit" label="Gérer dans ma liste" onPress={edit} /> : undefined}
        />
      );
    }
    return (
      <MediaDetailedCard
        kind={kind}
        media={media}
        entry={entry}
        manage={manageable && !selecting}
        onPress={selecting ? longPress : manageable ? undefined : open}
        onLongPress={longPress}
        onListChange={manageable ? (p) => patch.mutate({ entry, patch: p }) : undefined}
        onListEdit={manageable ? edit : undefined}
        hideStatus={status !== 'ALL'}
        footer={
          footer ??
          (kind === 'manga' && readOf(entry, reads) && !selecting ? (
            <Button label={`Continuer · Ch. ${readOf(entry, reads)!.number}`} onPress={() => router.navigate({ pathname: '/reading', params: { url: readOf(entry, reads)!.url, t: String(Date.now()) } })} />
          ) : undefined)
        }
      />
    );
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <ListKindTitle value={kind} />
        <Pressable accessibilityRole="button" accessibilityLabel="Disposition" accessibilityState={{ expanded: moreOpen }} onPress={() => setMoreOpen((open) => !open)} style={styles.more}>
          <Txt size="base" weight="bold">
            ⋯
          </Txt>
        </Pressable>
      </View>
      {moreOpen ? (
        <View style={styles.moreRow}>
          <Txt size="sm" color={Tw.color.mutedForeground}>
            Disposition
          </Txt>
          <ListViewSwitcher value={viewMode} onChange={setViewMode} />
        </View>
      ) : null}
      <ListStatusStrip statuses={kind === 'anime' ? ANIME_STATUSES : MANGA_STATUSES} counts={counts} value={status} onChange={setStatus} bleed={twoPane ? 16 : gutter} />
      <FilterBar
        key={kind}
        kind={kind}
        query={query}
        onQueryChange={setQuery}
        sort={sort}
        onSortChange={setSort}
        sortFields={LIST_SORT_FIELDS[kind]}
        sortLabels={LIST_SORT_LABELS}
      />
    </View>
  );

  const listView = list.isPending ? (
        <>
          {header}
          <Loading />
        </>
      ) : list.isError ? (
        <>
          {header}
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        </>
      ) : (
        <FlatList
          key={`cols-${columns}`}
          data={items}
          keyExtractor={(item) => item.key}
          ListHeaderComponent={header}
          contentContainerStyle={[styles.content, { paddingHorizontal: twoPane ? 16 : gutter }]}
          initialNumToRender={8}
          windowSize={7}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => list.refetch()} tintColor={Tw.color.primary} colors={[Tw.color.primary]} progressBackgroundColor={Tw.color.card} />}
          renderItem={({ item }) =>
            item.type === 'section' ? (
              <View style={[styles.sectionTitle, !item.first && styles.sectionSpacing]}>
                <Txt size="sm" weight="semibold" upper tracking={0.7} color={Tw.color.mutedForeground}>
                  {item.label}
                </Txt>
                <Txt size="xs" color={Tw.color.mutedForeground} style={styles.sectionCount}>
                  ({item.count})
                </Txt>
              </View>
            ) : (
              <View style={[styles.row, { gap: GAP[viewMode], marginBottom: GAP[viewMode] }]}>
                {item.entries.map((entry) => (
                  <View key={entry.id} style={[styles.cell, twoPane && entry.mediaId === shownId && styles.selected, selected.has(entry.id) && styles.picked]}>
                    {renderCard(entry)}
                  </View>
                ))}
                {Array.from({ length: columns - item.entries.length }, (_, i) => (
                  <View key={`pad-${i}`} style={styles.cell} />
                ))}
              </View>
            )
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Txt size="base" color={Tw.color.mutedForeground} style={styles.empty}>
                {hasQuery || status !== 'ALL' ? 'Aucune œuvre pour ces filtres.' : 'Ta liste est vide.'}
              </Txt>
              {hasQuery || status !== 'ALL' ? (
                <Button label="Effacer les filtres" variant="outline" onPress={() => { setStatus('ALL'); setQuery({}); setSort({}); }} />
              ) : (
                <>
                  <Button label="Importer ta liste" onPress={() => void Linking.openURL(`${WEB_URL}/settings/list`)} />
                  <Button label="Rechercher une œuvre" variant="outline" onPress={() => router.navigate('/search')} />
                </>
              )}
            </View>
          }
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
              <EmptyState title="Aucune œuvre à afficher" hint="Ajoute une œuvre depuis la Recherche." />
            )}
          </View>
        </View>
      ) : (
        listView
      )}

      {selecting ? (
        <View style={[styles.selectBar, { bottom: insets.bottom + 68 + 12 }]}>
          {statusPicker ? (
            <View style={styles.selectRow}>
              {(kind === 'anime' ? ANIME_STATUSES : MANGA_STATUSES).map((value) => (
                <Pressable key={value} accessibilityRole="button" onPress={() => changeStatus(value)} style={styles.selectChip}>
                  <Txt size="sm" weight="medium">
                    {STATUS_LABELS[value]}
                  </Txt>
                </Pressable>
              ))}
            </View>
          ) : null}
          <View style={styles.selectRow}>
            <Txt size="sm" weight="semibold" style={styles.flex}>
              {selected.size} sélectionnée{selected.size > 1 ? 's' : ''}
            </Txt>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: statusPicker }} onPress={() => setStatusPicker((open) => !open)} style={styles.selectChip}>
              <Txt size="sm" weight="medium">
                Changer le statut
              </Txt>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={removeSelected} style={styles.selectChip}>
              <Txt size="sm" weight="medium" color={Tw.color.destructive}>
                Retirer
              </Txt>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Annuler la sélection" onPress={() => { setSelected(new Set()); setStatusPicker(false); }} hitSlop={8} style={styles.selectClose}>
              <Txt size="base" weight="bold">
                ✕
              </Txt>
            </Pressable>
          </View>
        </View>
      ) : null}

      <ManageEntry
        kind={kind}
        media={sheetEntry?.media ?? null}
        entry={sheetEntry}
        open={!!sheetEntry}
        onClose={() => setSheetId(null)}
        genres={genresOf(sheetEntry?.media).map((g) => g.name)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: ScreenGutter, paddingBottom: 24 },
  panes: { flex: 1, flexDirection: 'row' },
  listPane: { width: LIST_PANE_WIDTH, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: Tw.color.border },
  detailPane: { flex: 1, minWidth: 0 },
  // L'œuvre affichée à droite se repère dans la liste (comme la maquette B).
  selected: { borderRadius: Tw.radius.xl, borderWidth: 2, borderColor: Selected.borderColor, backgroundColor: Selected.backgroundColor },
  header: { gap: 12, paddingTop: 8, paddingBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  // Titre-bouton du type, comme `TypeTitle` de la Recherche.
  typeTitle: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  sectionTitle: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 12 },
  sectionSpacing: { marginTop: 20 },
  sectionCount: { marginLeft: 8, opacity: 0.7 },
  row: { flexDirection: 'row' },
  cell: { flex: 1, minWidth: 0 },
  empty: { paddingTop: 48, textAlign: 'center' },
  emptyBox: { gap: 12, paddingBottom: 48 },
  flex: { flex: 1 },
  picked: { borderRadius: Tw.radius.xl, borderWidth: 2, borderColor: Selected.borderColor, backgroundColor: Selected.backgroundColor },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Tw.radius.md, borderWidth: 1, borderColor: Tw.color.border },
  moreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectBar: { ...Overlay, position: 'absolute', left: 12, right: 12, gap: 8, padding: 10, borderRadius: Tw.radius.xl },
  selectRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  selectChip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: Tw.color.border },
  selectClose: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: Tw.radius.sm, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4 },
  noticePending: { borderColor: alpha(Tw.color.primary, 0.4), backgroundColor: alpha(Tw.color.primary, 0.1) },
  noticeRejected: { borderColor: alpha(Tw.color.destructive, 0.4), backgroundColor: alpha(Tw.color.destructive, 0.1) },
});

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
