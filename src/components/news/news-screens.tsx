import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ExternalLink, Newspaper, Share2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, Share, StyleSheet, View } from 'react-native';

import { RouterBackButton } from '@/components/back-button';
import { CardAction } from '@/components/cards/card-action';
import { CardListButton, MediaRowCard } from '@/components/cards/media-cards';
import { ManageEntry } from '@/components/list/manage-entry';
import { openMedia } from '@/components/media-row';
import { Pill, PRIMARY_PILL } from '@/components/media/detail-parts';
import { NewsTile } from '@/components/news/news-rail';
import { NewsByline, NewsReactions } from '@/components/news/news-reactions';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorState, Loading } from '@/components/states';
import { PlayButton } from '@/components/play-button';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { YouTubePlayer } from '@/components/youtube-player';
import { ScreenGutter, Tw, alpha } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import { api, mediaId as idOf, type IListEntry, type IMedia, type INewsArticle } from '@/lib/api';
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
  const [{ inMyList }] = rankNews([data], entries);
  const visual = data.bannerUrl ?? newsCover(data);
  const videoId = youtubeId(data.trailerUrl);
  const published = formatLongDate(data.publishedAt);
  const share = () => void Share.share({ message: `${data.title} — ${WEB_URL}/actualites/${data.id}` }).catch(() => undefined);

  return (
    <Screen wide>
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: gutter }]}>
        <View style={styles.top}>
          <RouterBackButton fallback="/news" />
          <CardAction label="Partager" icon={Share2} onPress={share} variant="secondary" size="small" />
        </View>

        {playing && videoId ? (
          <YouTubePlayer videoId={videoId} style={styles.media} />
        ) : (
          <View style={[styles.media, styles.visual]}>
            <Newspaper size={40} color={alpha(Tw.color.mutedForeground, 0.4)} />
            {visual ? <Image source={{ uri: visual }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
            {videoId ? <PlayButton label="Lire la bande-annonce" onPress={() => setPlaying(true)} /> : null}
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

        {inMyList ? (
          <View style={styles.mine}>
            <View style={styles.dot} />
            <Txt size="sm" weight="medium" color={Tw.color.primary}>
              Dans ta liste
            </Txt>
          </View>
        ) : null}

        {data.summary ? (
          <Txt size="base" leading={1.625}>
            {data.summary}
          </Txt>
        ) : null}

        <RelatedMedia related={data.relatedMedia} entries={entries} />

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

/**
 * Les œuvres dont parle l'actu, chacune en carte comme dans la recherche : la carte ouvre la fiche, « Ajouter » ou
 * le statut ouvre le tiroir de ma liste (PO, 2026-12-14 : « directement afficher la carte ou les cartes des fiches liées »).
 */
function RelatedMedia({ related, entries }: Readonly<{ related: INewsArticle['relatedMedia']; entries: IListEntry[] }>) {
  const medias = useQueries({
    queries: related.map((item) => ({
      queryKey: ['media', kindOf(item.mediaType), item.mediaId],
      queryFn: () => api.getMedia(kindOf(item.mediaType), item.mediaId),
      staleTime: 5 * 60_000,
    })),
  });
  const [managed, setManaged] = useState<{ kind: 'anime' | 'manga'; media: IMedia } | null>(null);
  const entryOf = (id: string) => entries.find((entry) => entry.mediaId === id) ?? null;
  const loaded = medias.map((query, i) => ({ kind: kindOf(related[i].mediaType), media: query.data })).filter((item): item is { kind: 'anime' | 'manga'; media: IMedia } => !!item.media);
  if (related.length === 0) return null;

  return (
    <View style={styles.related}>
      <Txt size="xs" weight="semibold" upper tracking={0.6} color={Tw.color.mutedForeground}>
        {related.length > 1 ? 'Œuvres liées' : 'Œuvre liée'}
      </Txt>
      {medias.some((query) => query.isLoading) && loaded.length === 0 ? <ActivityIndicator color={Tw.color.mutedForeground} /> : null}
      {loaded.map(({ kind, media }) => {
        const id = idOf(media);
        const entry = entryOf(id);
        return (
          <MediaRowCard
            key={id}
            kind={kind}
            media={media}
            entry={entry}
            onPress={() => openMedia(kind, id)}
            action={<CardListButton entry={entry} onPress={() => setManaged({ kind, media })} />}
          />
        );
      })}
      <ManageEntry
        kind={managed?.kind ?? 'anime'}
        media={managed?.media ?? null}
        entry={managed ? entryOf(idOf(managed.media)) : null}
        open={!!managed}
        onClose={() => setManaged(null)}
      />
    </View>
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
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Tw.color.primary },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  related: { gap: 8 },
  divider: { height: 1, backgroundColor: Tw.color.border },
  sources: { gap: 2 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
});
