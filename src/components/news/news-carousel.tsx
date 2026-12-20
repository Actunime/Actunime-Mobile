import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { ChevronLeft, ChevronRight, Newspaper, Pause, Play, type LucideIcon } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { NewsTile } from '@/components/news/news-tile';
import { Pressable } from '@/components/tap';
import { ThemedText } from '@/components/themed-text';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';
import { useCarouselAutoplay } from '@/hooks/use-carousel-autoplay';
import { useLayout } from '@/hooks/use-layout';
import { api } from '@/lib/api';
import { rankNews, type IRankedNews } from '@/lib/news';
import { useMyEntries } from '@/lib/queries';

const NEWS_LIMIT = 12;
/** Durée d'une actu à l'écran, celle du carrousel du site (`CAROUSEL_SLIDE_MS`). */
const SLIDE_MS = 10_000;
/** Place prise à côté des points par le compteur, les trois boutons et les marges. */
const CONTROLS_WIDTH = 215;
const DOT = 5;
const DOT_GAP = 3;
const DOT_CURRENT = 14;

/**
 * Actualités de Mon suivi (E221, « Image pleine » choisie par le PO) : une actu à la fois, qui défile toute seule et
 * se met en pause, comme sur le site. On glisse du doigt ou par les flèches ; toucher la carte ouvre l'actu.
 */
export function NewsCarousel() {
  const news = useQuery({ queryKey: ['news', 'latest', NEWS_LIMIT], queryFn: () => api.getLatestNews(NEWS_LIMIT), staleTime: 5 * 60_000 });
  const animes = useMyEntries('Anime');
  const mangas = useMyEntries('Manga');
  const items = useMemo(() => rankNews(news.data ?? [], [...(animes.data ?? []), ...(mangas.data ?? [])]), [news.data, animes.data, mangas.data]);

  // L'ordre dépend de ma liste : on l'attend, pour ne pas changer d'actu sous les yeux du membre.
  if (news.isLoading || animes.isLoading || mangas.isLoading) return <View style={styles.placeholder} />;
  if (items.length === 0) return null;
  return <NewsSlides items={items} />;
}

