import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Newspaper } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ReactionSummary } from '@/components/news/news-reactions';
import { PlayButton } from '@/components/play-button';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { YouTubePlayer } from '@/components/youtube-player';
import { Tw, alpha } from '@/constants/theme';
import { NEWS_TYPE_LABELS, newsCover, youtubeId } from '@/lib/media';
import type { IRankedNews } from '@/lib/news';
import { timeAgo } from '@/lib/notifications';

/** Le bas de l'image fonce vers le fond de la carte : le titre posé dessus reste lisible sur toute image. */
const SHADE = `linear-gradient(180deg, ${alpha(Tw.color.background, 0)} 30%, ${alpha(Tw.color.background, 0.95)} 100%)`;

const openNews = (id: string) => router.push({ pathname: '/news/[id]', params: { id } });

interface INewsTileProps {
  item: IRankedNews;
  playing: boolean;
  onPlay: () => void;
  /** Largeur sur hauteur du visuel (16/10 par défaut). */
  ratio?: number;
  style?: StyleProp<ViewStyle>;
}

/** Carte d'une actu : visuel et titre posé dessus, ▶ si l'actu a une bande-annonce, puis « Dans ta liste », la date et les réactions. Toucher la carte ouvre l'actu. */
export function NewsTile({ item, playing, onPlay, ratio = 16 / 10, style }: Readonly<INewsTileProps>) {
  const { article, mediaTitle, inMyList } = item;
  const visual = article.bannerUrl ?? newsCover(article);
  const videoId = youtubeId(article.trailerUrl);
  const when = article.publishedAt ? timeAgo(article.publishedAt) : null;

  return (
    <Pressable accessibilityRole="link" accessibilityLabel={article.title} onPress={() => openNews(article.id)} style={[styles.card, style]}>
      {playing && videoId ? (
        <YouTubePlayer videoId={videoId} style={{ aspectRatio: ratio }} />
      ) : (
        <View style={[styles.visual, { aspectRatio: ratio }]}>
          <Newspaper size={32} color={alpha(Tw.color.mutedForeground, 0.4)} />
          {visual ? <Image source={{ uri: visual }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
          <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: SHADE }]} />
          <View style={styles.badge}>
            <Txt size="11" weight="semibold" upper tracking={0.6} color={Tw.color.primary}>
              {NEWS_TYPE_LABELS[article.type] ?? article.type}
            </Txt>
          </View>
          {videoId ? <PlayButton label={`Lire la bande-annonce : ${article.title}`} onPress={onPlay} /> : null}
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
                <Txt size="xs" color={Tw.color.mutedForeground} numberOfLines={1} style={styles.when}>
                  {inMyList || mediaTitle ? `· ${when}` : when}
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
  card: { borderRadius: Tw.radius.xl, overflow: 'hidden', backgroundColor: Tw.color.card, borderWidth: 1, borderColor: Tw.color.border },
  visual: { width: '100%', backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', left: 10, top: 10, borderRadius: 999, backgroundColor: alpha(Tw.color.background, 0.85), paddingHorizontal: 8, paddingVertical: 2 },
  overTitle: { position: 'absolute', left: 12, right: 12, bottom: 10 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingVertical: 10, minHeight: 40 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Tw.color.primary },
  shrink: { flexShrink: 1 },
  when: { flexShrink: 0 },
});
