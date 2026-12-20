import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Button } from '@/components/button';
import { CardAction } from '@/components/cards/card-action';
import { Chip } from '@/components/chip';
import { Fold } from '@/components/fold';
import { MediaRail } from '@/components/media-rail';
import { MediaRow } from '@/components/media-row';
import { SectionGrid } from '@/components/media/detail-parts';
import { AuraAvatar } from '@/components/member/aura-avatar';
import { Poster } from '@/components/poster';
import { ReceivedRecommendations } from '@/components/recommendations/received-recommendations';
import { Screen } from '@/components/screen';
import { ErrorState } from '@/components/states';
import { EntrySlide } from '@/components/suivi/entry-slide';
import { NewsCarousel } from '@/components/news/news-carousel';
import { Pressable } from '@/components/tap';
import { usePalette } from '@/components/theme-context';
import { ThemedText } from '@/components/themed-text';
import { Txt } from '@/components/tw';
import { Colors, Floating, Radius, Selected, Spacing, Tw } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { parseDescribe } from '@/lib/activity-describe';
import { api, mediaId, type IListEntry } from '@/lib/api';
import { isDisplayableEntry } from '@/lib/entry-media';
import { kindOf, mediaTitle } from '@/lib/media';
import { timeAgo } from '@/lib/notifications';
import {
  useAllMyList,
  useFriendsFeed,
  useFriendsOnline,
  useMyEntries,
  usePatchEntry,
  useProgressionByDay,
  useTagInvitations,
  useTrending,
} from '@/lib/queries';
import { WEB_URL } from '@/lib/config';
import { readOf } from '@/lib/resume';
import {
  clampGoal,
  countThisWeek,
  countWeek,
  countdownLabel,
  dayLabel,
  DEFAULT_WEEKLY_GOAL,
  listTotals,
  pausedAnimes,
  releasedSince,
  shortDay,
  timeLabel,
  toWatchList,
  weekSchedule,
  type IScheduleItem,
  type IToWatch,
} from '@/lib/suivi';
import { useLastReads } from '@/lib/use-last-reads';

const LAST_VISIT_KEY = 'actunime.suivi.lastVisit';
/** Une visite commence après une heure sans ouvrir Mon suivi : changer d'onglet ne remet pas le compteur à zéro. */
const VISIT_GAP_MS = 60 * 60 * 1000;

/** Dernière visite de Mon suivi (celle d'avant la visite en cours), gardée sur l'appareil. */
function usePreviousVisit(): Date | null {
  const [previous, setPrevious] = useState<Date | null>(null);
  useEffect(() => {
    void (async () => {
      const now = Date.now();
      const raw = await AsyncStorage.getItem(LAST_VISIT_KEY).catch(() => null);
      const stored = raw ? JSON.parse(raw) as { previous: number | null; current: number } : null;
      if (!stored) {
        await AsyncStorage.setItem(LAST_VISIT_KEY, JSON.stringify({ previous: null, current: now })).catch(() => undefined);
        return;
      }
      const startsNewVisit = now - stored.current > VISIT_GAP_MS;
      const previousVisit = startsNewVisit ? stored.current : stored.previous;
      setPrevious(previousVisit ? new Date(previousVisit) : null);
      await AsyncStorage.setItem(LAST_VISIT_KEY, JSON.stringify({ previous: previousVisit, current: now })).catch(() => undefined);
    })();
  }, []);
  return previous;
}