function NewsSlides({ items }: Readonly<{ items: IRankedNews[] }>) {
  const { height: windowHeight } = useWindowDimensions();
  const { tablet } = useLayout();
  const { stopped, toggle } = useCarouselAutoplay();
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [touching, setTouching] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const frame = useRef<View>(null);
  const pager = useRef<ScrollView>(null);
  const [progress] = useState(() => new Animated.Value(0));

  const count = items.length;
  const current = Math.min(index, count - 1);
  const running = count > 1 && width > 0 && !stopped && !touching && playing === null && focused && active;

  // Trop étroit pour tous les points : le compteur suffit, plutôt que des points coupés.
  const dotsFit = width - CONTROLS_WIDTH >= count * (DOT + DOT_GAP) + DOT_CURRENT;

  const settle = (target: number) => {
    if (target === current) return;
    progress.setValue(0);
    setPlaying(null);
    setIndex(target);
  };
  const goTo = (target: number) => {
    const next = (target + count) % count;
    pager.current?.scrollTo({ x: next * width, animated: true });
    settle(next);
  };

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setActive(state === 'active');
      if (state === 'background') setPlaying(null);
    });
    return () => subscription.remove();
  }, []);
  // La bande-annonce se coupe quand on quitte l'écran : rien ne continue à parler ailleurs dans l'application.
  useFocusEffect(useCallback(() => () => setPlaying(null), []));

  // Le temps restant repart d'où la pause l'a laissé. Carte hors de l'écran au bout du temps : on recommence sans changer d'actu.
  const advance = useRef<() => void>(() => undefined);
  useEffect(() => {
    advance.current = () => goTo(current + 1);
  });
  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    const run = (from: number) => {
      Animated.timing(progress, { toValue: 1, duration: SLIDE_MS * (1 - from), easing: Easing.linear, useNativeDriver: true, isInteraction: false }).start(({ finished }) => {
        if (!finished || cancelled) return;
        frame.current?.measureInWindow((_x, y, _w, height) => {
          if (cancelled) return;
          const shown = Math.min(y + height, windowHeight) - Math.max(y, 0);
          if (height > 0 && shown >= height / 2) return advance.current();
          progress.setValue(0);
          run(0);
        });
      });
    };
    progress.stopAnimation((value) => {
      if (!cancelled) run(value < 1 ? value : 0);
    });
    return () => {
      cancelled = true;
      progress.stopAnimation();
    };
  }, [running, current, progress, windowHeight]);

  // Rotation ou liste plus courte : la page affichée se recale sur la nouvelle largeur.
  useEffect(() => {
    if (width > 0) pager.current?.scrollTo({ x: current * width, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- un changement d'actu glisse déjà par `goTo`
  }, [width, count]);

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

      <View ref={frame} collapsable={false} style={styles.card}>
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          nestedScrollEnabled
          scrollEnabled={count > 1}
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="Actualités, à faire glisser"
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onTouchStart={() => setTouching(true)}
          onTouchEnd={() => setTouching(false)}
          onTouchCancel={() => setTouching(false)}
          onMomentumScrollEnd={(e) => width > 0 && settle(Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
        >
          {width > 0
            ? items.map((item, i) => (
                <View
                  key={item.article.id}
                  style={{ width }}
                  accessibilityElementsHidden={i !== current}
                  importantForAccessibility={i === current ? 'auto' : 'no-hide-descendants'}
                >
                  <NewsTile item={item} playing={playing === item.article.id} onPlay={() => setPlaying(item.article.id)} ratio={tablet ? 2.2 : undefined} style={styles.tile} />
                </View>
              ))
            : null}
        </ScrollView>

        {count > 1 ? (
          <>
            <View style={styles.controls}>
              <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {dotsFit ? items.map((item, i) => <View key={item.article.id} style={[styles.dot, i === current && styles.dotCurrent]} />) : null}
              </View>
              <Txt size="xs" color={Tw.color.mutedForeground} style={styles.counter} accessibilityLabel={`Actualité ${current + 1} sur ${count}`}>
                {current + 1} / {count}
              </Txt>
              <View style={styles.buttons}>
                <CarouselButton icon={stopped ? Play : Pause} label={stopped ? 'Relancer le défilement' : 'Mettre le défilement en pause'} onPress={toggle} />
                <CarouselButton icon={ChevronLeft} label="Actualité précédente" onPress={() => goTo(current - 1)} />
                <CarouselButton icon={ChevronRight} label="Actualité suivante" onPress={() => goTo(current + 1)} />
              </View>
            </View>
            <View style={styles.track}>
              <Animated.View style={[styles.bar, { transform: [{ scaleX: progress }] }]} />
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

function CarouselButton({ icon: Icon, label, onPress }: Readonly<{ icon: LucideIcon; label: string; onPress: () => void }>) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.button}>
      <Icon size={18} color={Tw.color.mutedForeground} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  all: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  placeholder: { height: 320, borderRadius: Tw.radius.xl, backgroundColor: Tw.color.card },
  card: { borderRadius: Tw.radius.xl, overflow: 'hidden', backgroundColor: Tw.color.card, borderWidth: 1, borderColor: Tw.color.border },
  tile: { borderWidth: 0, borderRadius: 0 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, paddingRight: 4 },
  dots: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: DOT_GAP },
  dot: { width: DOT, height: DOT, borderRadius: DOT, backgroundColor: alpha(Tw.color.mutedForeground, 0.4) },
  dotCurrent: { width: DOT_CURRENT, backgroundColor: Tw.color.primary },
  counter: { fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row' },
  button: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  track: { height: 4, backgroundColor: Tw.color.muted },
  bar: { height: 4, width: '100%', backgroundColor: Tw.color.primary, transformOrigin: 'left' },
});
