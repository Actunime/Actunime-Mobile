import {
  ActivityReactionArray,
  ActivityReactionObj,
  type IActivity,
  type IActivityLikeResult,
} from "@actunime/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Newspaper,
  Play,
  SmilePlus,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { AuraAvatar } from "@/components/member/aura-avatar";
import { Pressable } from "@/components/tap";
import { Txt } from "@/components/tw";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Selected, Tw, alpha } from "@/constants/theme";
import { api, type INewsArticle } from "@/lib/api";
import { NEWS_TYPE_LABELS, kindOf, newsCover } from "@/lib/media";
import { rankNews } from "@/lib/news";
import { timeAgo } from "@/lib/notifications";
import { useMyEntries } from "@/lib/queries";

const NEWS_LIMIT = 12;
const SLIDE_DURATION_MS = 8_000;
const NEWS_ANONYMOUS_AUTHOR = "Rédaction Actunime";

type IReaction = (typeof ActivityReactionArray)[number];

const openLink = (url: string) =>
  void WebBrowser.openBrowserAsync(url).catch(() => undefined);

function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => subscription.remove();
  }, []);
  return reduced;
}

/**
 * Carte « Actualités » de Mon suivi (`NewsCarouselCard` du site, E199) : une actu à la fois, flèches et défilement
 * automatique, celles des œuvres de ma liste d'abord. Le visuel et le titre ouvrent la fiche de l'œuvre liée ;
 * l'auteur, les réactions, le trailer et les sources suivent (E200).
 */
