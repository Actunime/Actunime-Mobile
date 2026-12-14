import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ExternalLink, Newspaper, Play, Share2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, Share, StyleSheet, View } from 'react-native';

import { RouterBackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { CardAction } from '@/components/cards/card-action';
import { Pill, PRIMARY_PILL } from '@/components/media/detail-parts';
import { NewsTile } from '@/components/news/news-rail';
import { NewsByline, NewsReactions } from '@/components/news/news-reactions';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorState, Loading } from '@/components/states';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { YouTubePlayer } from '@/components/youtube-player';
import { ScreenGutter, Tw, alpha } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { api, type IListEntry } from '@/lib/api';
import { WEB_URL } from '@/lib/config';
import { NEWS_TYPE_LABELS, formatLongDate, kindOf, newsCover, youtubeId } from '@/lib/media';
import { rankNews } from '@/lib/news';
import { useMyEntries } from '@/lib/queries';

const openLink = (url: string) => void WebBrowser.openBrowserAsync(url).catch(() => undefined);

function useMyEntriesAll(): IListEntry[] {
  const animes = useMyEntries('Anime');
  const mangas = useMyEntries('Manga');
  return useMemo(() => [...(animes.data ?? []), ...(mangas.data ?? [])], [animes.data, mangas.data]);
}

/**
 * Une actualité (`/actualites/<id>` du site, E217) : visuel ou bande-annonce jouée sur place, titre, résumé, bouton vers
 * la fiche de l'œuvre, réactions, auteur et sources. Le lien partagé ouvre la même page sur le site.
 */
