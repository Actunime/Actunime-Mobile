import { Image } from 'expo-image';
import { Crown, FileText, Film, Heart, Scale, Send, UserPlus, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CardCarousel, SectionCard, SectionGrid } from '@/components/media/detail-parts';
import { openMedia } from '@/components/media-row';
import { ChartWithTop, Donut, DuelRadar, RingGauge, TopList, type IDonutEntry, type ITopItem } from '@/components/member/insight-charts';
import { Description, HeroStat, TileRows } from '@/components/member/list-insights';
import { openMember } from '@/components/member/open-member';
import { Segmented } from '@/components/segmented';
import { EmptyState, ErrorState, Loading } from '@/components/states';
import { Pressable } from '@/components/tap';
import { usePalette } from '@/components/theme-context';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import type { MediaKind } from '@/lib/api';
import { useAuth } from '@/lib/auth-store';
import { formatDuration, formatPercent } from '@/lib/insights';
import { useFriendsBoard, useMemberCompare, useMemberStats } from '@/lib/queries';
import { SOON_OPACITY, showSoon } from '@/lib/soon';
import type { IMemberCompareSide, IMemberFriendsBoardRow, IMemberInsightSummary } from '@actunime/types';
import { KIND_COLOR, STATE_COLOR } from '@/lib/state-tone';

const nf = new Intl.NumberFormat('fr-FR');

/** Types de favoris et leur couleur, dans l'ordre du site (`FAVORITE_TYPES`). */
const FAVORITE_TYPES = [
  { key: 'Anime', label: 'Animes', color: KIND_COLOR.anime },
  { key: 'Manga', label: 'Mangas', color: KIND_COLOR.manga },
  { key: 'Character', label: 'Personnages', color: '#b79af0' },
  { key: 'Person', label: 'Personnes', color: '#5db4e0' },
  { key: 'Company', label: 'Sociétés', color: '#c9b878' },
  { key: 'Track', label: 'Musiques', color: '#ec4899' },
] as const;

const nameOf = (s: Pick<IMemberCompareSide, 'displayName' | 'username'>) => s.displayName || s.username;

/** Le plus grand l'emporte ; une valeur inconnue ne gagne pas. */
const isWinner = (a?: number, b?: number): boolean => a !== undefined && (b === undefined || a > b);

function toTop(entries: IDonutEntry[], total: number): ITopItem[] {
  return [...entries]
    .sort((a, b) => b.value - a.value)
    .map((e) => ({ key: e.label, label: e.label, value: String(e.value), hint: `${Math.round((e.value / Math.max(total, 1)) * 100)} %`, color: e.color }));
}

function Avatar({ name, url, size = 40 }: Readonly<{ name: string; url?: string | null; size?: number }>) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      {url ? (
        <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} />
      ) : (
        <Txt size="sm" weight="bold">
          {name.slice(0, 1).toUpperCase()}
        </Txt>
      )}
    </View>
  );
}

interface IMetric {
  label: string;
  value: (s: IMemberInsightSummary) => number | undefined;
  show: (s: IMemberInsightSummary) => string;
}

/** Mesures comparées, comme le site : le temps passé seulement pour les animes (un manga n'a pas de durée). */
function metricsFor(kind: MediaKind): IMetric[] {
  return [
    ...(kind === 'anime'
      ? [{ label: 'Temps passé', value: (s: IMemberInsightSummary) => s.minutes, show: (s: IMemberInsightSummary) => (s.minutes ? formatDuration(s.minutes) : '—') }]
      : []),
    { label: kind === 'anime' ? 'Épisodes vus' : 'Chapitres lus', value: (s) => s.units, show: (s) => nf.format(s.units) },
    { label: 'Note moyenne', value: (s) => s.averageScore, show: (s) => (s.averageScore ? `${s.averageScore.toFixed(1).replace('.', ',')} / 10` : '—') },
    { label: 'Taux de complétion', value: (s) => s.completionRate, show: (s) => (s.completionRate === undefined ? '—' : formatPercent(s.completionRate)) },
    { label: 'Dans la liste', value: (s) => s.entryCount, show: (s) => nf.format(s.entryCount) },
  ];
}

const KIND_OPTIONS = [
  { value: 'anime' as const, label: 'Animes' },
  { value: 'manga' as const, label: 'Mangas' },
];