function Section({ title, hint, right, children }: Readonly<{ title: string; hint?: string; right?: React.ReactNode; children: React.ReactNode }>) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={styles.flex}>
          <ThemedText type="subtitle">{title}</ThemedText>
          {hint ? (
            <ThemedText type="small" themeColor="textSecondary">
              {hint}
            </ThemedText>
          ) : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

function Tile({ value, label, hint, onPress }: Readonly<{ value: string | number; label: string; hint?: string; onPress?: () => void }>) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={styles.tile}>
      <ThemedText type="subtitle" style={styles.tileValue}>
        {value}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
        {label}
      </ThemedText>
      {hint ? (
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {hint}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

/** Ce que dit la carte d'une œuvre de « À voir » : depuis la visite, cette semaine, ou ce qui est disponible. */
function toWatchNote(item: IToWatch): string | undefined {
  const unit = item.kind === 'manga' ? 'chapitre' : 'épisode';
  if (item.fresh > 0) return `${plural(item.fresh, `${unit} sorti`)} depuis ta visite`;
  if (item.week > 0) return `${plural(item.week, `${unit} sorti`)} cette semaine`;
  return undefined;
}

function ScheduleRow({ item, now }: Readonly<{ item: IScheduleItem; now: Date }>) {
  const patch = usePatchEntry();
  const entry = item.entry;
  const released = item.at.getTime() <= now.getTime();
  const watched = !!entry && !!item.episode && (entry.episodesWatched ?? 0) >= item.episode;
  const planned = entry?.status === 'PLAN_TO_WATCH';
  const countdown = countdownLabel(item.at, now);
  const subtitle = [item.episode ? `Ép. ${item.episode}` : null, timeLabel(item.at), countdown].filter(Boolean).join(' · ');
  let right: React.ReactNode = null;
  if (planned) right = <Pill label="Prévu" />;
  else if (watched) right = <Pill label="Vu ✓" tone={Tw.color.success} />;
  else if (released && entry && item.episode && (entry.episodesWatched ?? 0) === item.episode - 1) {
    right = (
      <CardAction
        accessibilityLabel={`Marquer l'épisode ${item.episode} comme vu`}
        label="+1"
        size="small"
        onPress={() => patch.mutate({ entry, patch: { progress: item.episode } })}
      />
    );
  }
  return <MediaRow kind="anime" media={item.media} subtitle={subtitle} right={right} />;
}

function Pill({ label, tone = Tw.color.mutedForeground }: Readonly<{ label: string; tone?: string }>) {
  return (
    <View style={[styles.pill, { borderColor: tone }]}>
      <Txt size="xs" weight="semibold" color={tone}>
        {label}
      </Txt>
    </View>
  );
}

function WeeklyGoal({ done, goal }: Readonly<{ done: number; goal: number }>) {
  const client = useQueryClient();
  const change = (delta: number) => {
    const next = clampGoal(goal + delta);
    client.setQueryData(['me', 'profile'], (old: { options?: Record<string, unknown> } | undefined) => (old ? { ...old, options: { ...old.options, weeklyGoal: next } } : old));
    void api.setWeeklyGoal(next).finally(() => client.invalidateQueries({ queryKey: ['me', 'profile'] }));
  };
  const reached = done >= goal;
  return (
    <View style={styles.goal}>
      <View style={styles.goalHead}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
          Objectif de la semaine
        </ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Baisser l'objectif" onPress={() => change(-1)} hitSlop={8} style={styles.goalButton}>
          <Txt size="sm" weight="bold">−</Txt>
        </Pressable>
        <ThemedText type="smallBold">
          {done} / {goal}
        </ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Augmenter l'objectif" onPress={() => change(1)} hitSlop={8} style={styles.goalButton}>
          <Txt size="sm" weight="bold">+</Txt>
        </Pressable>
      </View>
      <View style={styles.goalTrack}>
        <View style={[styles.goalFill, { width: `${Math.min(100, (done / goal) * 100)}%`, backgroundColor: reached ? Tw.color.success : Colors.primary }]} />
      </View>
    </View>
  );
}

export default function SuiviScreen() {
  const palette = usePalette();
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDay, setSelectedDay] = useState(0);
  const [filter, setFilter] = useState<'all' | 'anime' | 'manga'>('all');
  const scroll = useRef<ScrollView>(null);
  const [weekY, setWeekY] = useState(0);
  const [toWatchY, setToWatchY] = useState(0);
  const reads = useLastReads();
  const since = usePreviousVisit();
  const { width: screenWidth } = useWindowDimensions();
  const { tablet, landscape, gutter } = useLayout();
  const patch = usePatchEntry();
  const me = useQuery({ queryKey: ['me', 'profile'], queryFn: () => api.getMyProfile(), staleTime: 60_000, retry: false });
  const progression = useProgressionByDay(me.data?.username);
  const tagInvitations = useTagInvitations();
  const friendsOnline = useFriendsOnline();
  const feed = useFriendsFeed();
  const trending = useTrending('anime', '7d', true);
  // Carrousel : une carte et le début de la suivante sur téléphone, plusieurs côte à côte sur tablette.
  const perPage = tablet ? (landscape ? 3 : 2) : 1;
  const contentWidth = Math.min(screenWidth, 1200) - gutter * 2;
  const slideWidth = Math.floor((contentWidth - Spacing.three * (perPage - 1)) / perPage - (perPage === 1 ? 24 : 0));
  const watching = useAllMyList('Anime', 'WATCHING');
  const planned = useAllMyList('Anime', 'PLAN_TO_WATCH');
  const reading = useAllMyList('Manga', 'READING');
  const animeList = useMyEntries('Anime');
  const mangaList = useMyEntries('Manga');
  const totals = useMemo(() => listTotals([...(animeList.data ?? []), ...(mangaList.data ?? [])]), [animeList.data, mangaList.data]);

  const now = useMemo(() => new Date(), [watching.dataUpdatedAt, reading.dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const inProgress = useMemo(() => [...(watching.data ?? []), ...(reading.data ?? [])].filter(isDisplayableEntry), [watching.data, reading.data]);
  const week = useMemo(() => weekSchedule([...(watching.data ?? []), ...(planned.data ?? [])], now), [watching.data, planned.data, now]);
  const toWatch = useMemo(() => toWatchList(inProgress, since, now), [inProgress, since, now]);
  const released = useMemo(() => releasedSince(watching.data ?? [], since, now), [watching.data, since, now]);
  const alerts = useMemo(() => pausedAnimes([...(watching.data ?? []), ...(planned.data ?? [])]), [watching.data, planned.data]);

  // « Continuer » : la dernière œuvre lue ou regardée dans le navigateur, sinon la dernière entamée.
  const hero = useMemo(() => {
    const withRead = inProgress
      .map((entry) => ({ entry, read: readOf(entry, reads) }))
      .filter((item) => item.read)
      .sort((a, b) => (b.read?.at ?? 0) - (a.read?.at ?? 0))[0];
    if (withRead) return withRead;
    const recent = [...inProgress].sort((a, b) => new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime())[0];
    return recent ? { entry: recent, read: undefined } : null;
  }, [inProgress, reads]);

  const shown = toWatch.filter((item) => item.entry.id !== hero?.entry.id && (filter === 'all' || item.kind === filter));
  const fresh = shown.filter((item) => !item.stale);
  const stale = shown.filter((item) => item.stale);
  const animeCount = toWatch.filter((item) => item.kind === 'anime').length;
  const mangaCount = toWatch.length - animeCount;

  const byDay = progression.data ?? {};
  const thisWeek = countWeek(byDay, 0, now);
  const lastWeek = countWeek(byDay, 1, now);
  const goal = clampGoal((me.data?.options as { weeklyGoal?: number } | undefined)?.weeklyGoal ?? DEFAULT_WEEKLY_GOAL);
  const todayCount = week[0]?.items.length ?? 0;

  const loading = watching.isPending || planned.isPending || reading.isPending;
  const error = watching.error ?? planned.error ?? reading.error;
  const empty = animeList.isSuccess && mangaList.isSuccess && totals.total === 0;

  const refresh = async () => {
    setRefreshing(true);
    await client.invalidateQueries();
    setRefreshing(false);
  };
  const day = week[selectedDay];

  const pause = (entry: IListEntry) => patch.mutate({ entry, patch: { status: 'ON_HOLD' } });

  const slides = (items: IToWatch[]) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={slideWidth + Spacing.three} decelerationRate="fast" contentContainerStyle={[styles.carousel, { paddingHorizontal: gutter }]} style={{ marginHorizontal: -gutter }}>
      {items.map((item) => (
        <View key={item.entry.id} style={{ width: slideWidth, gap: Spacing.two }}>
          <EntrySlide kind={item.kind} entry={item.entry} note={toWatchNote(item)} read={readOf(item.entry, reads)} width={slideWidth} />
          {item.stale ? <Button label="Mettre en pause" variant="outline" onPress={() => pause(item.entry)} /> : null}
        </View>
      ))}
    </ScrollView>
  );

  return (
    <Screen wide>
      <ScrollView
        ref={scroll}
        contentContainerStyle={[styles.content, { paddingHorizontal: gutter }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.primary} />}
      >
        <ThemedText type="title">Mon suivi</ThemedText>

        {loading ? (
          <ActivityIndicator color={Colors.primary} />
        ) : error ? (
          <ErrorState error={error} onRetry={() => void refresh()} />
        ) : empty ? (
          <View style={styles.card}>
            <ThemedText type="subtitle">Ta liste est vide</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Retrouve ici ce qui sort, ce qui t'attend et ta semaine.
            </ThemedText>
            <Button label="Importer ta liste" onPress={() => void Linking.openURL(`${WEB_URL}/settings/list`)} />
            <Button label="Explorer le catalogue" variant="outline" onPress={() => router.navigate('/search')} />
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <ThemedText type="small" themeColor="textSecondary">
                {dayLabel(now)}
              </ThemedText>
              <View style={styles.tiles}>
                <Tile
                  value={todayCount}
                  label="Aujourd'hui"
                  onPress={() => {
                    setSelectedDay(0);
                    scroll.current?.scrollTo({ y: weekY, animated: true });
                  }}
                />
                <Tile value={since ? released : '–'} label="Depuis ta visite" onPress={released > 0 ? () => scroll.current?.scrollTo({ y: toWatchY, animated: true }) : undefined} />
                <Tile value={progression.isSuccess ? thisWeek : '–'} label="Cette semaine" hint={progression.isSuccess ? `avant : ${lastWeek}` : undefined} />
              </View>
              {progression.isSuccess ? <WeeklyGoal done={countThisWeek(byDay, now)} goal={goal} /> : null}
            </View>

            {hero ? (
              <Section title="Continuer">
                <EntrySlide kind={kindOf(hero.entry.mediaType)} entry={hero.entry} read={hero.read} width={contentWidth} />
              </Section>
            ) : null}

            {alerts.length > 0 ? (
              <View style={styles.alerts}>
                {alerts.map((entry) => (
                  <Pressable key={entry.id} accessibilityRole="button" onPress={() => entry.media && router.push({ pathname: '/media/[kind]/[id]', params: { kind: 'anime', id: mediaId(entry.media) } })} style={styles.alert}>
                    <Txt size="sm" color={Tw.color.warning} numberOfLines={2}>
                      Diffusion en pause · {mediaTitle(entry.media)}
                    </Txt>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {toWatch.length > 0 ? (
              <View onLayout={(event) => setToWatchY(event.nativeEvent.layout.y)}>
                <Section title="À voir" hint={plural(toWatch.length, 'œuvre')}>
                  {animeCount > 0 && mangaCount > 0 ? (
                    <View style={styles.chips}>
                      <Chip label={`Tout · ${toWatch.length}`} active={filter === 'all'} onPress={() => setFilter('all')} />
                      <Chip label={`Animes · ${animeCount}`} active={filter === 'anime'} onPress={() => setFilter('anime')} />
                      <Chip label={`Mangas · ${mangaCount}`} active={filter === 'manga'} onPress={() => setFilter('manga')} />
                    </View>
                  ) : null}
                  {fresh.length > 0 ? slides(fresh) : null}
                  {stale.length > 0 ? (
                    <Fold title={`En attente depuis longtemps (${stale.length})`} defaultOpen={false}>
                      {slides(stale)}
                    </Fold>
                  ) : null}
                </Section>
              </View>
            ) : null}

            <SectionGrid columns={tablet && landscape ? 2 : 1} gap={Spacing.four}>
              <View onLayout={(event) => setWeekY(event.nativeEvent.layout.y)}>
                <Section title="Ma semaine" hint="Les animes de ma liste qui sortent cette semaine">
                  {/* Les sept jours tiennent sur la largeur : jamais de défilement horizontal pour un débordement. */}
                  <View style={styles.days}>
                    {week.map((entry, index) => (
                      <Pressable
                        key={entry.date.toISOString()}
                        accessibilityRole="button"
                        accessibilityState={{ selected: index === selectedDay }}
                        onPress={() => setSelectedDay(index)}
                        style={[styles.day, !palette.isDefault && { backgroundColor: palette.card }, index === selectedDay && styles.daySelected]}
                      >
                        <ThemedText type="small" style={index === selectedDay ? styles.daySelectedLabel : undefined} themeColor={index === selectedDay ? undefined : 'textSecondary'}>
                          {index === 0 ? 'Auj.' : shortDay(entry.date)}
                        </ThemedText>
                        <ThemedText type="smallBold" style={index === selectedDay ? styles.daySelectedText : undefined}>
                          {entry.date.getDate()}
                        </ThemedText>
                        <ThemedText type="small" style={index === selectedDay ? styles.daySelectedText : undefined} themeColor={index === selectedDay ? undefined : entry.items.length ? 'primary' : 'textSecondary'}>
                          {entry.items.length}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                  {day && day.items.length > 0 ? (
                    day.items.map((item) => <ScheduleRow key={mediaId(item.media)} item={item} now={now} />)
                  ) : (
                    <ThemedText type="small" themeColor="textSecondary">
                      Aucune sortie ce jour-là dans ta liste.
                    </ThemedText>
                  )}
                </Section>
              </View>

              <View style={styles.section}>
                <NewsCarousel viewport={scroll} />
                <ReceivedRecommendations />
                {tagInvitations.data && tagInvitations.data.items.length > 0 ? (
                  <Section title="Aide à décrire tes œuvres" hint="Tu les as terminées : propose leurs tags">
                    {tagInvitations.data.items.map((item) => (
                      <Pressable key={item.mediaId} accessibilityRole="button" onPress={() => router.push({ pathname: '/media/[kind]/[id]', params: { kind: kindOf(item.mediaType), id: item.mediaId } })} style={styles.invite}>
                        <Poster uri={item.coverImage} width={40} />
                        <Txt size="sm" weight="semibold" style={styles.flex} numberOfLines={2}>
                          {item.title}
                        </Txt>
                        <Txt size="sm" weight="semibold" color={Colors.primary}>
                          Proposer des tags
                        </Txt>
                      </Pressable>
                    ))}
                  </Section>
                ) : null}

                {(friendsOnline.data?.length ?? 0) > 0 || (feed.data?.results.length ?? 0) > 0 ? (
                  <Section title="Amis" right={<Pressable accessibilityRole="button" onPress={() => router.push('/communaute')} hitSlop={8}><Txt size="sm" weight="semibold" color={Colors.primary}>Voir tout</Txt></Pressable>}>
                    {friendsOnline.data && friendsOnline.data.length > 0 ? (
                      <View style={styles.online}>
                        {friendsOnline.data.slice(0, 8).map((friend) => (
                          <Pressable key={friend.memberId} accessibilityRole="button" accessibilityLabel={`${friend.displayName ?? friend.username}, en ligne`} onPress={() => router.push({ pathname: '/member/[username]', params: { username: friend.username } })} style={styles.onlineItem}>
                            <AuraAvatar uri={friend.avatarUrl ?? undefined} name={friend.displayName ?? friend.username} size={44} radius={22} signature={friend.signature ?? undefined} />
                            <Txt size="xs" numberOfLines={1}>
                              {friend.displayName ?? friend.username}
                            </Txt>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                    {(feed.data?.results ?? []).slice(0, 5).map((activity) => (
                      <View key={activity.id} style={styles.activity}>
                        <Txt size="sm">
                          {activity.author?.displayName ? <Txt size="sm" weight="semibold">{activity.author.displayName} </Txt> : null}
                          {parseDescribe(activity.describe || activity.action).map((segment, index) =>
                            segment.route ? (
                              <Txt key={index} size="sm" weight="semibold" color={Colors.primary} accessibilityRole="link" onPress={() => router.push(segment.route as Href)}>
                                {segment.text}
                              </Txt>
                            ) : (
                              segment.text
                            ),
                          )}
                        </Txt>
                        <Txt size="xs" color={Tw.color.mutedForeground}>
                          {timeAgo(activity.createdAt)}
                        </Txt>
                      </View>
                    ))}
                  </Section>
                ) : null}
              </View>
            </SectionGrid>

            {trending.data && trending.data.length > 0 ? (
              <Fold title="Découvrir · tendances de la semaine" defaultOpen={false}>
                <MediaRail kind="anime" items={trending.data.slice(0, 10)} />
              </Fold>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.three, gap: Spacing.four, paddingBottom: Spacing.five },
  flex: { flex: 1 },
  section: { gap: Spacing.three },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  card: { ...Floating, overflow: 'hidden', padding: Spacing.three, gap: Spacing.three },
  tiles: { flexDirection: 'row', gap: Spacing.two },
  tile: { flex: 1, minWidth: 0, padding: Spacing.two, borderRadius: Radius.medium, backgroundColor: 'rgba(255, 255, 255, 0.04)' },
  tileValue: { fontSize: 26, lineHeight: 30 },
  goal: { gap: Spacing.two },
  goalHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  goalButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.06)' },
  goalTrack: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  goalFill: { height: '100%', borderRadius: 3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  alerts: { gap: Spacing.two },
  alert: { ...Floating, padding: Spacing.three, borderRadius: Radius.medium },
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, minWidth: 0, paddingVertical: Spacing.two, alignItems: 'center', gap: 2, ...Floating, borderRadius: Radius.medium, borderWidth: 1, borderColor: 'transparent' },
  daySelectedLabel: { color: Selected.color, fontWeight: '600' },
  daySelectedText: { color: Selected.color },
  daySelected: { backgroundColor: Selected.backgroundColor, borderColor: Selected.borderColor },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.two, paddingVertical: 2 },
  invite: { ...Floating, flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.two, borderRadius: Radius.medium },
  online: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  onlineItem: { width: 56, alignItems: 'center', gap: 4 },
  activity: { gap: 2, paddingVertical: Spacing.one },
  carousel: { gap: Spacing.three, paddingHorizontal: Spacing.three },
});

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