export function NewsArticleScreen({ id }: Readonly<{ id: string }>) {
  const { gutter } = useLayout();
  const article = useQuery({ queryKey: ['news', 'article', id], queryFn: () => api.getNewsArticle(id), staleTime: 5 * 60_000 });
  const entries = useMyEntriesAll();
  const [playing, setPlaying] = useState(false);

  if (article.isLoading) return <Loading />;
  if (article.error || !article.data) {
    return (
      <Screen>
        <View style={[styles.content, { paddingHorizontal: gutter }]}>
          <RouterBackButton fallback="/news" />
          <ErrorState error={article.error ?? new Error('Actualité introuvable')} onRetry={() => void article.refetch()} />
        </View>
      </Screen>
    );
  }

  const data = article.data;
  const [{ media, mediaTitle, inMyList }] = rankNews([data], entries);
  const visual = data.bannerUrl ?? newsCover(data);
  const videoId = youtubeId(data.trailerUrl);
  const published = formatLongDate(data.publishedAt);
  const share = () => void Share.share({ message: `${data.title} — ${WEB_URL}/actualites/${data.id}` }).catch(() => undefined);

  return (
    <Screen wide>
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: gutter }]}>
        <RouterBackButton fallback="/news" />

        {playing && videoId ? (
          <YouTubePlayer videoId={videoId} style={styles.media} />
        ) : (
          <View style={[styles.media, styles.visual]}>
            <Newspaper size={40} color={alpha(Tw.color.mutedForeground, 0.4)} />
            {visual ? <Image source={{ uri: visual }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
            {videoId ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Lire la bande-annonce" onPress={() => setPlaying(true)} style={styles.play}>
                <Play size={28} color={Tw.color.foreground} fill={Tw.color.foreground} />
              </Pressable>
            ) : null}
          </View>
        )}

        <View style={styles.meta}>
          <Pill label={NEWS_TYPE_LABELS[data.type] ?? data.type} {...PRIMARY_PILL} />
          {published ? (
            <Txt size="sm" color={Tw.color.mutedForeground}>
              {published}
            </Txt>
          ) : null}
        </View>

        <Txt size="2xl" weight="bold">
          {data.title}
        </Txt>

        {inMyList || mediaTitle ? (
          <View style={styles.meta}>
            {inMyList ? (
              <View style={styles.mine}>
                <View style={styles.dot} />
                <Txt size="sm" weight="medium" color={Tw.color.primary}>
                  Dans ta liste
                </Txt>
              </View>
            ) : null}
            {mediaTitle ? (
              <Txt size="sm" color={Tw.color.mutedForeground} style={styles.shrink}>
                {mediaTitle}
              </Txt>
            ) : null}
          </View>
        ) : null}

        {data.summary ? (
          <Txt size="base" leading={1.625}>
            {data.summary}
          </Txt>
        ) : null}

        <View style={styles.actions}>
          {media ? (
            <Button
              label="Voir la fiche"
              onPress={() => router.push({ pathname: '/media/[kind]/[id]', params: { kind: kindOf(media.mediaType), id: media.mediaId } })}
              style={styles.flex}
            />
          ) : null}
          <CardAction label="Partager" icon={Share2} onPress={share} variant="secondary" />
        </View>

        {data.activityId ? <NewsReactions activityId={data.activityId} /> : null}

        <View style={styles.divider} />
        <NewsByline article={data} />

        {data.sources.length > 0 ? (
          <View style={styles.sources}>
            <Txt size="xs" weight="semibold" upper tracking={0.6} color={Tw.color.mutedForeground}>
              Sources
            </Txt>
            {data.sources.map((source) => (
              <Pressable key={source.url} accessibilityRole="link" onPress={() => openLink(source.url)} style={styles.source}>
                <Txt size="sm" color={Tw.color.foreground} style={styles.shrink}>
                  {source.label}
                </Txt>
                <ExternalLink size={14} color={Tw.color.mutedForeground} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

/** Toutes les actualités (`/actualites` du site, E217), les plus récentes d'abord, celles de ma liste marquées. */
export function NewsListScreen() {
  const { gutter, tablet } = useLayout();
  const entries = useMyEntriesAll();
  const [playing, setPlaying] = useState<string | null>(null);
  const pages = useInfiniteQuery({
    queryKey: ['news', 'all'],
    queryFn: ({ pageParam }) => api.getNewsPage(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasNextPage ? last.page + 1 : undefined),
  });
  const items = useMemo(
    () => (pages.data?.pages ?? []).flatMap((page) => page.results).map((article) => rankNews([article], entries)[0]),
    [pages.data, entries],
  );
  const columns = tablet ? 2 : 1;

  return (
    <Screen wide>
      <FlatList
        key={columns}
        data={items}
        numColumns={columns}
        keyExtractor={(item) => item.article.id}
        columnWrapperStyle={columns > 1 ? styles.columns : undefined}
        contentContainerStyle={[styles.content, { paddingHorizontal: gutter }]}
        ListHeaderComponent={
          <View style={styles.header}>
            <RouterBackButton fallback="/" />
            <Txt size="2xl" weight="bold">
              Actualités
            </Txt>
            <Txt size="sm" color={Tw.color.mutedForeground}>
              Annonces, saisons, trailers et dates de sortie, les plus récentes d&apos;abord.
            </Txt>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.flex}>
            <NewsTile item={item} playing={playing === item.article.id} onPlay={() => setPlaying(item.article.id)} />
          </View>
        )}
        ListEmptyComponent={
          pages.isLoading ? <Loading /> : pages.error ? <ErrorState error={pages.error} onRetry={() => void pages.refetch()} /> : <EmptyState title="Aucune actualité pour le moment" />
        }
        ListFooterComponent={pages.isFetchingNextPage ? <ActivityIndicator color={Tw.color.mutedForeground} /> : null}
        onEndReached={() => pages.hasNextPage && !pages.isFetchingNextPage && void pages.fetchNextPage()}
        onEndReachedThreshold={0.6}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: ScreenGutter, gap: 16, paddingBottom: 32 },
  header: { gap: 8, marginBottom: 4 },
  columns: { gap: 16 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  media: { borderRadius: Tw.radius.xl, overflow: 'hidden' },
  visual: { aspectRatio: 16 / 9, width: '100%', backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 4,
    backgroundColor: alpha(Tw.color.background, 0.72),
    borderWidth: 1.5,
    borderColor: alpha(Tw.color.foreground, 0.55),
  },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Tw.color.primary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  divider: { height: 1, backgroundColor: Tw.color.border },
  sources: { gap: 2 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
});