/** Tuile « duel » : une mesure, les deux valeurs face à face, la couronne au gagnant. */
function DuelTile({ label, a, b, targetName, compact = false }: Readonly<{ label: string; a: { shown: string; wins: boolean }; b: { shown: string; wins: boolean }; targetName: string; compact?: boolean }>) {
  const palette = usePalette();
  const side = (who: string, v: { shown: string; wins: boolean }) => (
    <View style={styles.duelSide}>
      <View style={styles.duelValue}>
        {v.wins ? <Crown size={14} color={palette.primary} accessibilityLabel="Meilleur" /> : null}
        <Txt size={compact ? 'base' : 'xl'} weight={compact ? 'semibold' : 'bold'} color={v.wins ? palette.primary : undefined} numberOfLines={1}>
          {v.shown}
        </Txt>
      </View>
      <Txt size="11" color={Tw.color.mutedForeground} numberOfLines={1}>
        {who}
      </Txt>
    </View>
  );
  return (
    <View style={styles.duelTile}>
      <Txt size="xs" weight="medium" color={Tw.color.mutedForeground} style={styles.kicker}>
        {label}
      </Txt>
      <View style={styles.duelRow}>
        {side('Toi', a)}
        <Txt size="11" color={Tw.color.mutedForeground}>
          vs
        </Txt>
        {side(targetName, b)}
      </View>
    </View>
  );
}

/**
 * « Toi et ce membre » (`CompareWithMe` du site) : affinité, chiffres côte à côte, goûts et œuvres en commun. Sur son
 * propre profil, c'est « Toi et tes amis » à la place.
 */
