import { Image } from 'expo-image';
import { router, useFocusEffect, type Href } from 'expo-router';
import { BarChart3, BookOpen, Heart, Lock, Tv, UserX, Users, type LucideIcon } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { MediaDetailedCard } from '@/components/cards/media-cards';
import { openEntity } from '@/components/entity/open-entity';
import { ListStatusStrip } from '@/components/list/list-controls';
import { AvatarAura } from '@/components/member/avatar-aura';
import { BioContent } from '@/components/member/bio-content';
import { ProfileSocial } from '@/components/member/profile-social';
import { PaletteProvider, ThemeBackdrop, bumpRemapGeneration, setVisitedPalette, useOwnAppearance, useOwnColorTable, usePalette } from '@/components/theme-context';
import { CardCarousel, InfoRow, PRIMARY_PILL, Pill, SectionCard, SectionGrid, type ICarouselItem } from '@/components/media/detail-parts';
import { openMedia } from '@/components/media-row';
import { Screen } from '@/components/screen';
import { useLayout } from '@/hooks/use-layout';
import { EmptyState, ErrorState, Loading } from '@/components/states';
import { CommunityInsights } from '@/components/member/community-insights';
import { ListInsights, StatsNotice } from '@/components/member/list-insights';
import { MemberActions } from '@/components/member/member-actions';
import { Segmented } from '@/components/segmented';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { ScreenGutter, Selected, Tw, alpha } from '@/constants/theme';
import { RouterBackButton } from '@/components/back-button';
import { mediaId, type FavoriteType, type IFavorite, type IListEntry, type IListStats, type IMedia, type IMemberProfile, type MediaKind } from '@/lib/api';
import { useAuth } from '@/lib/auth-store';
import type { ListStatusFilter } from '@/lib/list-filter';
import { ANIME_STATUSES, MANGA_STATUSES, STATUS_LABELS } from '@/lib/list-form';
import {
  FAVORITE_FILTERS,
  MEMBER_TAB_LABELS,
  favoriteTarget,
  memberSince,
  statusCounts,
  visibleTabs,
  type IFavoriteTarget,
  type MemberTab,
} from '@/lib/member';
import { progressLabel } from '@/lib/media';
import { resolveAura, tierOfBadges } from '@/lib/aura';
import { installColorRemap, remapTable } from '@/lib/color-remap';
import { paletteFromAppearance } from '@/lib/palette';
import { signatureNameColor, signatureRing } from '@/lib/signature';
import { useThemeState } from '@/lib/theme-store';
import { useMemberFavorites, useMemberList, useMemberProfile, useMemberStats } from '@/lib/queries';

const TAB_ICONS: Record<MemberTab, LucideIcon> = { profil: Users, animes: Tv, mangas: BookOpen, favoris: Heart, stats: BarChart3 };

const mediaOf = (entry: IListEntry): IMedia | null => (entry.media ? entry.media : null);

