import { useQuery } from '@tanstack/react-query';
import { MediaRail } from '@/components/media-rail';
import { Button } from '@/components/button';
import { Image } from 'expo-image';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  ChevronDown,
  CircleAlert,
  Clock,
  ExternalLink,
  Heart,
  Info,
  LayoutList,
  Music,
  Newspaper,
  Pencil,
  Play,
  Plus,
  Send, Share2,
  Star,
  TriangleAlert,
  Tv,
  User,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Pressable } from '@/components/tap';
import { ListEntrySheetTrigger } from '@/components/media/list-button';
import { openEntity, openMediaRelations } from '@/components/entity/open-entity';
import { openMember } from '@/components/member/open-member';
import { needsAudienceWarning } from '@/lib/audience-pause';
import { SOON_OPACITY, showSoon } from '@/lib/soon';
import { RecommendSheet } from '@/components/recommendations/recommend-sheet';
import { ReportSheet } from '@/components/report/report-sheet';
import { MediaActivitiesSection, MediaStatsSection } from '@/components/media/media-extras';
import { CardCarousel, InfoRow, NewsList, PRIMARY_PILL, Pill, SectionCard, SectionGrid, type ICarouselItem } from '@/components/media/detail-parts';
import { ManageEntry } from '@/components/list/manage-entry';
import { TagVotes } from '@/components/media/tag-votes';
import { openMedia } from '@/components/media-row';
import { Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/states';
import { Txt } from '@/components/tw';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { AudienceValue, AudienceWarning, useAudienceAck, warnedAudience } from '@/components/media/audience';
import { ScreenGutter, Selected, Tw, alpha } from '@/constants/theme';
import { RouterBackButton } from '@/components/back-button';
import { api, type IMedia, type IMediaFollowerEntry, type MediaKind } from '@/lib/api';
import { lastReadKey } from '@/lib/browsing';
import { missingFields, missingSentence } from '@/lib/media-missing';
import { useLastReads } from '@/lib/use-last-reads';
import { displaySynopsis, isSequel } from '@/lib/sequel-synopsis';
import { WEB_URL } from '@/lib/config';
import { MEDIA_STATUS_LABELS, STATUS_LABELS } from '@/lib/list-form';
import { ListStatusBadge } from '@/components/cards/poster-badges';
import { ActIcon } from '@/components/act-icon';
import { LIST_STATUS_BAR, MEDIA_STATUS_COLOR, formatDisplay } from '@/lib/list-status';
import { voiceLine } from '@/lib/entity';
import { ANIME_FORMAT_LABELS, MANGA_FORMAT_LABELS, RELATION_LABELS, SOURCE_LABELS, formatLongDate, formatStartDate, linkLabel, mediaTitle, seasonLabel } from '@/lib/media';
import {
  useIsFavorite,
  useMedia,
  useMediaFollowers,
  useMediaLinks,
  useMediaNews,
  useMetadataNames,
  useMyEntries,
  useRelations,
  useRecommendationsAvailable,
  useToggleFavorite,
} from '@/lib/queries';
import { signatureNameColor } from '@/lib/signature';
import { AuraAvatar } from '@/components/member/aura-avatar';
import { nextBroadcast } from '@/lib/suivi';

const COUNTRY_LABELS: Record<string, string> = { JAPAN: 'Japon', KOREA: 'Corée du Sud', CHINA: 'Chine', OTHER: 'Autre' };
const ROLE_LABELS: Record<string, string> = { PRINCIPAL: 'Principal', SECONDAIRE: 'Secondaire', FIGURANT: 'Figurant', ANTAGONISTE: 'Antagoniste', SOUTIEN: 'Soutien' };
const TRACK_LABELS: Record<string, string> = { OPENING: 'Opening', ENDING: 'Ending', BGM: 'BGM', INSERT: 'INSERT' };
const COMPANY_LABELS: Record<string, string> = { STUDIO: 'Studio', PRODUCER: 'Producteur', PUBLISHER: 'Editeur', LABEL: 'Label' };
const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const STATUS_ORDER = ['WATCHING', 'READING', 'COMPLETED', 'ON_HOLD', 'PLAN_TO_WATCH', 'PLAN_TO_READ'] as const;

/** Lien externe ouvert dans le navigateur de lecture de l'app. */
const openInReader = (url: string) => router.navigate({ pathname: '/reading', params: { url, t: String(Date.now()) } });

/** « dans 3 jours », « dans 5 heures » (`formatDistanceToNow` du site, en plus court). */
function fromNow(date: Date): string {
  const minutes = Math.round((date.getTime() - Date.now()) / 60000);
  if (minutes < 60) return `dans ${Math.max(1, minutes)} minute${minutes > 1 ? 's' : ''}`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `dans ${hours} heure${hours > 1 ? 's' : ''}`;
  const days = Math.round(hours / 24);
  return `dans ${days} jour${days > 1 ? 's' : ''}`;
}

/**
 * Fiche incomplète : affiche, genres, synopsis, date, format ou statut manquant (`isMediaIncomplete`). Une suite sans
 * synopsis affiche le texte de suite (E182) : elle n'est pas incomplète pour autant.
 */

/** Fiches adultes déjà acceptées pendant cette session de l'app. */
const adultAccepted = new Set<string>();

function MemberAvatar({ member, size }: Readonly<{ member: IMediaFollowerEntry['member']; size: number }>) {
  return <AuraAvatar uri={member.avatarUrl} name={member.displayName ?? member.username} size={size} radius={size / 2} signature={member.signature} tier={member.contributionTier} />;
}

/**
 * Fiche anime ou manga, transposée de `Actunime-Web/src/routes/animes/$id.tsx` (et `$id/index.tsx`, onglet
 * « Général ») : en-tête immersif avec l'affiche centrée (choix du PO), relations, titre et pastilles, membres qui
 * suivent, barre d'actions, puis synopsis, bande-annonce, personnages, staff, musiques, où regarder,
 * informations, studios, amis, communauté, similaires, tags et actualités. Les onglets propres au site (discussion, activités, statistiques) l'ouvrent.
 */
export default function MediaScreen() {
  const { kind, id } = useLocalSearchParams<{ kind: MediaKind; id: string }>();
  return <MediaDetail kind={kind} id={id} />;
}

/** Hors d'un écran à part (volet de droite en deux volets) : ni zone sûre, ni bouton « Retour ». */
function EmbeddedPage({ children }: Readonly<{ children: React.ReactNode; edges?: unknown }>) {
  return <View style={styles.flex}>{children}</View>;
}

/** Écran à part : toute la largeur (tablette : affiche à gauche, sections sur deux colonnes en paysage). */
function FullPage({ children, edges }: Readonly<{ children: React.ReactNode; edges?: Edge[] }>) {
  return (
    <Screen wide edges={edges}>
      {children}
    </Screen>
  );
}

/**
 * Fiche d'une œuvre. `embedded` : affichée dans le volet de droite de Ma liste ou de la Recherche (tablette en paysage,
 * décision M-9). Sur une largeur d'au moins 600 dp, l'affiche passe à gauche, titre et données à droite ; dès 900 dp, les sections
 * vont sur deux colonnes (règle L10).
 */
export function MediaDetail({ kind, id, embedded = false }: Readonly<{ kind: MediaKind; id: string; embedded?: boolean }>) {
  const Page = embedded ? EmbeddedPage : FullPage;
  const [width, setWidth] = useState(0);
  const wide = width >= 600;
  const media = useMedia(kind, id);
  const mediaType = kind === 'manga' ? 'Manga' : 'Anime';
  const mine = useMyEntries(mediaType);
  const entry = useMemo(() => mine.data?.find((e) => e.mediaId === id) ?? null, [mine.data, id]);
  const relations = useRelations(kind, id);
  const followers = useMediaFollowers(kind, id);
  const characters = useMediaLinks(kind, id, 'characters');
  const staffs = useMediaLinks(kind, id, 'staffs');
  const news = useMediaNews(id);
  const tracks = useMediaLinks(kind, id, kind === 'anime' ? 'tracks' : 'characters');
  const companies = useMediaLinks(kind, id, 'companies');
  const favorite = useIsFavorite(id, mediaType);
  const toggleFavorite = useToggleFavorite(id, mediaType);
  const [manageOpen, setManageOpen] = useState(false);
  const [tabsOpen, setTabsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [recommendOpen, setRecommendOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [, setAdultTick] = useState(0);
  const similar = useQuery({ queryKey: ['similar', kind, id], queryFn: () => api.getSimilar(kind, id), staleTime: 10 * 60_000 });
  const reads = useLastReads();
  const recommendations = useRecommendationsAvailable();
  const safeInsets = useSafeAreaInsets();
  const insets = embedded ? { ...safeInsets, top: 0 } : safeInsets;
  const scroll = useRef<ScrollView>(null);
  // voile sous la barre d'état dès que le contenu défile dessous (sinon l'heure et les icônes se mêlent au texte)
  const [scrolled, setScrolled] = useState(false);
  const offsets = useRef<Record<string, number>>({});
  const audienceAck = useAudienceAck(`${mediaType}:${id}`);

  const loaded = media.data;
  const metaIds = useMemo(
    () => [
      ...(loaded?.genres ?? []),
      ...(loaded?.themes ?? []),
      ...(loaded?.demographics ?? []),
      ...(loaded?.tags ?? []).map((t) => String(t.id)),
      ...(staffs.data?.results ?? []).map((s) => (s.job !== undefined ? String(s.job) : '')).filter(Boolean),
    ],
    [loaded, staffs.data],
  );
  const meta = useMetadataNames(metaIds);
  const nameOf = (metaId: string | number) => meta.data?.find((m) => String(m.id) === String(metaId))?.name;
  const named = (ids?: (string | number)[]) =>
    (ids ?? []).map((metaId) => ({ id: String(metaId), name: nameOf(metaId) })).filter((m): m is { id: string; name: string } => !!m.name);

  const back = <RouterBackButton fallback="/search" />;

  if (media.isPending || media.isError) {
    return (
      <Page>
        {embedded ? null : <View style={[styles.topBack, { paddingTop: insets.top + 8 }]}>{back}</View>}
        {media.isPending ? <Loading /> : <ErrorState error={media.error} onRetry={() => media.refetch()} />}
      </Page>
    );
  }

  const data = media.data;
  const warned = warnedAudience(data.audience);
  if (warned && needsAudienceWarning(warned, audienceAck)) {
    return <Page>{audienceAck.ready ? <AudienceWarning level={warned} title={mediaTitle(data)} onContinue={audienceAck.accept} onBack={() => router.back()} /> : null}</Page>;
  }
  const anime = kind === 'anime';
  const sitePath = `/${anime ? 'animes' : 'mangas'}/${id}`;
  const missing = missingFields(data, isSequel(data));
  if ((data as { adult?: boolean }).adult && !adultAccepted.has(id)) {
    return (
      <Page>
        <View style={styles.adult}>
          <TriangleAlert size={32} color={Tw.color.amber500} />
          <Txt size="lg" weight="bold">
            Contenu réservé aux adultes
          </Txt>
          <Txt size="sm" color={Tw.color.mutedForeground} style={styles.adultText}>
            Cette fiche concerne une œuvre destinée à un public majeur.
          </Txt>
          <Button label="J'ai 18 ans, afficher la fiche" onPress={() => { adultAccepted.add(id); setAdultTick((n) => n + 1); }} />
          <Button label="Retour" variant="outline" onPress={() => router.back()} />
        </View>
      </Page>
    );
  }
  const lastRead = reads[lastReadKey(kind, id)];
  const genres = named(data.genres);
  const themes = named(data.themes);
  const demographics = named(data.demographics);
  const tags = (data.tags ?? []).flatMap((t) => {
    const name = nameOf(t.id) ?? t.data?.name;
    return name ? [{ id: Number(t.id), name, count: t.count ?? 0, spoiler: t.spoiler }] : [];
  });
  const formatLabel = data.format ? (anime ? ANIME_FORMAT_LABELS : MANGA_FORMAT_LABELS)[data.format] : undefined;
  const format = formatDisplay(kind, data.format);
  const airing = anime && data.status === 'AIRING' && data.format !== 'FILM';
  const start = data.date?.start ? new Date(data.date.start) : null;
  const next = airing ? nextBroadcast(data) : null;
  const broadcastLabel = !airing
    ? undefined
    : data.episodesInfo?.broadcastPaused
      ? 'Diffusion en pause'
      : start && next && (!data.date?.startPrecision || data.date.startPrecision === 'day')
        ? `Nouvel épisode ${WEEKDAYS[start.getDay()]} · ${fromNow(next)}`
        : undefined;
  const sagaItems: ICarouselItem[] = [
    ...(relations.data?.direct ?? []).map((rel) => ({
      rel,
      label: [seasonLabel(rel.season), rel.label !== undefined ? RELATION_LABELS[rel.label] : undefined].filter(Boolean).join(' · ') || rel.targetType,
    })),
    ...(relations.data?.indirect ?? []).map((rel) => ({ rel, label: rel.targetType as string })),
  ]
    .filter(({ rel }) => rel.target)
    .map(({ rel, label }) => ({
      id: rel.id,
      title: mediaTitle(rel.target),
      imageUrl: rel.target?.posterUrl,
      related: { kind: rel.targetType === 'Manga' ? 'manga' : 'anime', media: rel.target as IMedia, relation: label },
      onPress: () => openMedia(rel.targetType === 'Manga' ? 'manga' : 'anime', rel.targetId),
    }));
  const community = followers.data;
  const friendEntries = community?.friendEntries ?? [];
  const statusRows = STATUS_ORDER.map((status) => ({ status, n: community?.statusCounts?.[status] ?? 0 })).filter((r) => r.n > 0);
  const statusSum = statusRows.reduce((n, r) => n + r.n, 0);
  const memberAvatars = [...friendEntries, ...(community?.recentFollowers ?? [])]
    .filter((e, i, all) => all.findIndex((x) => x.member.id === e.member.id) === i)
    .slice(0, 5);
  const links = (data.links ?? []).filter((link) => /^https?:\/\//.test(link.url));
  // Une suite sans synopsis affiche « La suite des évènements de la saison précédente » (E182), comme sur le site.
  const synopsis = displaySynopsis(data);
  const trailer = data.trailers?.[0]?.url;
  const youtubeId = trailer?.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/)?.[1];

  const tabs: { id: string; label: string; icon: LucideIcon; section?: string; path?: string }[] = [
    { id: 'general', label: 'Général', icon: LayoutList, section: 'top' },
    { id: 'staffs', label: 'Staff', icon: Users, section: 'staffs' },
    { id: 'personnages', label: 'Personnages', icon: Users, section: 'characters' },
    ...(anime ? [{ id: 'musiques', label: 'Musiques', icon: Music, section: 'tracks' }] : []),
    { id: 'activites', label: 'Activités', icon: Activity, section: 'activities' },
    { id: 'statistiques', label: 'Statistiques', icon: BarChart3, section: 'stats' },
  ];
  const goTab = (tab: (typeof tabs)[number]) => {
    setTabsOpen(false);
    if (tab.path) showSoon(`L’onglet « ${tab.label} »`);
    else scroll.current?.scrollTo({ y: tab.section === 'top' ? 0 : Math.max(0, (offsets.current[tab.section ?? ''] ?? 0) - 8), animated: true });
  };
  const at = (key: string) => (y: number) => {
    offsets.current[key] = y;
  };

  type IRow = { label: string; value: React.ReactNode };
  const infoRows = ([
    data.source && SOURCE_LABELS[data.source] ? { label: 'Source', value: SOURCE_LABELS[data.source]! } : null,
    data.country ? { label: 'Pays', value: COUNTRY_LABELS[data.country] ?? data.country } : null,
    seasonLabel(data.season) ? { label: 'Saison', value: seasonLabel(data.season)! } : null,
    data.date?.start
      ? {
          label: 'Date de début',
          value: formatStartDate(data.date.start, data.date.startPrecision) ?? '-',
        }
      : null,
    data.date?.end ? { label: 'Date de fin', value: formatLongDate(data.date.end) ?? '-' } : null,
    anime ? { label: 'Épisodes', value: data.episodesInfo?.total ? String(data.episodesInfo.total) : 'Inconnu' } : null,
    anime && airing && start && (!data.date?.startPrecision || data.date.startPrecision === 'day') ? { label: 'Diffusion', value: `le ${WEEKDAYS[start.getDay()]}` } : null,
    !anime && data.chaptersInfo?.total ? { label: 'Chapitres', value: `${data.chaptersInfo.airing ?? 0} / ${data.chaptersInfo.total}` } : null,
    !anime && data.volumesInfo?.total ? { label: 'Volumes', value: `${data.volumesInfo.airing ?? 0} / ${data.volumesInfo.total}` } : null,
    data.vf ? { label: 'VF', value: 'Oui' } : null,
    data.audience ? { label: 'Public', value: <AudienceValue audience={data.audience} /> } : null,
    demographics.length ? { label: 'Démographie', value: demographics.map((g) => <Pill key={g.id} label={g.name} {...PRIMARY_PILL} />) } : null,
    themes.length ? { label: 'Thèmes', value: themes.map((g) => <Pill key={g.id} label={g.name} {...PRIMARY_PILL} />) } : null,
  ] as (IRow | null)[]).filter((row): row is IRow => !!row);

  const carouselOf = (what: 'characters' | 'staffs' | 'tracks'): ICarouselItem[] => {
    const page = what === 'characters' ? characters.data : what === 'staffs' ? staffs.data : tracks.data;
    return (page?.results ?? [])
      .filter((rel) => rel.data)
      .map((rel) => ({
        id: rel.id ?? rel.data!.id,
        title: rel.data!.name?.original ?? '',
        imageUrl: rel.data!.avatarUrl ?? rel.data!.coverUrl,
        subtitle:
          what === 'characters'
            ? [ROLE_LABELS[rel.role ?? ''] ?? rel.role, voiceLine(rel)].filter(Boolean).join(' · ')
            : what === 'staffs'
              ? rel.job !== undefined
                ? nameOf(rel.job)
                : undefined
              : TRACK_LABELS[rel.data!.type ?? ''] ?? rel.data!.type,
        onPress: () => openEntity(what === 'characters' ? 'character' : what === 'staffs' ? 'person' : 'track', rel.data!.id),
      }));
  };
  const characterItems = carouselOf('characters');
  const staffItems = carouselOf('staffs');
  const trackItems = anime ? carouselOf('tracks') : [];

  return (
    <Page edges={[]}>
      <ScrollView
        ref={scroll}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        contentContainerStyle={styles.content}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > 8;
          setScrolled((was) => (was === past ? was : past));
        }}
      >
        {/* En-tête immersif : bannière en fond, dégradé vers le fond de page, affiche centrée. */}
        <View style={styles.hero}>
          {data.bannerUrl ? <Image source={{ uri: data.bannerUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 1 1">
            <Defs>
              <LinearGradient id="hero" x1="0" y1="1" x2="0" y2="0">
                <Stop offset="0.08" stopColor={Tw.color.background} stopOpacity={1} />
                <Stop offset="0.45" stopColor={Tw.color.background} stopOpacity={0.75} />
                <Stop offset="1" stopColor={Tw.color.background} stopOpacity={0.1} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="1" height="1" fill="url(#hero)" />
          </Svg>
          {embedded ? null : <View style={[styles.heroBack, { top: insets.top + 8 }]}>{back}</View>}
          <View style={[styles.heroBody, { paddingTop: insets.top + (embedded ? 24 : 64) }, wide && styles.heroBodyWide]}>
            <View style={wide ? styles.heroRow : styles.heroColumn}>
            <View style={styles.poster}>
              {data.posterUrl ? (
                <Image source={{ uri: data.posterUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
              ) : anime ? (
                <Tv size={48} color={Tw.color.mutedForeground} />
              ) : (
                <BookOpen size={48} color={Tw.color.mutedForeground} />
              )}
            </View>
            {!wide && sagaItems.length > 0 ? (
              <View style={styles.saga}>
                <CardCarousel items={sagaItems} kind={kind} width={112} />
              </View>
            ) : null}
            <View style={[styles.titleBlock, wide && styles.titleBlockWide]}>
              <View>
                <Txt size="xl" weight="bold" leading={1.25} numberOfLines={3}>
                  {data.title?.original}
                </Txt>
                {data.title?.alias?.length ? (
                  <Txt size="sm" color={Tw.color.mutedForeground} numberOfLines={2} style={styles.alias}>
                    {data.title.alias.join(' / ')}
                  </Txt>
                ) : null}
              </View>
              <View style={styles.pills}>
                {data.status && MEDIA_STATUS_LABELS[data.status] ? (
                  <Pill label={<IconLabel icon={<View style={[styles.dot, { backgroundColor: MEDIA_STATUS_COLOR[data.status] }]} />} label={MEDIA_STATUS_LABELS[data.status]!} />} />
                ) : null}
                {formatLabel ? <Pill label={<IconLabel icon={<ActIcon name={format.icon} color={format.color} />} label={formatLabel} />} /> : null}
                {data.communityScore?.count ? (
                  data.communityScore.average !== undefined ? (
                    <Pill
                      icon={Star}
                      iconColor={Tw.color.amber400}
                      iconFill={Tw.color.amber400}
                      label={
                        <Txt size="xs" weight="medium">
                          {data.communityScore.average.toFixed(1).replace('.', ',')}{' '}
                          <Txt size="xs" weight="medium" color={Tw.color.mutedForeground}>
                            · {data.communityScore.count} notes
                          </Txt>
                        </Txt>
                      }
                    />
                  ) : (
                    <Pill icon={Star} iconColor={Tw.color.mutedForeground} label={`Pas encore assez de notes (${data.communityScore.count}/3)`} />
                  )
                ) : null}
                {anime && data.episodesInfo?.total ? <Pill icon={Play} color={Tw.color.mutedForeground} label={`${data.episodesInfo.total} épisodes`} /> : null}
                {!anime && data.chaptersInfo?.total ? <Pill icon={BookOpen} color={Tw.color.mutedForeground} label={`${data.chaptersInfo.total} chapitres`} /> : null}
                {anime && data.episodesInfo?.durationMinutes ? <Pill icon={Clock} color={Tw.color.mutedForeground} label={`${data.episodesInfo.durationMinutes} min`} /> : null}
                {broadcastLabel ? (
                  <Pill icon={Calendar} label={broadcastLabel} />
                ) : null}
                {genres.map((g) => (
                  <Pill key={g.id} label={g.name} {...PRIMARY_PILL} />
                ))}
              </View>
              {community && community.count > 0 ? (
                <Pressable onPress={() => goTab({ id: 'community', label: '', icon: Users, section: 'community' })} style={styles.socialPill}>
                  <View style={styles.socialAvatars}>
                    {memberAvatars.map((e, i) => (
                      <View key={e.member.id} style={[styles.avatarRing, i > 0 && { marginLeft: -8 }]}>
                        <MemberAvatar member={e.member} size={28} />
                      </View>
                    ))}
                  </View>
                  <Txt size="sm" color={alpha(Tw.color.foreground, 0.9)}>
                    <Txt size="sm" weight="semibold">
                      {community.count > 1 ? `${community.count} membres suivent` : '1 membre suit'}
                    </Txt>
                    {community.friendsCount > 0 ? (
                      <Txt size="sm" weight="medium" color={Tw.color.primary}>
                        {' '}· {community.friendsCount} {community.friendsCount > 1 ? 'amis' : 'ami'}
                      </Txt>
                    ) : null}
                  </Txt>
                </Pressable>
              ) : null}
            </View>
            </View>
            {wide && sagaItems.length > 0 ? (
              <View style={styles.saga}>
                <CardCarousel items={sagaItems} kind={kind} width={112} />
              </View>
            ) : null}
          </View>
        </View>

        {missing.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => router.push(`/propose/${kind}/${id}` as Href)} style={styles.missing}>
            <CircleAlert size={16} color={Tw.color.amber500} />
            <Txt size="sm" color={Tw.color.mutedForeground} style={styles.flex}>
              {missingSentence(missing)} ·{' '}
              <Txt size="sm" weight="semibold" color={Tw.color.amber500}>
                Compléter
              </Txt>
            </Txt>
          </Pressable>
        ) : null}

        {/* Barre d'actions (`MediaActionBar`, téléphone). */}
        <View style={styles.actionBar}>
          <ListEntrySheetTrigger entry={entry} loading={mine.isPending} onPress={() => setManageOpen(true)} />
          <Pressable accessibilityRole="button" onPress={() => setTabsOpen(true)} style={styles.tabButton}>
            <LayoutList size={16} color={Tw.color.foreground} />
            <Txt size="sm">Général</Txt>
            <ChevronDown size={14} color={alpha(Tw.color.foreground, 0.6)} style={styles.tabChevron} />
          </Pressable>
          {lastRead ? (
            <Button label={`Continuer · ${anime ? 'Ép.' : 'Ch.'} ${lastRead.number}`} onPress={() => router.navigate({ pathname: '/reading', params: { url: lastRead.url, t: String(Date.now()) } })} />
          ) : null}
        </View>
        <View style={styles.secondary}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: !!favorite.data }} onPress={() => toggleFavorite.mutate()} style={styles.secondaryButton}>
            <Heart size={16} color={favorite.data ? Tw.color.rose400 : Tw.color.foreground} fill={favorite.data ? Tw.color.rose400 : 'transparent'} />
            <Txt size="sm" weight="medium">
              Favori
            </Txt>
          </Pressable>
          {recommendations.data ? (
            <Pressable accessibilityRole="button" onPress={() => setRecommendOpen(true)} style={styles.secondaryButton}>
              <Send size={16} color={Tw.color.foreground} />
              <Txt size="sm" weight="medium">
                Recommander
              </Txt>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => Share.share({ message: `${mediaTitle(data)} — ${WEB_URL}${sitePath}` }).catch(() => undefined)} style={styles.secondaryButton}>
            <Share2 size={16} color={Tw.color.foreground} />
            <Txt size="sm" weight="medium">
              Partager
            </Txt>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Plus d'actions" accessibilityState={{ expanded: moreOpen }} onPress={() => setMoreOpen((open) => !open)} style={styles.secondaryButton}>
            <Txt size="sm" weight="bold">
              ⋯
            </Txt>
          </Pressable>
        </View>
        {moreOpen ? (
          <View style={styles.secondary}>
            <Pressable accessibilityRole="button" onPress={() => router.push(`/propose/${kind}/${id}` as Href)} style={styles.secondaryButton}>
              <Pencil size={16} color={Tw.color.foreground} />
              <Txt size="sm" weight="medium">
                Proposer une modification
              </Txt>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setReportOpen(true)} style={styles.secondaryButton}>
              <TriangleAlert size={16} color={Tw.color.foreground} />
              <Txt size="sm" weight="medium">
                Signaler
              </Txt>
            </Pressable>
          </View>
        ) : null}

        <SectionGrid columns={width >= 900 ? 2 : 1} style={[styles.sections, wide && styles.sectionsWide]}>
          {synopsis ? (
            <SectionCard title="Synopsis" icon={BookOpen}>
              <Txt
                size="base"
                color={Tw.color.mutedForeground}
                leading={1.625}
                style={synopsis.automatic ? { fontStyle: 'italic' } : undefined}
              >
                {synopsis.text}
              </Txt>
            </SectionCard>
          ) : null}

          {trailer ? (
            <SectionCard title="Bande-annonce">
              <Pressable onPress={() => WebBrowser.openBrowserAsync(trailer).catch(() => undefined)} style={styles.trailer}>
                {youtubeId ? <Image source={{ uri: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                <View style={styles.play}>
                  <Play size={24} color="#fff" fill="#fff" style={{ marginLeft: 2 }} />
                </View>
              </Pressable>
            </SectionCard>
          ) : null}

          {characterItems.length > 0 ? (
            <SectionCard
              title="Personnages"
              icon={Users}
              count={characters.data?.total}
              action={(characters.data?.total ?? 0) > characterItems.length ? { label: 'Voir tout', onPress: () => openMediaRelations(kind, id, 'characters') } : undefined}
              onLayout={at('characters')}
            >
              <CardCarousel items={characterItems} placeholder={User} square />
              <Pressable onPress={() => router.push(`/complete/${kind}/${id}/characters` as Href)} style={styles.inline}>
                <Pencil size={16} color={Tw.color.primary} />
                <Txt size="sm" weight="medium" color={Tw.color.primary}>
                  Ajouter un personnage
                </Txt>
              </Pressable>
            </SectionCard>
          ) : characters.data ? (
            <View style={styles.emptyTracks}>
              <Txt size="sm" color={Tw.color.mutedForeground} style={styles.flex}>
                Cette fiche n'a pas encore de personnages.
              </Txt>
              <Pressable onPress={() => router.push(`/complete/${kind}/${id}/characters` as Href)} style={styles.inline}>
                <Pencil size={16} color={Tw.color.primary} />
                <Txt size="sm" weight="medium" color={Tw.color.primary}>
                  Compléter
                </Txt>
              </Pressable>
            </View>
          ) : null}
          {staffItems.length > 0 ? (
            <SectionCard
              title="Staff"
              icon={Users}
              count={staffs.data?.total}
              action={(staffs.data?.total ?? 0) > staffItems.length ? { label: 'Voir tout', onPress: () => openMediaRelations(kind, id, 'staffs') } : undefined}
              onLayout={at('staffs')}
            >
              <CardCarousel items={staffItems} placeholder={User} square />
              <Pressable onPress={() => router.push(`/complete/${kind}/${id}/staffs` as Href)} style={styles.inline}>
                <Pencil size={16} color={Tw.color.primary} />
                <Txt size="sm" weight="medium" color={Tw.color.primary}>
                  Ajouter un membre du staff
                </Txt>
              </Pressable>
            </SectionCard>
          ) : staffs.data ? (
            <View style={styles.emptyTracks}>
              <Txt size="sm" color={Tw.color.mutedForeground} style={styles.flex}>
                Cette fiche n'a pas encore de staff.
              </Txt>
              <Pressable onPress={() => router.push(`/complete/${kind}/${id}/staffs` as Href)} style={styles.inline}>
                <Pencil size={16} color={Tw.color.primary} />
                <Txt size="sm" weight="medium" color={Tw.color.primary}>
                  Compléter
                </Txt>
              </Pressable>
            </View>
          ) : null}
          {anime ? (
            trackItems.length > 0 ? (
              <SectionCard
                title="Musiques"
                icon={Music}
                count={tracks.data?.total}
                action={(tracks.data?.total ?? 0) > trackItems.length ? { label: 'Voir tout', onPress: () => openMediaRelations(kind, id, 'tracks') } : undefined}
                onLayout={at('tracks')}
              >
                <CardCarousel items={trackItems} placeholder={Music} square />
              </SectionCard>
            ) : (
              <View style={styles.emptyTracks} onLayout={(e) => at('tracks')(e.nativeEvent.layout.y)}>
                <Txt size="sm" color={Tw.color.mutedForeground} style={styles.flex}>
                  Cette fiche n'a pas encore de musiques.
                </Txt>
                <Pressable onPress={() => router.push(`/complete/${kind}/${id}/tracks` as Href)} style={styles.inline}>
                  <Pencil size={16} color={Tw.color.primary} />
                  <Txt size="sm" weight="medium" color={Tw.color.primary}>
                    Compléter
                  </Txt>
                </Pressable>
              </View>
            )
          ) : null}
          {links.length > 0 ? (
            <SectionCard title="Où regarder">
              <View style={styles.wrap}>
                {links.map((link) => (
                  <Pressable key={link.url} onPress={() => openInReader(link.url)} style={styles.linkPill}>
                    <Txt size="xs" weight="medium">
                      {linkLabel(link)}
                    </Txt>
                    <ExternalLink size={12} color={Tw.color.foreground} />
                  </Pressable>
                ))}
                <Pressable onPress={() => router.navigate('/reading')} style={styles.linkPill}>
                  <Txt size="xs" weight="medium">
                    Navigateur de lecture
                  </Txt>
                  <BookOpen size={12} color={Tw.color.foreground} />
                </Pressable>
              </View>
            </SectionCard>
          ) : null}

          <SectionCard title="Informations" icon={Info}>
            {infoRows.map((row, index) => (
              <InfoRow key={row.label} label={row.label} value={row.value} first={index === 0} />
            ))}
          </SectionCard>

          {(companies.data?.results ?? []).some((c) => c.data) ? (
            <SectionCard
              title={anime ? 'Studios & Producteurs' : 'Éditeurs & Producteurs'}
              icon={Building2}
              action={{ label: 'Ajouter', onPress: () => router.push(`/complete/${kind}/${id}/companies` as Href) }}
            >
              <View style={styles.stack}>
                {companies.data!.results.filter((c) => c.data).map((c) => (
                  <Pressable key={c.id ?? c.data!.id} onPress={() => openEntity('company', c.data!.id)} style={styles.company}>
                    <View style={styles.companyLogo}>
                      {c.data!.logoUrl ? (
                        <Image source={{ uri: c.data!.logoUrl }} style={StyleSheet.absoluteFill} contentFit="contain" />
                      ) : (
                        <Building2 size={20} color={Tw.color.mutedForeground} />
                      )}
                    </View>
                    <Txt size="sm" weight="medium" numberOfLines={1} style={styles.flex}>
                      {c.data!.name?.original}
                    </Txt>
                    {c.data!.type ? (
                      <View style={styles.companyType}>
                        <Txt size="xs" weight="medium" color={Tw.color.primaryForeground}>
                          {COMPANY_LABELS[c.data!.type] ?? c.data!.type}
                        </Txt>
                      </View>
                    ) : null}
                  </Pressable>
                ))}
              </View>
            </SectionCard>
          ) : companies.data ? (
            <View style={styles.emptyTracks}>
              <Txt size="sm" color={Tw.color.mutedForeground} style={styles.flex}>
                {anime ? "Cette fiche n'a pas encore de studio." : "Cette fiche n'a pas encore d'éditeur."}
              </Txt>
              <Pressable onPress={() => router.push(`/complete/${kind}/${id}/companies` as Href)} style={styles.inline}>
                <Pencil size={16} color={Tw.color.primary} />
                <Txt size="sm" weight="medium" color={Tw.color.primary}>
                  Compléter
                </Txt>
              </Pressable>
            </View>
          ) : null}

          {friendEntries.length > 0 ? (
          <SectionCard title="Tes amis" icon={Users} count={community?.friendsCount || undefined}>
            {friendEntries.slice(0, 6).map((e) => (
                <View key={e.member.id} style={styles.friendRow}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Profil de ${e.member.displayName ?? e.member.username}`} onPress={() => openMember(e.member.username)} style={styles.friendWho}>
                    <MemberAvatar member={e.member} size={32} />
                    <Txt size="sm" style={styles.flex} numberOfLines={1} color={signatureNameColor(e.member.signature)}>
                      {e.member.displayName ?? e.member.username}
                    </Txt>
                  </Pressable>
                  <ListStatusBadge status={e.status} />
                </View>
              ))}
          </SectionCard>
          ) : null}

          {community && community.count > 0 ? (
          <View onLayout={(e) => at('community')(e.nativeEvent.layout.y)}>
            <SectionCard title="Communauté" icon={Users} count={community?.count || undefined}>
              {!community || community.count === 0 ? (
                <Txt size="sm" color={Tw.color.mutedForeground}>
                  Personne n'a encore ajouté cette œuvre à sa liste publique.
                </Txt>
              ) : (
                <View style={styles.communityBody}>
                  {statusSum > 0 ? (
                    <View style={styles.stackSmall}>
                      <View style={styles.bar}>
                        {statusRows.map((r) => (
                          <View key={r.status} style={{ width: `${(r.n / statusSum) * 100}%`, backgroundColor: LIST_STATUS_BAR[r.status] }} />
                        ))}
                      </View>
                      <View style={styles.legend}>
                        {statusRows.map((r) => (
                          <View key={r.status} style={styles.inline}>
                            <View style={[styles.dot, { backgroundColor: LIST_STATUS_BAR[r.status] }]} />
                            <Txt size="xs" color={Tw.color.mutedForeground}>
                              <Txt size="xs" weight="semibold">
                                {r.n}
                              </Txt>{' '}
                              {STATUS_LABELS[r.status].toLowerCase()}
                            </Txt>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                  {community.recentFollowers?.length ? (
                    <View style={styles.stackSmall}>
                      <Txt size="xs" weight="medium" color={Tw.color.mutedForeground}>
                        Derniers à l'avoir ajoutée
                      </Txt>
                      <View style={styles.wrap}>
                        {community.recentFollowers.map((e) => (
                          <Pressable key={e.member.id} onPress={() => openMember(e.member.username)}>
                            <MemberAvatar member={e.member} size={36} />
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              )}
            </SectionCard>
          </View>
          ) : null}

          {similar.data?.items.length ? (
            <SectionCard title="Œuvres similaires" icon={Users}>
              <Txt size="xs" color={Tw.color.mutedForeground} style={styles.similarHint}>
                {similar.data.personalization === 'active' ? 'Choisis pour toi d’après ta liste et tes notes' : 'Des fiches proches par leurs genres, thèmes et univers'}
              </Txt>
              <MediaRail kind={kind} items={similar.data.items.slice(0, 12)} />
              {similar.data.personalization === 'locked' ? (
                <Txt size="xs" color={Tw.color.mutedForeground}>
                  Avec Ultinime, les recommandations suivent tes goûts.
                </Txt>
              ) : null}
            </SectionCard>
          ) : null}

          <SectionCard title="Tags">
            {tags.length ? (
              <View style={styles.tags}>
                <TagVotes kind={kind} mediaId={id} tags={tags} />
                <Pressable accessibilityRole="button" onPress={() => router.push(`/propose/${kind}/${id}` as Href)} style={styles.proposeTag}>
                  <Txt size="sm" weight="semibold" color={Tw.color.primary}>
                    + Proposer un tag
                  </Txt>
                </Pressable>
              </View>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => router.push(`/propose/${kind}/${id}` as Href)}>
                <Txt size="sm" color={Tw.color.mutedForeground}>
                  Aucun tag ·{' '}
                  <Txt size="sm" weight="semibold" color={Tw.color.primary}>
                    Proposer des tags
                  </Txt>
                </Txt>
              </Pressable>
            )}
          </SectionCard>

          {(news.data ?? []).length > 0 ? (
            <SectionCard title="Actualités" icon={Newspaper}>
              <NewsList articles={news.data!} onOpen={(url) => void WebBrowser.openBrowserAsync(url).catch(() => undefined)} />
            </SectionCard>
          ) : null}

          <MediaStatsSection kind={kind} id={id} onLayout={at('stats')} />
          <MediaActivitiesSection kind={kind} id={id} onLayout={at('activities')} />

        </SectionGrid>
      </ScrollView>
      {scrolled ? (
        <View pointerEvents="none" style={[styles.statusVeil, { height: insets.top }]} />
      ) : null}

      <RecommendSheet open={recommendOpen} onClose={() => setRecommendOpen(false)} kind={kind} mediaId={id} title={mediaTitle(data)} />
      <ReportSheet open={reportOpen} onClose={() => setReportOpen(false)} targetId={id} targetType={anime ? 'Anime' : 'Manga'} targetName={mediaTitle(data)} />

      <ManageEntry kind={kind} media={data} entry={entry} open={manageOpen} onClose={() => setManageOpen(false)} genres={genres.map((g) => g.name)} hideViewEntity />

      <BottomSheet open={tabsOpen} onClose={() => setTabsOpen(false)} title="Navigation">
        <View style={styles.tabList}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === 'general';
            return (
              <Pressable key={tab.id} onPress={() => goTab(tab)} style={[styles.tabItem, active && styles.tabItemSelected, tab.path ? { opacity: SOON_OPACITY } : null]}>
                <Icon size={20} color={active ? Selected.color : Tw.color.mutedForeground} />
                <Txt size="sm" weight="semibold" color={active ? Selected.color : Tw.color.mutedForeground} style={styles.flex}>
                  {tab.label}
                </Txt>
                {tab.path ? <Txt size="xs" color={Tw.color.mutedForeground}>Bientôt</Txt> : null}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </Page>
  );
}

function IconButton({ icon: Icon, label, onPress, soon }: Readonly<{ icon: LucideIcon; label: string; onPress: () => void; soon?: boolean }>) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={soon ? `${label} (bientôt disponible)` : label} onPress={onPress} style={[styles.iconButton, soon && { opacity: SOON_OPACITY }]}>
      <Icon size={16} color={Tw.color.foreground} />
    </Pressable>
  );
}

/** Mot d'une pastille précédé de son repère coloré : la couleur est sur l'icône, jamais sur le fond. */
function IconLabel({ icon, label }: Readonly<{ icon: React.ReactNode; label: string }>) {
  return (
    <View style={styles.inline}>
      {icon}
      <Txt size="xs" weight="medium">
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  italic: { fontStyle: 'italic' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tags: { gap: 12 },
  similarHint: { marginBottom: 8 },
  proposeTag: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  stack: { gap: 8 },
  stackSmall: { gap: 8 },
  content: { paddingBottom: 24 },
  topBack: { padding: 12, paddingTop: 48 },
  statusVeil: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: alpha(Tw.color.background, 0.9) },
  hero: { overflow: 'hidden', backgroundColor: Tw.color.muted, borderTopLeftRadius: Tw.radius.lg, borderTopRightRadius: Tw.radius.lg },
  heroBack: { position: 'absolute', top: 44, left: 12, zIndex: 2 },
  heroBody: { paddingHorizontal: ScreenGutter, paddingTop: 96, paddingBottom: 12, gap: 16 },
  heroBodyWide: { paddingHorizontal: 24 },
  heroColumn: { gap: 16 },
  // Écran large : affiche à gauche, titre et données à droite (règle L10).
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 24 },
  titleBlockWide: { flex: 1, minWidth: 0 },
  poster: {
    alignSelf: 'center',
    width: 208,
    aspectRatio: 2 / 3,
    borderRadius: Tw.radius.lg,
    overflow: 'hidden',
    backgroundColor: Tw.color.muted,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 12,
  },
  saga: { marginHorizontal: -16, paddingLeft: 16 },
  titleBlock: { gap: 12 },
  alias: { marginTop: 4 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  socialPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: alpha(Tw.color.primary, 0.2),
    backgroundColor: alpha(Tw.color.primary, 0.1),
    paddingVertical: 4,
    paddingLeft: 6,
    paddingRight: 14,
  },
  socialAvatars: { flexDirection: 'row' },
  avatarRing: { borderRadius: 999, borderWidth: 2, borderColor: Tw.color.background },
  avatar: { backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  adult: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  adultText: { textAlign: 'center' },
  missing: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, marginHorizontal: ScreenGutter, minHeight: 44 },
  secondary: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: ScreenGutter, paddingTop: 8 },
  secondaryButton: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 12, borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: Tw.color.border },
  actionBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: ScreenGutter, borderTopWidth: 1, borderBottomWidth: 1, borderColor: alpha(Tw.color.foreground, 0.05), marginTop: 8 },
  tabButton: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 12, borderRadius: Tw.radius.lg, backgroundColor: Tw.color.card },
  tabChevron: { marginLeft: 'auto' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Tw.radius.lg },
  sections: { paddingTop: 20, paddingHorizontal: ScreenGutter },
  sectionsWide: { paddingHorizontal: 24 },
  linkPill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: Tw.color.border },
  company: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: Tw.radius.md, backgroundColor: Tw.color.card },
  companyLogo: { width: 32, height: 32, borderRadius: Tw.radius.md, backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  companyType: { borderRadius: 999, backgroundColor: Tw.color.primary, paddingHorizontal: 8, paddingVertical: 2 },
  trailer: { width: '100%', aspectRatio: 16 / 9, borderRadius: Tw.radius.lg, overflow: 'hidden', backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center' },
  play: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(0, 0, 0, 0.7)', alignItems: 'center', justifyContent: 'center' },
  friendRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  friendWho: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  communityBody: { gap: 16 },
  bar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: Tw.color.muted },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  emptyTracks: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: Tw.radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: Tw.color.border, padding: 12 },
  tabList: { paddingBottom: 24, gap: 4 },
  tabItem: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 16, paddingVertical: 14 },
  tabItemSelected: { backgroundColor: Selected.backgroundColor, borderColor: Selected.borderColor },
});

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