export function NewsCard() {
  const news = useQuery({
    queryKey: ["news", "latest", NEWS_LIMIT],
    queryFn: () => api.getLatestNews(NEWS_LIMIT),
    staleTime: 5 * 60_000,
  });
  const animes = useMyEntries("Anime");
  const mangas = useMyEntries("Manga");
  const items = useMemo(
    () =>
      rankNews(news.data ?? [], [
        ...(animes.data ?? []),
        ...(mangas.data ?? []),
      ]),
    [news.data, animes.data, mangas.data],
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReduceMotion();

  const count = items.length;
  const safeIndex = count > 0 ? index % count : 0;
  const go = (delta: number) => {
    setPaused(true);
    setIndex((i) => (((i + delta) % count) + count) % count);
  };

  const autoplay = count > 1 && !paused && !reduceMotion;
  useEffect(() => {
    if (!autoplay) return;
    const timer = setTimeout(
      () => setIndex((i) => (i + 1) % count),
      SLIDE_DURATION_MS,
    );
    return () => clearTimeout(timer);
  }, [autoplay, count, safeIndex]);

  if (news.isLoading) return <View style={[styles.card, styles.loading]} />;
  if (count === 0) return null;

  const { article, media, mediaTitle, inMyList } = items[safeIndex];
  const visual = article.bannerUrl ?? newsCover(article);
  const when = article.publishedAt ? timeAgo(article.publishedAt) : null;
  const openMedia = media
    ? () =>
        router.push({
          pathname: "/media/[kind]/[id]",
          params: { kind: kindOf(media.mediaType), id: media.mediaId },
        })
    : undefined;

  return (
    <View style={styles.card} accessibilityLabel="Actualités">
      <View style={styles.head}>
        <View style={styles.title}>
          <Newspaper size={16} color={Tw.color.primary} />
          <Txt size="sm" weight="semibold">
            Actualités
          </Txt>
        </View>
        {count > 1 ? (
          <View style={styles.nav}>
            <Txt
              size="xs"
              tabular
              color={Tw.color.mutedForeground}
              accessibilityLiveRegion="polite"
            >
              {safeIndex + 1} / {count}
            </Txt>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Actualité précédente"
              onPress={() => go(-1)}
              style={styles.arrow}
            >
              <ChevronLeft size={18} color={Tw.color.mutedForeground} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Actualité suivante"
              onPress={() => go(1)}
              style={styles.arrow}
            >
              <ChevronRight size={18} color={Tw.color.mutedForeground} />
            </Pressable>
          </View>
        ) : null}
      </View>

      <View key={article.id}>
        <Pressable
          accessibilityRole={openMedia ? "link" : undefined}
          disabled={!openMedia}
          onPress={openMedia}
        >
          <View style={styles.visual}>
            <Newspaper size={32} color={alpha(Tw.color.mutedForeground, 0.4)} />
            {visual ? (
              <Image
                source={{ uri: visual }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={200}
              />
            ) : null}
            <View style={styles.type}>
              <Txt
                size="11"
                weight="semibold"
                upper
                tracking={0.6}
                color={Tw.color.primary}
              >
                {NEWS_TYPE_LABELS[article.type] ?? article.type}
              </Txt>
            </View>
          </View>
          <Txt
            size="base"
            weight="semibold"
            numberOfLines={2}
            style={styles.articleTitle}
          >
            {article.title}
          </Txt>
        </Pressable>

        <View style={styles.meta}>
          {inMyList ? (
            <View style={styles.mine}>
              <View style={styles.dot} />
              <Txt size="xs" weight="medium" color={Tw.color.primary}>
                Dans ta liste
              </Txt>
            </View>
          ) : null}
          {mediaTitle ? (
            <Txt
              size="xs"
              color={Tw.color.mutedForeground}
              numberOfLines={1}
              style={styles.shrink}
            >
              {mediaTitle}
            </Txt>
          ) : null}
          {when ? (
            <Txt size="xs" color={Tw.color.mutedForeground}>
              · {when}
            </Txt>
          ) : null}
        </View>

        {article.activityId ? (
          <NewsReactions
            activityId={article.activityId}
            byline={<NewsByline article={article} />}
          />
        ) : (
          <View style={styles.social}>
            <NewsByline article={article} />
          </View>
        )}

        {article.trailerUrl || article.sources.length > 0 ? (
          <View style={styles.links}>
            {article.trailerUrl ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => openLink(article.trailerUrl!)}
                style={styles.link}
              >
                <Play size={12} color={Tw.color.primary} />
                <Txt size="xs" color={Tw.color.primary}>
                  Trailer
                </Txt>
              </Pressable>
            ) : null}
            {article.sources.slice(0, 2).map((source) => (
              <Pressable
                key={source.url}
                accessibilityRole="link"
                onPress={() => openLink(source.url)}
                style={styles.link}
              >
                <Txt size="xs" color={Tw.color.mutedForeground}>
                  {source.label}
                </Txt>
                <ExternalLink size={12} color={Tw.color.mutedForeground} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {count > 1 ? (
        <View
          style={styles.dots}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {items.map((item, i) => (
            <View
              key={item.article.id}
              style={[styles.page, i === safeIndex ? styles.pageOn : null]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Signature d'une actu (`NewsByline` du site) : l'auteur et son avatar, vers son profil ; sinon la rédaction. */
function NewsByline({ article }: Readonly<{ article: INewsArticle }>) {
  const author = article.author;
  if (!author?.username) {
    return (
      <Txt size="xs" color={Tw.color.mutedForeground}>
        {NEWS_ANONYMOUS_AUTHOR}
      </Txt>
    );
  }
  const name = author.displayName || author.username;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Par ${name}`}
      onPress={() =>
        router.push({
          pathname: "/member/[username]",
          params: { username: author.username },
        })
      }
      style={styles.byline}
    >
      <Txt size="xs" color={Tw.color.mutedForeground}>
        Par
      </Txt>
      <AuraAvatar
        uri={author.avatarUrl}
        name={name}
        size={20}
        radius={10}
        signature={author.signature}
      />
      <Txt size="xs" weight="medium" numberOfLines={1} style={styles.shrink}>
        {name}
      </Txt>
    </Pressable>
  );
}

const activityKey = (id: string) => ["activity", id] as const;

function applyResult(
  activity: IActivity,
  result: IActivityLikeResult,
): IActivity {
  return {
    ...activity,
    likesCount: result.likesCount,
    reactionCounts: result.reactionCounts ?? activity.reactionCounts,
    viewerReaction: result.reaction ?? null,
    viewerHasLiked: result.liked,
  };
}

/**
 * Réactions d'une actu (`ActivityReactions` du site) : ❤️ 🔥 😂 😮 😢 avec leurs compteurs, ma réaction en évidence,
 * un bouton pour réagir et la liste de qui a réagi. Choisir sa propre réaction la retire.
 */
function NewsReactions({
  activityId,
  byline,
}: Readonly<{ activityId: string; byline: React.ReactNode }>) {
  const queryClient = useQueryClient();
  const activity = useQuery({
    queryKey: activityKey(activityId),
    queryFn: () => api.getActivity(activityId),
    staleTime: 60_000,
  });
  const [picking, setPicking] = useState(false);
  const [likersOpen, setLikersOpen] = useState(false);
  const [pending, setPending] = useState(false);

  if (!activity.data) return <View style={styles.social}>{byline}</View>;
  const data = activity.data;
  const likesCount = data.likesCount ?? 0;
  const viewerReaction =
    data.viewerReaction ?? (data.viewerHasLiked ? "LIKE" : null);
  const entries = (
    Object.entries(
      data.reactionCounts ?? (likesCount > 0 ? { LIKE: likesCount } : {}),
    ) as [IReaction, number][]
  )
    .filter(([reaction, n]) => n > 0 && reaction in ActivityReactionObj)
    .sort((a, b) => b[1] - a[1]);

  const choose = async (reaction: IReaction) => {
    if (pending) return;
    setPicking(false);
    setPending(true);
    try {
      const result =
        reaction === viewerReaction
          ? await api.removeActivityReaction(activityId)
          : await api.reactToActivity(activityId, reaction);
      queryClient.setQueryData<IActivity>(activityKey(activityId), (old) =>
        old ? applyResult(old, result) : old,
      );
      void queryClient.invalidateQueries({ queryKey: activityKey(activityId) });
    } catch {
      void queryClient.invalidateQueries({ queryKey: activityKey(activityId) });
    } finally {
      setPending(false);
    }
  };

  const likers = data.recentLikers ?? [];

  return (
    <View style={styles.reactions}>
      <View style={styles.social}>
        {byline}
        <View style={styles.reactionRow}>
          {likers.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voir qui a réagi à cette actualité"
              onPress={() => setLikersOpen(true)}
              style={styles.stack}
            >
              {likers.slice(0, 3).map((member, i) => (
                <AuraAvatar
                  key={member.id}
                  uri={member.avatarUrl}
                  name={member.displayName || member.username}
                  size={20}
                  radius={10}
                  style={i > 0 ? styles.stacked : undefined}
                />
              ))}
            </Pressable>
          ) : null}
          {entries.map(([reaction, n]) => {
            const mine = viewerReaction === reaction;
            return (
              <Pressable
                key={reaction}
                accessibilityRole="button"
                accessibilityState={{ selected: mine }}
                accessibilityLabel={`${ActivityReactionObj[reaction].label} : ${n}${mine ? " (ma réaction)" : ""}`}
                onPress={() => void choose(reaction)}
                style={[styles.chip, mine ? styles.chipMine : null]}
              >
                <Txt size="sm">{ActivityReactionObj[reaction].emoji}</Txt>
                <Txt
                  size="xs"
                  tabular
                  color={mine ? Selected.color : Tw.color.mutedForeground}
                >
                  {n}
                </Txt>
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              viewerReaction ? "Changer ma réaction" : "Réagir"
            }
            accessibilityState={{ expanded: picking }}
            onPress={() => setPicking((open) => !open)}
            style={styles.react}
          >
            {pending ? (
              <ActivityIndicator
                size="small"
                color={Tw.color.mutedForeground}
              />
            ) : (
              <SmilePlus size={18} color={Tw.color.mutedForeground} />
            )}
          </Pressable>
        </View>
      </View>
      {picking ? (
        <View style={styles.picker}>
          {ActivityReactionArray.map((reaction) => {
            const selected = viewerReaction === reaction;
            return (
              <Pressable
                key={reaction}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={
                  selected
                    ? `Retirer : ${ActivityReactionObj[reaction].label}`
                    : ActivityReactionObj[reaction].label
                }
                onPress={() => void choose(reaction)}
                style={[styles.pick, selected ? styles.pickOn : null]}
              >
                <Txt size="xl">{ActivityReactionObj[reaction].emoji}</Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <ReactionsSheet
        activityId={activityId}
        open={likersOpen}
        onClose={() => setLikersOpen(false)}
      />
    </View>
  );
}

/** Qui a réagi à l'actu (`ActivityLikesDialog` du site), chaque membre vers son profil. */
function ReactionsSheet({
  activityId,
  open,
  onClose,
}: Readonly<{ activityId: string; open: boolean; onClose: () => void }>) {
  const likes = useQuery({
    queryKey: ["activity", activityId, "likes"],
    queryFn: () => api.getActivityReactions(activityId),
    enabled: open,
  });
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Réactions à cette actualité"
    >
      {likes.isLoading ? (
        <ActivityIndicator color={Tw.color.mutedForeground} />
      ) : (
        <ScrollView contentContainerStyle={styles.likers}>
          {(likes.data?.results ?? []).map((like) => {
            const member = like.member;
            if (!member) return null;
            const name = member.displayName || member.username;
            return (
              <Pressable
                key={like.id}
                accessibilityRole="link"
                onPress={() => {
                  onClose();
                  router.push({
                    pathname: "/member/[username]",
                    params: { username: member.username },
                  });
                }}
                style={styles.liker}
              >
                <AuraAvatar
                  uri={member.avatarUrl}
                  name={name}
                  size={36}
                  radius={18}
                  signature={member.signature}
                />
                <Txt
                  size="sm"
                  weight="medium"
                  numberOfLines={1}
                  style={styles.shrink}
                >
                  {name}
                </Txt>
                <Txt size="lg">
                  {
                    ActivityReactionObj[(like.reaction ?? "LIKE") as IReaction]
                      .emoji
                  }
                </Txt>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: alpha(Tw.color.card, 0.5),
    borderRadius: Tw.radius.xl,
    borderWidth: 1,
    borderColor: Tw.color.border,
    padding: 16,
    gap: 12,
  },
  loading: { height: 288 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: { flexDirection: "row", alignItems: "center", gap: 8 },
  nav: { flexDirection: "row", alignItems: "center", gap: 2 },
  arrow: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Tw.radius.md,
  },
  visual: {
    aspectRatio: 16 / 9,
    width: "100%",
    overflow: "hidden",
    borderRadius: Tw.radius.lg,
    backgroundColor: Tw.color.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  type: {
    position: "absolute",
    left: 8,
    top: 8,
    borderRadius: 999,
    backgroundColor: alpha(Tw.color.background, 0.85),
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  articleTitle: { marginTop: 10 },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 4,
    marginTop: 6,
  },
  mine: { flexDirection: "row", alignItems: "center", gap: 4 },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Tw.color.primary,
  },
  shrink: { flexShrink: 1 },
  social: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  byline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    flexShrink: 1,
  },
  reactions: { gap: 6 },
  reactionRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  stack: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    paddingHorizontal: 4,
  },
  stacked: { marginLeft: -6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Tw.color.border,
    paddingHorizontal: 8,
    minHeight: 32,
  },
  chipMine: {
    borderColor: Selected.borderColor,
    backgroundColor: Selected.backgroundColor,
  },
  react: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  picker: {
    alignSelf: "flex-end",
    flexDirection: "row",
    gap: 4,
    padding: 6,
    borderRadius: Tw.radius.lg,
    borderWidth: 1,
    borderColor: Tw.color.border,
    backgroundColor: Tw.color.card,
  },
  pick: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Tw.radius.md,
  },
  pickOn: {
    backgroundColor: Selected.backgroundColor,
    borderWidth: 1,
    borderColor: Selected.borderColor,
  },
  links: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 2 },
  link: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 4 },
  page: {
    height: 4,
    width: 6,
    borderRadius: 2,
    backgroundColor: alpha(Tw.color.mutedForeground, 0.3),
  },
  pageOn: { width: 16, backgroundColor: Tw.color.primary },
  likers: { gap: 4, paddingBottom: 16 },
  liker: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 },
});