function Avatar({ member, size }: Readonly<{ member: IMemberProfile; size: number }>) {
  const initial = (member.displayName ?? member.username).slice(0, 1).toUpperCase();
  const radius = member.appearance?.avatarShape === 'circle' ? size / 2 : Tw.radius.lg;
  const aura = member.appearance?.aura?.profile === false ? null : resolveAura(member.signature, tierOfBadges(member.badges));
  return (
    <AvatarAura size={size} radius={radius} aura={aura}>
      <View style={[styles.avatar, { width: size, height: size, borderRadius: radius }, signatureRing(member.signature)]}>
        {member.avatarUrl ? (
          <Image source={{ uri: member.avatarUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        ) : (
          <Txt size="xl" weight="bold" color={Tw.color.mutedForeground}>
            {initial}
          </Txt>
        )}
      </View>
    </AvatarAura>
  );
}

function Counter({ value, label }: Readonly<{ value?: number; label: string }>) {
  return (
    <View style={styles.counter}>
      <Txt size="lg" weight="bold">
        {value ?? 0}
      </Txt>
      <Txt size="xs" color={Tw.color.mutedForeground}>
        {label}
      </Txt>
    </View>
  );
}

function Header({ member, back }: Readonly<{ member: IMemberProfile; back: React.ReactNode }>) {
  const insets = useSafeAreaInsets();
  const palette = usePalette();
  const since = memberSince(member.createdAt);
  const badges = (member.badges ?? []).filter((entry) => entry.badge?.label);
  const hasBanner = !!member.bannerUrl;
  // Sur une bannière, texte clair sur voile sombre ; sans bannière, le fond de la page et ses couleurs habituelles.
  const nameColor = signatureNameColor(member.signature) ?? (hasBanner ? '#ffffff' : undefined);
  const subColor = hasBanner ? 'rgba(255,255,255,0.78)' : Tw.color.mutedForeground;
  return (
    <View>
      <View style={[styles.hero, { height: insets.top + (hasBanner ? 280 : 210) }]}>
        {hasBanner ? (
          <Image source={{ uri: member.bannerUrl ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: alpha(palette.primary, 0.14) }]} />
        )}
        {hasBanner ? (
          <Svg pointerEvents="none" style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 1 1">
            <Defs>
              <LinearGradient id="bannerFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#000" stopOpacity={0.35} />
                <Stop offset="0.35" stopColor="#000" stopOpacity={0} />
                <Stop offset="0.6" stopColor="#000" stopOpacity={0.45} />
                <Stop offset="1" stopColor="#000" stopOpacity={0.92} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="1" height="1" fill="url(#bannerFade)" />
          </Svg>
        ) : null}
        <View style={[styles.heroBack, { top: insets.top + 8 }]}>{back}</View>
        <View style={styles.heroIdentity}>
          <Avatar member={member} size={88} />
          <View style={styles.identityText}>
            <Txt size="xl" weight="bold" numberOfLines={2} color={nameColor}>
              {member.displayName ?? member.username}
            </Txt>
            <Txt size="sm" color={subColor}>
              @{member.username}
            </Txt>
            {since ? (
              <Txt size="xs" color={subColor}>
                Membre depuis {since}
              </Txt>
            ) : null}
          </View>
        </View>
      </View>
    <View style={styles.identity}>
      <View style={styles.counters}>
        <Counter value={member.friendsCount} label="amis" />
        <Counter value={member.followersCount} label="abonnés" />
        <Counter value={member.followingCount} label="abonnements" />
      </View>
      {badges.length > 0 ? (
        <View style={styles.badges}>
          {badges.map((entry) => {
            const color = entry.badge?.color ?? Tw.color.primary;
            // Fond sombre sous la teinte : la pastille reste lisible sur une bannière ou une image de thème chargée (L1).
            return <Pill key={entry.id ?? entry.badge?.id} label={entry.badge!.label} color={color} background={alpha('#000000', 0.6)} border={alpha(color, 0.6)} />;
          })}
        </View>
      ) : null}
    </View>
    </View>
  );
}

function Tabs({ tabs, active, onChange }: Readonly<{ tabs: MemberTab[]; active: MemberTab; onChange: (tab: MemberTab) => void }>) {
  return (
    // Les onglets vont à la ligne : jamais de défilement horizontal pour un débordement.
    <View style={styles.tabs} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const Icon = TAB_ICONS[tab];
        const selected = tab === active;
        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(tab)}
            style={[styles.tab, selected && styles.tabSelected]}
          >
            <Icon size={16} color={selected ? Selected.color : Tw.color.mutedForeground} />
            <Txt size="sm" weight={selected ? 'semibold' : 'medium'} color={selected ? Selected.color : Tw.color.mutedForeground}>
              {MEMBER_TAB_LABELS[tab]}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const openTarget = (target: IFavoriteTarget) =>
  target.kind === 'anime' || target.kind === 'manga' ? openMedia(target.kind, target.id) : openEntity(target.kind, target.id);

function FavoriteRow({ target }: Readonly<{ target: IFavoriteTarget }>) {
  return (
    <Pressable accessibilityRole="button" onPress={() => openTarget(target)} style={styles.favRow}>
      <View style={styles.favThumb}>
        {target.imageUrl ? <Image source={{ uri: target.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} /> : <Heart size={20} color={Tw.color.mutedForeground} />}
      </View>
      <View style={styles.flex}>
        <Txt size="sm" weight="semibold" numberOfLines={2}>
          {target.title}
        </Txt>
      </View>
    </Pressable>
  );
}

/** Ce que le membre en a fait : statut, progression et note. */
function EntryFooter({ entry }: Readonly<{ entry: IListEntry }>) {
  const parts = [STATUS_LABELS[entry.status], progressLabel(entry, entry.media), entry.score ? `Note ${entry.score}` : null].filter(Boolean);
  return (
    <Txt size="xs" weight="medium" color={Tw.color.mutedForeground}>
      {parts.join(' · ')}
    </Txt>
  );
}

const statRows = (label: string, stats?: IListStats) =>
  stats
    ? [
        { label: `${label} dans la liste`, value: String(stats.total) },
        { label: 'En cours', value: String(stats.watching) },
        { label: 'Terminés', value: String(stats.completed) },
        { label: 'En pause', value: String(stats.onHold) },
        { label: 'Abandonnés', value: String(stats.dropped) },
        { label: 'Planifiés', value: String(stats.planToWatch) },
        ...(stats.averageScore ? [{ label: 'Note moyenne', value: stats.averageScore.toFixed(1).replace('.', ',') }] : []),
      ]
    : [];

/**
 * Profil public d'un membre, transposé de `membres/$username` du site : identité, badges, puis sections Profil, Liste
 * Anime, Liste Manga, Favoris et Statistiques. Les listes et favoris suivent ce que le membre laisse voir.
 */
export function MemberScreen({ username, initialTab = 'profil' }: Readonly<{ username: string; initialTab?: MemberTab }>) {
  const { auth } = useAuth();
  const profile = useMemberProfile(username);
  const [tab, setTab] = useState<MemberTab>(initialTab);
  // Tablette : toute la largeur, liste et favoris sur deux colonnes, sections en colonnes (M-9).
  const { tablet, gutter } = useLayout();
  const columns = tablet ? 2 : 1;
  // Deux colonnes : la marge de l'écran au bord, une demi-marge entre les colonnes.
  const cellPadding = (index: number) =>
    columns === 1 ? { paddingHorizontal: gutter } : index % 2 === 0 ? { paddingLeft: gutter, paddingRight: gutter / 2 } : { paddingLeft: gutter / 2, paddingRight: gutter };
  const [status, setStatus] = useState<ListStatusFilter>('ALL');
  const [favoriteType, setFavoriteType] = useState<FavoriteType | 'ALL'>('ALL');
  const [statsKind, setStatsKind] = useState<MediaKind | 'communaute'>('anime');

  const member = profile.data?.member;
  // Thème du membre visité (E132) : sa palette habille son profil, sauf si je les ai coupés dans mes réglages.
  const { showProfileThemes } = useThemeState();
  // Sur mon propre profil, c'est mon thème (brouillon d'aperçu compris) : le profil public peut ne pas l'avoir encore.
  const ownAppearance = useOwnAppearance();
  const shownAppearance = profile.data?.isOwnProfile ? (ownAppearance ?? member?.appearance) : showProfileThemes ? member?.appearance : null;
  const palette = useMemo(() => paletteFromAppearance(shownAppearance, 'profile'), [shownAppearance]);
  // Couleurs de la charte écrites en dur : sur le profil d'un autre membre, elles prennent SON thème le temps de l'affichage
  // (ou la charte s'il n'en a pas), puis reviennent au mien en quittant l'écran.
  const ownTable = useOwnColorTable();
  const isOwnProfile = !!profile.data?.isOwnProfile;
  const hereTable = useMemo(() => (isOwnProfile ? ownTable : remapTable(palette)), [isOwnProfile, ownTable, palette]);
  installColorRemap(hereTable);
  useEffect(() => () => installColorRemap(ownTable), [ownTable]);
  // La barre du bas prend aussi le thème du membre visité, tant que son profil est à l'écran. En le quittant (même
  // s'il reste ouvert derrière), les couleurs de la charte reviennent à mon thème avant que la barre ne se redessine.
  const visitorTheme = !isOwnProfile && !!shownAppearance;
  useFocusEffect(
    useCallback(() => {
      installColorRemap(hereTable);
      setVisitedPalette(visitorTheme ? palette : null);
      return () => {
        installColorRemap(ownTable);
        setVisitedPalette(null);
        if (visitorTheme) bumpRemapGeneration();
      };
    }, [visitorTheme, palette, hereTable, ownTable]),
  );
  const visibility = profile.data?.visibility ?? { profileVisible: true, listsVisible: true, activityVisible: true };
  const isOwner = profile.data?.isOwnProfile ?? auth?.user.username === username;
  const tabs = visibleTabs(visibility, isOwner);
  const listsVisible = visibility.listsVisible || isOwner;
  const blocked = !visibility.profileVisible && !isOwner;

  const listKind: MediaKind = tab === 'mangas' ? 'manga' : 'anime';
  const listType = listKind === 'manga' ? 'Manga' : 'Anime';
  const listing = useMemberList(member?.id, listType, status === 'ALL' ? undefined : status, listsVisible && (tab === 'animes' || tab === 'mangas'));
  const favorites = useMemberFavorites(member?.id, favoriteType === 'ALL' ? undefined : favoriteType, listsVisible && tab === 'favoris');
  const stats = useMemberStats(username, tab === 'stats' || tab === 'profil' || tab === 'animes' || tab === 'mangas');
  const watching = useMemberList(member?.id, 'Anime', 'WATCHING', listsVisible && tab === 'profil');
  const previewFavorites = useMemberFavorites(member?.id, undefined, listsVisible && tab === 'profil');

  const entries = useMemo(() => (listing.data?.pages.flatMap((page) => page.results) ?? []).filter((entry) => mediaOf(entry)), [listing.data]);
  const favoriteTargets = useMemo(
    () => (favorites.data?.pages.flatMap((page) => page.results) ?? []).map(favoriteTarget).filter((target): target is IFavoriteTarget => target !== null),
    [favorites.data],
  );

  const back = <RouterBackButton fallback="/" />;

  if (profile.isPending) {
    return (
      <Screen>
        <View style={styles.topBack}>{back}</View>
        <Loading />
      </Screen>
    );
  }
  if (profile.isError || !member) {
    return (
      <Screen>
        <View style={styles.topBack}>{back}</View>
        <View style={styles.missing}>
          <UserX size={48} color={Tw.color.mutedForeground} />
          <Txt size="lg" weight="bold">
            Membre introuvable
          </Txt>
          <Txt size="sm" color={Tw.color.mutedForeground} style={styles.centered}>
            L’utilisateur « {username} » n’existe pas ou a été supprimé.
          </Txt>
        </View>
      </Screen>
    );
  }

  const isList = tab === 'animes' || tab === 'mangas';
  const kindStats = listKind === 'manga' ? stats.data?.mangaListStats : stats.data?.animeListStats;

  const header = (
    <View>
      <Header member={member} back={back} />
      {!isOwner && auth ? <MemberActions memberId={member.id} username={member.username} displayName={member.displayName} /> : null}
      <Tabs tabs={tabs} active={tab} onChange={(next) => { setTab(next); setStatus('ALL'); }} />
      {isList ? (
        <View style={styles.strip}>
          <ListStatusStrip
            statuses={listKind === 'anime' ? ANIME_STATUSES : MANGA_STATUSES}
            counts={statusCounts(kindStats, listKind)}
            value={status}
            onChange={setStatus}
          />
        </View>
      ) : null}
      {tab === 'favoris' ? (
        <View style={styles.tabs}>
          {FAVORITE_FILTERS.map((filter) => {
            const selected = filter.id === favoriteType;
            return (
              <Pressable key={filter.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setFavoriteType(filter.id)} style={[styles.tab, selected && styles.tabSelected]}>
                <Txt size="sm" weight={selected ? 'semibold' : 'medium'} color={selected ? Selected.color : Tw.color.mutedForeground}>
                  {filter.label}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {tab === 'profil' ? (
        <SectionGrid columns={tablet ? 2 : 1} style={[styles.sections, { paddingHorizontal: gutter }]}>
          {blocked ? (
            <SectionCard title="Profil privé" icon={Lock}>
              <Txt size="sm" color={Tw.color.mutedForeground}>
                Ce membre ne partage pas son profil.
              </Txt>
            </SectionCard>
          ) : (
            <>
              <ProfileSocial memberId={member.id} isOwner={isOwner} signedIn={!!auth} friendsVisible={isOwner || visibility.friendsVisible !== false} />
              {stats.data ? (
                <SectionCard title="Listes" icon={Tv}>
                  <InfoRow first label="Animes" value={`${stats.data.animeListStats.total}${stats.data.animeListStats.averageScore ? ` · note moyenne ${stats.data.animeListStats.averageScore.toFixed(1).replace('.', ',')}` : ''}`} />
                  <InfoRow label="Mangas" value={`${stats.data.mangaListStats.total}${stats.data.mangaListStats.averageScore ? ` · note moyenne ${stats.data.mangaListStats.averageScore.toFixed(1).replace('.', ',')}` : ''}`} />
                </SectionCard>
              ) : null}
              {listsVisible && (watching.data?.pages[0]?.results ?? []).some((entry) => mediaOf(entry)) ? (
                <SectionCard title="Regarde en ce moment" icon={Tv}>
                  <CardCarousel
                    items={(watching.data?.pages[0]?.results ?? [])
                      .filter((entry) => mediaOf(entry))
                      .slice(0, 10)
                      .map((entry): ICarouselItem => ({
                        id: entry.id ?? mediaId(mediaOf(entry)!),
                        title: mediaOf(entry)?.title?.original ?? 'Sans titre',
                        imageUrl: mediaOf(entry)?.posterUrl,
                        subtitle: progressLabel(entry, mediaOf(entry)) ?? undefined,
                        onPress: () => openMedia('anime', mediaId(mediaOf(entry)!)),
                      }))}
                    width={112}
                  />
                </SectionCard>
              ) : null}
              {listsVisible && previewFavorites.data?.pages[0]?.results.some((fav) => favoriteTarget(fav)) ? (
                <SectionCard title="Favoris" icon={Heart} action={{ label: 'Voir tout', onPress: () => setTab('favoris') }}>
                  <CardCarousel
                    items={previewFavorites.data.pages[0].results
                      .map(favoriteTarget)
                      .filter((target): target is IFavoriteTarget => target !== null)
                      .slice(0, 10)
                      .map((target): ICarouselItem => ({ id: `${target.kind}:${target.id}`, title: target.title, imageUrl: target.imageUrl, onPress: () => openTarget(target) }))}
                    width={112}
                  />
                </SectionCard>
              ) : null}
              {member.description ? (
                <SectionCard title="À propos">
                  <BioContent>{member.description}</BioContent>
                </SectionCard>
              ) : null}
            </>
          )}
        </SectionGrid>
      ) : null}
      {tab === 'stats' ? (
        <View style={[styles.sections, styles.insights, { paddingHorizontal: gutter }]}>
          <StatsNotice />
          {listsVisible ? (
            <Segmented<MediaKind | 'communaute'>
              label="Statistiques"
              options={[
                { value: 'anime', label: 'Animes' },
                { value: 'manga', label: 'Mangas' },
                { value: 'communaute', label: 'Communauté' },
              ]}
              value={statsKind}
              onChange={setStatsKind}
            />
          ) : null}
          {statsKind === 'communaute' || !listsVisible ? <CommunityInsights username={username} /> : <ListInsights username={username} kind={statsKind} />}
        </View>
      ) : null}
      {tab === 'stats' ? (
        <SectionGrid columns={tablet ? 2 : 1} style={[styles.sections, { paddingHorizontal: gutter }]}>
          {stats.isPending ? (
            <Loading />
          ) : stats.data ? (
            <>
              <SectionCard title="Membre" icon={Users}>
                <InfoRow first label="Membre depuis" value={memberSince(stats.data.memberSince) ?? 'Inconnu'} />
                <InfoRow label="Activités" value={String(stats.data.activityCount)} />
                <InfoRow label="Contributions" value={String(stats.data.proposalCount)} />
              </SectionCard>
              {listsVisible ? (
                <>
                  <SectionCard title="Animes" icon={Tv}>
                    {statRows('Animes', stats.data.animeListStats).map((row, index) => (
                      <InfoRow key={row.label} label={row.label} value={row.value} first={index === 0} />
                    ))}
                  </SectionCard>
                  <SectionCard title="Mangas" icon={BookOpen}>
                    {statRows('Mangas', stats.data.mangaListStats).map((row, index) => (
                      <InfoRow key={row.label} label={row.label} value={row.value} first={index === 0} />
                    ))}
                  </SectionCard>
                  <SectionCard title="Favoris" icon={Heart}>
                    <InfoRow first label="Total" value={String(stats.data.favoriteCount)} />
                    {Object.entries(stats.data.favoritesByType)
                      .filter(([, count]) => count > 0)
                      .map(([type, count]) => (
                        <InfoRow key={type} label={type} value={String(count)} />
                      ))}
                  </SectionCard>
                </>
              ) : null}
              <SectionCard title="Propositions" icon={BarChart3}>
                <InfoRow first label="Approuvées" value={String(stats.data.proposalsByStatus.approved)} />
                <InfoRow label="En attente" value={String(stats.data.proposalsByStatus.pending)} />
                <InfoRow label="Refusées" value={String(stats.data.proposalsByStatus.rejected)} />
                <InfoRow label="Correction demandée" value={String(stats.data.proposalsByStatus.correctionRequested)} />
              </SectionCard>
            </>
          ) : (
            <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
          )}
        </SectionGrid>
      ) : null}
    </View>
  );

  const loadingMore = (isList && listing.isFetchingNextPage) || (tab === 'favoris' && favorites.isFetchingNextPage);

  return (
    <PaletteProvider palette={palette}>
    <View style={[styles.themeRoot, { backgroundColor: palette.backgroundImage ? '#000000' : palette.background }]}>
    <ThemeBackdrop palette={palette} />
    <Screen edges={[]} wide>
      <FlatList<IListEntry | IFavoriteTarget>
        key={`cols-${columns}`}
        numColumns={columns}
        data={isList ? (entries as (IListEntry | IFavoriteTarget)[]) : tab === 'favoris' ? favoriteTargets : []}
        keyExtractor={(item, index) => ('kind' in item ? `${item.kind}:${item.id}` : (item.id ?? String(index)))}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (isList && listing.hasNextPage && !listing.isFetchingNextPage) void listing.fetchNextPage();
          if (tab === 'favoris' && favorites.hasNextPage && !favorites.isFetchingNextPage) void favorites.fetchNextPage();
        }}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={Tw.color.primary} style={styles.footer} /> : null}
        ListEmptyComponent={
          isList && !listing.isPending ? (
            <EmptyState title="Aucune œuvre dans cette catégorie" />
          ) : tab === 'favoris' && !favorites.isPending ? (
            <EmptyState title="Aucun favori dans cette catégorie" />
          ) : isList || tab === 'favoris' ? (
            <Loading />
          ) : null
        }
        renderItem={({ item, index }) =>
          isList ? (
            <View style={[styles.card, cellPadding(index), tablet && styles.cardHalf]}>
              <MediaDetailedCard
                kind={listKind}
                media={(item as IListEntry).media as IMedia}
                entry={item as IListEntry}
                onPress={() => openMedia(listKind, mediaId((item as IListEntry).media as IMedia))}
                genres={[]}
                footer={<EntryFooter entry={item as IListEntry} />}
              />
            </View>
          ) : (
            <View style={[styles.card, cellPadding(index), tablet && styles.cardHalf]}>
              <FavoriteRow target={item as IFavoriteTarget} />
            </View>
          )
        }
      />
    </Screen>
    </View>
    </PaletteProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { textAlign: 'center' },
  topBack: { paddingHorizontal: ScreenGutter, paddingTop: 8, paddingBottom: 8 },
  missing: { alignItems: 'center', gap: 12, padding: ScreenGutter, paddingTop: 48 },
  themeRoot: { flex: 1 },
  hero: { width: '100%', overflow: 'hidden', justifyContent: 'flex-end' },
  heroBack: { position: 'absolute', left: ScreenGutter },
  heroIdentity: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: ScreenGutter, paddingBottom: 16 },
  identity: { paddingHorizontal: ScreenGutter, paddingTop: 12, gap: 16 },
  identityText: { flex: 1, gap: 2 },
  avatar: { overflow: 'hidden', backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center' },
  counters: { flexDirection: 'row', gap: 24 },
  counter: { alignItems: 'flex-start' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: ScreenGutter, paddingVertical: 12, gap: 8 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Tw.color.border,
    backgroundColor: Tw.color.card,
  },
  tabSelected: { backgroundColor: Selected.backgroundColor, borderColor: Selected.borderColor },
  strip: { paddingHorizontal: ScreenGutter },
  sections: { paddingHorizontal: ScreenGutter, gap: 16 },
  insights: { marginBottom: 16 },
  list: { paddingBottom: 120 },
  card: { paddingHorizontal: ScreenGutter, paddingTop: 12 },
  cardHalf: { flex: 1 / 2 },
  favRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, padding: 8, borderRadius: Tw.radius.lg, backgroundColor: Tw.color.card },
  favThumb: { width: 48, height: 48, borderRadius: Tw.radius.md, overflow: 'hidden', backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingVertical: 16 },
});
