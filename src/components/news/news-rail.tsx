import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ChevronRight, Newspaper, Play } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { ReactionSummary } from '@/components/news/news-reactions';
import { Pressable } from '@/components/tap';
import { ThemedText } from '@/components/themed-text';
import { Txt } from '@/components/tw';
import { YouTubePlayer } from '@/components/youtube-player';
import { Tw, alpha } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { api } from '@/lib/api';
import { NEWS_TYPE_LABELS, newsCover, youtubeId } from '@/lib/media';
import { rankNews, type IRankedNews } from '@/lib/news';
import { timeAgo } from '@/lib/notifications';
import { useMyEntries } from '@/lib/queries';

const NEWS_LIMIT = 12;
const GAP = 12;
/** Le bas de l'image fonce vers le fond de la carte : le titre posé dessus reste lisible sur toute image. */
const SHADE = `linear-gradient(180deg, ${alpha(Tw.color.background, 0)} 30%, ${alpha(Tw.color.background, 0.95)} 100%)`;

const openNews = (id: string) => router.push({ pathname: '/news/[id]', params: { id } });

/** Les actus du rail, celles des œuvres de ma liste d'abord (partagé avec l'écran de toutes les actus). */
export function useRankedNews(limit = NEWS_LIMIT) {
  const news = useQuery({ queryKey: ['news', 'latest', limit], queryFn: () => api.getLatestNews(limit), staleTime: 5 * 60_000 });
  const animes = useMyEntries('Anime');
  const mangas = useMyEntries('Manga');
  const items = useMemo(() => rankNews(news.data ?? [], [...(animes.data ?? []), ...(mangas.data ?? [])]), [news.data, animes.data, mangas.data]);
  return { ...news, items };
}

/**
 * Actualités de Mon suivi (E217, maquette A choisie par le PO) : un rail qu'on glisse du doigt, la carte suivante
 * dépasse au bord. Rien ne défile tout seul. ▶ joue la bande-annonce dans la carte ; le reste de la carte ouvre l'actu.
 */
export function NewsRail() {
  const { items, isLoading } = useRankedNews();
  const [playing, setPlaying] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const { tablet } = useLayout();
  const cardWidth = Math.round(tablet ? Math.min(360, width * 0.4) : (width - 32) * 0.82);

  if (isLoading) return <View style={[styles.placeholder, { width: cardWidth }]} />;
  if (items.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <View style={styles.title}>
          <Newspaper size={20} color={Tw.color.primary} />
          <ThemedText type="subtitle">Actualités</ThemedText>
        </View>
        <Pressable accessibilityRole="link" onPress={() => router.push('/news')} hitSlop={8} style={styles.all}>
          <Txt size="sm" weight="semibold" color={Tw.color.primary}>
            Tout voir
          </Txt>
          <ChevronRight size={16} color={Tw.color.primary} />
        </Pressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + GAP}
        decelerationRate="fast"
        style={styles.bleed}
        contentContainerStyle={styles.rail}
        accessibilityLabel="Actualités, à faire glisser"
      >
        {items.map((item) => (
          <NewsTile
            key={item.article.id}
            item={item}
            width={cardWidth}
            playing={playing === item.article.id}
            onPlay={() => setPlaying(item.article.id)}
          />
        ))}
        <Pressable accessibilityRole="link" onPress={() => router.push('/news')} style={[styles.card, styles.more, { width: Math.round(cardWidth * 0.6) }]}>
          <Newspaper size={28} color={Tw.color.primary} />
          <Txt size="sm" weight="semibold" style={styles.center}>
            Toutes les actualités
          </Txt>
        </Pressable>
      </ScrollView>
    </View>
  );
}

/** Une carte du rail : visuel et titre posé dessus, ▶ si l'actu a une bande-annonce, puis « Dans ta liste », la date et les réactions. */
export function NewsTile({ item, width, playing, onPlay }: Readonly<{ item: IRankedNews; width?: number; playing: boolean; onPlay: () => void }>) {
  const { article, mediaTitle, inMyList } = item;
  const visual = article.bannerUrl ?? newsCover(article);
  const videoId = youtubeId(article.trailerUrl);
  const when = article.publishedAt ? timeAgo(article.publishedAt) : null;

  return (
    <Pressable accessibilityRole="link" accessibilityLabel={article.title} onPress={() => openNews(article.id)} style={[styles.card, width ? { width } : null]}>
      {playing && videoId ? (
        <YouTubePlayer videoId={videoId} style={styles.player} />
      ) : (
        <View style={styles.visual}>
          <Newspaper size={32} color={alpha(Tw.color.mutedForeground, 0.4)} />
          {visual ? <Image source={{ uri: visual }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
          <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: SHADE }]} />
          <View style={styles.badge}>
            <Txt size="11" weight="semibold" upper tracking={0.6} color={Tw.color.primary}>
              {NEWS_TYPE_LABELS[article.type] ?? article.type}
            </Txt>
          </View>
          {videoId ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Lire la bande-annonce : ${article.title}`} onPress={onPlay} style={styles.play} hitSlop={8}>
              <Play size={22} color={Tw.color.foreground} fill={Tw.color.foreground} />
            </Pressable>
          ) : null}
          <Txt size="base" weight="semibold" numberOfLines={2} style={styles.overTitle}>
            {article.title}
          </Txt>
        </View>
      )}
      <View style={styles.foot}>
        <View style={styles.meta}>
          {playing ? (
            <Txt size="xs" weight="semibold" numberOfLines={1} style={styles.shrink}>
              {article.title}
            </Txt>
          ) : (
            <>
              {inMyList ? (
                <View style={styles.mine}>
                  <View style={styles.dot} />
                  <Txt size="xs" weight="medium" color={Tw.color.primary}>
                    Dans ta liste
                  </Txt>
                </View>
              ) : mediaTitle ? (
                <Txt size="xs" color={Tw.color.mutedForeground} numberOfLines={1} style={styles.shrink}>
                  {mediaTitle}
                </Txt>
              ) : null}
              {when ? (
                <Txt size="xs" color={Tw.color.mutedForeground}>
                  {inMyList || mediaTitle ? '· ' : ''}
                  {when}
                </Txt>
              ) : null}
            </>
          )}
        </View>
        <ReactionSummary activityId={article.activityId} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  all: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  bleed: { marginHorizontal: -16 },
  rail: { paddingHorizontal: 16, gap: GAP },
  placeholder: { aspectRatio: 16 / 13, borderRadius: Tw.radius.xl, backgroundColor: Tw.color.card },
  card: { borderRadius: Tw.radius.xl, overflow: 'hidden', backgroundColor: Tw.color.card, borderWidth: 1, borderColor: Tw.color.border },
  more: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16 },
  center: { textAlign: 'center' },
  player: { aspectRatio: 16 / 10 },
  visual: { aspectRatio: 16 / 10, width: '100%', backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', left: 10, top: 10, borderRadius: 999, backgroundColor: alpha(Tw.color.background, 0.85), paddingHorizontal: 8, paddingVertical: 2 },
  play: {
    position: 'absolute',
    top: '38%',
    alignSelf: 'center',
    width: 52,
    height: 52,
    marginTop: -26,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
    backgroundColor: alpha(Tw.color.background, 0.72),
    borderWidth: 1.5,
    borderColor: alpha(Tw.color.foreground, 0.55),
  },
  overTitle: { position: 'absolute', left: 12, right: 12, bottom: 10 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingVertical: 10, minHeight: 40 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Tw.color.primary },
  shrink: { flexShrink: 1 },
});