function CompareWithMe({ username, inBoard = false }: Readonly<{ username: string; inBoard?: boolean }>) {
  const palette = usePalette();
  const { tablet } = useLayout();
  const [kind, setKind] = useState<MediaKind>('anime');
  const compare = useMemberCompare(username);

  if (compare.isPending) {
    return (
      <SectionCard icon={Users} title="Toi et ce membre">
        <Loading />
      </SectionCard>
    );
  }
  const data = compare.data;
  if (data?.reason === 'self' && !inBoard) return <FriendsBoard />;
  if (!data?.available || !data.viewer || !data.target || !data.affinity) return null;

  const { viewer, target, affinity, common } = data;
  const targetName = nameOf(target);
  const mine = viewer[kind];
  const theirs = target[kind];

  // Genres les plus présents des deux listes, en part de chaque liste : comparable malgré des tailles différentes.
  const genreLabels = new Map([...(mine.topGenres ?? []), ...(theirs.topGenres ?? [])].map((g) => [g.key, g.label ?? g.key]));
  const share = (s: IMemberInsightSummary, key: string): number => {
    const g = s.topGenres?.find((x) => x.key === key);
    return g ? Math.round((g.count / Math.max(s.entryCount, 1)) * 1000) / 10 : 0;
  };
  const tastes = [...genreLabels.entries()].slice(0, 8).map(([key, label]) => ({ label, a: share(mine, key), b: share(theirs, key) }));
  const commonGenres = [...genreLabels.entries()]
    .filter(([key]) => mine.topGenres?.some((g) => g.key === key) && theirs.topGenres?.some((g) => g.key === key))
    .map(([, label]) => label);

  const tiles = [
    ...metricsFor(kind).map((m) => (
      <DuelTile
        key={m.label}
        label={m.label}
        a={{ shown: m.show(mine), wins: isWinner(m.value(mine), m.value(theirs)) }}
        b={{ shown: m.show(theirs), wins: isWinner(m.value(theirs), m.value(mine)) }}
        targetName={targetName}
      />
    )),
    <DuelTile key="genre" label="Genre n°1" a={{ shown: mine.topGenre ?? '—', wins: false }} b={{ shown: theirs.topGenre ?? '—', wins: false }} targetName={targetName} compact />,
  ];

  return (
    <SectionCard icon={Users} title={`Toi et ${targetName}`}>
      <Description>Tes listes comparées</Description>
      <View style={styles.stack}>
        <View style={styles.affinity}>
          <View style={styles.pair}>
            <Avatar name={nameOf(viewer)} url={viewer.avatarUrl} size={36} />
            <Txt size="xs" color={Tw.color.mutedForeground}>
              et
            </Txt>
            <Avatar name={targetName} url={target.avatarUrl} size={36} />
          </View>
          <RingGauge value={affinity.score} label="de goûts en commun" />
          <Txt size="sm" color={Tw.color.mutedForeground} style={styles.centered}>
            {affinity.commonCount > 0 ? `${affinity.commonCount} œuvre${affinity.commonCount > 1 ? 's' : ''} en commun` : 'Aucune œuvre en commun'}
          </Txt>
          {affinity.commonCount === 0 ? (
            <>
              <Pressable accessibilityRole="link" onPress={() => openMember(target.username)}>
                <Txt size="sm" weight="medium" color={palette.primary}>
                  {kind === 'anime' ? 'Voir ses animes' : 'Voir ses mangas'}
                </Txt>
              </Pressable>
              {inBoard ? (
                // Recommander une de ses œuvres à un ami : pas encore dans l'app.
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Recommander une de tes œuvres (bientôt disponible)"
                  onPress={() => showSoon('Recommander une de tes œuvres à un ami')}
                  style={[styles.pill, { borderColor: alpha(palette.primary, 0.4), backgroundColor: alpha(palette.primary, 0.1), opacity: SOON_OPACITY }]}
                >
                  <Send size={14} color={palette.primary} />
                  <Txt size="xs" weight="semibold" color={palette.primary}>
                    Recommander une de tes œuvres
                  </Txt>
                </Pressable>
              ) : null}
            </>
          ) : null}
        </View>
        <Segmented<MediaKind> label="Type d’œuvre comparé" options={KIND_OPTIONS} value={kind} onChange={setKind} />
        {/* Une tuile par ligne sur téléphone, comme le site (`grid-cols-1`) : les deux valeurs tiennent sans être coupées (M5). */}
        <TileRows perRow={tablet ? 3 : 1}>{tiles}</TileRows>
        {tastes.length >= 3 ? (
          <View style={styles.stack}>
            <DuelRadar data={tastes} aName="Toi" bName={targetName} />
            <Txt size="sm" weight="medium">
              Tes goûts en commun
            </Txt>
            {commonGenres.length > 0 ? (
              <View style={styles.chips}>
                {commonGenres.map((g) => (
                  <View key={g} style={[styles.chip, { backgroundColor: alpha(palette.primary, 0.1) }]}>
                    <Txt size="sm" weight="medium">
                      {g}
                    </Txt>
                  </View>
                ))}
              </View>
            ) : (
              <Txt size="sm" color={Tw.color.mutedForeground}>
                Aucun genre en commun dans tes cinq préférés.
              </Txt>
            )}
            <Txt size="xs" color={Tw.color.mutedForeground}>
              Chaque forme montre la part de chaque liste occupée par ces genres, pour comparer des listes de tailles différentes.
            </Txt>
          </View>
        ) : null}
        {common.length > 0 ? (
          <View style={styles.stack}>
            <View style={styles.pair}>
              <Film size={16} color={palette.primary} />
              <Txt size="sm" weight="medium">
                Œuvres en commun
              </Txt>
            </View>
            <CardCarousel
              items={common.map((w) => {
                const workKind: MediaKind = w.mediaType === 'Manga' ? 'manga' : 'anime';
                return {
                  id: `${w.mediaType}:${w.mediaId}`,
                  title: w.title ?? 'Sans titre',
                  subtitle: `Toi ${w.viewerScore ?? '—'} · ${targetName} ${w.targetScore ?? '—'}`,
                  imageUrl: w.posterUrl,
                  onPress: () => openMedia(workKind, w.mediaId),
                };
              })}
            />
          </View>
        ) : null}
      </View>
    </SectionCard>
  );
}

type SortKey = 'time' | 'units' | 'score' | 'affinity';

/** « Toi et tes amis » (`FriendsBoard` du site) : toi et tes amis côte à côte, triés selon le critère choisi. */
function FriendsBoard() {
  const palette = usePalette();
  const [kind, setKind] = useState<MediaKind>('anime');
  const [sort, setSort] = useState<SortKey>('units');
  const [compared, setCompared] = useState<string | null>(null);
  const board = useFriendsBoard();

  if (board.isPending) {
    return (
      <SectionCard icon={Users} title="Toi et tes amis">
        <Loading />
      </SectionCard>
    );
  }
  const rows = board.data?.rows ?? [];
  if (rows.length < 2) {
    return (
      <SectionCard icon={UserPlus} title="Toi et tes amis">
        <Txt size="sm" color={Tw.color.mutedForeground}>
          Ajoute des amis pour comparer tes listes avec les leurs : temps passé, notes, goûts en commun…
        </Txt>
      </SectionCard>
    );
  }

  const sorts: Array<{ key: SortKey; label: string }> = [
    ...(kind === 'anime' ? [{ key: 'time' as const, label: 'Temps passé' }] : []),
    { key: 'units', label: kind === 'anime' ? 'Épisodes vus' : 'Chapitres lus' },
    { key: 'score', label: 'Note moyenne' },
    { key: 'affinity', label: 'Goûts en commun' },
  ];
  const activeSort = sorts.some((s) => s.key === sort) ? sort : 'units';
  const metric = (r: IMemberFriendsBoardRow): number => {
    const s = r[kind];
    if (activeSort === 'time') return s.minutes ?? 0;
    if (activeSort === 'score') return s.averageScore ?? 0;
    if (activeSort === 'affinity') return r.isMe ? -1 : (r.affinity ?? 0);
    return s.units;
  };
  const shown = (r: IMemberFriendsBoardRow): string => {
    const s = r[kind];
    if (activeSort === 'time') return s.minutes ? formatDuration(s.minutes) : '—';
    if (activeSort === 'score') return s.averageScore ? `${s.averageScore.toFixed(1).replace('.', ',')} / 10` : '—';
    if (activeSort === 'affinity') return r.isMe ? '—' : `${r.affinity ?? 0} %`;
    return nf.format(s.units);
  };
  const visible = rows.filter((r) => !r.hidden).sort((a, b) => metric(b) - metric(a));
  const hidden = rows.filter((r) => r.hidden);

  return (
    <SectionCard icon={Users} title="Toi et tes amis">
      <Description>Triés selon le critère de ton choix</Description>
      <View style={styles.stack}>
        <Segmented<MediaKind> label="Type d’œuvre comparé" options={KIND_OPTIONS} value={kind} onChange={setKind} />
        <View style={styles.chips}>
          {sorts.map((s) => {
            const active = activeSort === s.key;
            return (
              <Pressable
                key={s.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                hitSlop={{ top: 8, bottom: 8 }}
                onPress={() => setSort(s.key)}
                style={[styles.sort, active && { borderColor: palette.primary, backgroundColor: alpha(palette.primary, 0.1) }]}
              >
                <Txt size="xs" weight="medium" color={active ? palette.primary : Tw.color.mutedForeground}>
                  {s.label}
                </Txt>
              </Pressable>
            );
          })}
        </View>
        {visible.map((r) => {
          const s = r[kind];
          const open = compared === r.username;
          return (
            <View
              key={r.memberId}
              style={[
                styles.friend,
                r.isMe && { borderColor: alpha(palette.primary, 0.4), backgroundColor: alpha(palette.primary, 0.05) },
                open && { borderColor: alpha(palette.primary, 0.6) },
              ]}
            >
              <Pressable accessibilityRole="link" onPress={() => openMember(r.username)} style={styles.friendLink}>
                <Avatar name={nameOf(r)} url={r.avatarUrl} />
                <View style={styles.flex}>
                  <Txt size="sm" weight="semibold" numberOfLines={1}>
                    {r.isMe ? 'Toi' : nameOf(r)}
                  </Txt>
                  <Txt size="xs" color={Tw.color.mutedForeground} numberOfLines={2}>
                    {`${nf.format(s.units)} ${kind === 'anime' ? 'ép.' : 'ch.'}${s.averageScore ? ` · ${s.averageScore.toFixed(1).replace('.', ',')}/10` : ''}${
                      s.completionRate !== undefined ? ` · ${formatPercent(s.completionRate)} terminés` : ''
                    }`}
                  </Txt>
                </View>
                <View style={styles.friendValue}>
                  <Txt size="lg" weight="bold" color={palette.primary}>
                    {shown(r)}
                  </Txt>
                  {!r.isMe && activeSort !== 'affinity' && r.affinity !== undefined ? (
                    <Txt size="11" color={Tw.color.mutedForeground}>
                      {`${r.affinity} % de goûts en commun`}
                    </Txt>
                  ) : null}
                </View>
              </Pressable>
              {!r.isMe ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Comparer avec ${nameOf(r)}`}
                  accessibilityState={{ selected: open }}
                  onPress={() => setCompared((cur) => (cur === r.username ? null : r.username))}
                  style={[
                    styles.pill,
                    open ? { borderColor: palette.primary, backgroundColor: palette.primary } : { borderColor: alpha(palette.primary, 0.4), backgroundColor: alpha(palette.primary, 0.1) },
                  ]}
                >
                  <Scale size={14} color={open ? palette.primaryForeground : palette.primary} />
                  <Txt size="xs" weight="semibold" color={open ? palette.primaryForeground : palette.primary}>
                    {open ? 'Fermer' : 'Comparer'}
                  </Txt>
                </Pressable>
              ) : null}
            </View>
          );
        })}
        {compared ? <CompareWithMe username={compared} inBoard /> : null}
        {hidden.length > 0 ? (
          <Txt size="xs" color={Tw.color.mutedForeground}>
            {`${hidden.map(nameOf).join(', ')} : liste non visible, pas de comparaison.`}
          </Txt>
        ) : null}
      </View>
    </SectionCard>
  );
}

/** Onglet Communauté de la page Statistiques (`CommunityTab` du site) : favoris, propositions, activité, comparaison. */
export function CommunityInsights({ username }: Readonly<{ username: string }>) {
  const { auth } = useAuth();
  const { tablet } = useLayout();
  const stats = useMemberStats(username);

  if (stats.isPending) return <Loading />;
  if (stats.isError) return <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />;
  if (!stats.data) return <EmptyState title="Statistiques non disponibles." />;

  const data = stats.data;
  const byType = data.favoritesByType as Record<string, number | undefined>;
  const favorites = FAVORITE_TYPES.map((t) => ({ label: t.label, value: byType[t.key] ?? 0, color: t.color })).filter((e) => e.value > 0);
  const p = data.proposalsByStatus;
  const decided = p.approved + p.rejected;
  const proposals = [
    { label: 'En attente', value: p.pending, color: STATE_COLOR.waiting },
    { label: 'Approuvées', value: p.approved, color: STATE_COLOR.done },
    { label: 'Refusées', value: p.rejected, color: STATE_COLOR.stopped },
    { label: 'Corrections demandées', value: p.correctionRequested, color: STATE_COLOR.idle },
  ].filter((e) => e.value > 0);

  return (
    <View style={styles.stack}>
      <TileRows perRow={tablet ? 4 : 2}>
        {[
          <HeroStat key="fav" label="Favoris" value={String(data.favoriteCount)} />,
          <HeroStat key="prop" label="Propositions" value={String(data.proposalCount)} />,
          <HeroStat
            key="taux"
            label="Taux d'acceptation"
            value={decided > 0 ? `${Math.round((p.approved / decided) * 100)} %` : '—'}
            hint={decided > 0 ? `${p.approved} acceptée${p.approved > 1 ? 's' : ''} sur ${decided} traitées` : 'Aucune proposition traitée'}
          />,
          <HeroStat key="act" label="Activités" value={String(data.activityCount)} />,
        ]}
      </TileRows>
      {auth ? <CompareWithMe username={username} /> : null}
      {favorites.length > 0 || proposals.length > 0 ? (
        <SectionGrid columns={tablet ? 2 : 1}>
          {[
            favorites.length > 0 ? (
              <SectionCard key="fav" icon={Heart} title="Répartition des favoris">
                <ChartWithTop chart={<Donut entries={favorites} centerValue={String(data.favoriteCount)} centerLabel="favoris" />} top={<TopList items={toTop(favorites, data.favoriteCount)} />} />
              </SectionCard>
            ) : null,
            proposals.length > 0 ? (
              <SectionCard key="prop" icon={FileText} title="Propositions par statut">
                <ChartWithTop chart={<Donut entries={proposals} centerValue={String(data.proposalCount)} centerLabel="propositions" />} top={<TopList items={toTop(proposals, data.proposalCount)} />} />
              </SectionCard>
            ) : null,
          ].filter(Boolean)}
        </SectionGrid>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stack: { gap: 16 },
  kicker: { textTransform: 'uppercase', letterSpacing: 0.6 },
  centered: { textAlign: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: alpha('#ffffff', 0.08), backgroundColor: Tw.color.muted },
  affinity: { alignItems: 'center', gap: 12 },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, alignSelf: 'center' },
  duelTile: { padding: 12, borderRadius: Tw.radius.xl, borderWidth: 1, borderColor: alpha('#ffffff', 0.06), backgroundColor: alpha(Tw.color.card, 0.5), gap: 8, flex: 1 },
  duelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  duelSide: { flex: 1, minWidth: 0, alignItems: 'center' },
  duelValue: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: alpha('#ffffff', 0.06) },
  sort: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: alpha('#ffffff', 0.08) },
  friend: { gap: 10, padding: 12, borderRadius: Tw.radius.xl, borderWidth: 1, borderColor: alpha('#ffffff', 0.06), backgroundColor: alpha(Tw.color.card, 0.5) },
  friendLink: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  friendValue: { alignItems: 'flex-end' },
});
