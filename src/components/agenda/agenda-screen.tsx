import { Image } from 'expo-image';
import { Calendar, CalendarClock, ChevronLeft, ChevronRight, Sparkles, Tv } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CardCarousel, Pill, SectionCard, type ICarouselItem } from '@/components/media/detail-parts';
import { openMedia } from '@/components/media-row';
import { Screen } from '@/components/screen';
import { SectionGrid } from '@/components/media/detail-parts';
import { useLayout } from '@/hooks/use-layout';
import { ErrorState, Loading } from '@/components/states';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { ScreenGutter, Tw, alpha } from '@/constants/theme';
import { mediaId, type IListEntry, type IMedia } from '@/lib/api';
import {
  AGENDA_PLATFORMS,
  addDays,
  animeTitle,
  getAnimePlatforms,
  getOccurrencesOnDay,
  isLongSeries,
  orderDay,
  startOfDay,
  monthCells,
  sameDay,
  seasonOf,
  startOfWeek,
  weekDays,
  type IAgendaOccurrence,
  type IAgendaPlatform,
} from '@/lib/agenda';
import { formatLabel } from '@/lib/media';
import { useAgendaAnimes, useMyEntries, usePatchEntry, useSeasonAnimes } from '@/lib/queries';
import { countdownLabel } from '@/lib/suivi';

type View_ = 'week' | 'month';

const dayName = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const monthName = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const rangeDay = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });
const clock = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const WEEKDAY_INITIALS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface IAgendaFilters {
  onlyMine: boolean;
  platform: IAgendaPlatform | null;
  noLong: boolean;
}
const FILTERS_KEY = 'actunime.agenda.filters';
const DEFAULT_FILTERS: IAgendaFilters = { onlyMine: false, platform: null, noLong: true };

/** Les filtres de l'agenda restent d'une visite à l'autre (E209). */
function useStoredFilters(): [IAgendaFilters, (next: IAgendaFilters) => void] {
  const [filters, setFilters] = useState<IAgendaFilters>(DEFAULT_FILTERS);
  useEffect(() => {
    void AsyncStorage.getItem(FILTERS_KEY)
      .then((raw) => raw && setFilters({ ...DEFAULT_FILTERS, ...(JSON.parse(raw) as Partial<IAgendaFilters>) }))
      .catch(() => undefined);
  }, []);
  const save = (next: IAgendaFilters) => {
    setFilters(next);
    void AsyncStorage.setItem(FILTERS_KEY, JSON.stringify(next)).catch(() => undefined);
  };
  return [filters, save];
}

function Chip({ label, selected, onPress, accent }: Readonly<{ label: string; selected: boolean; onPress: () => void; accent?: string }>) {
  const color = accent ?? Tw.color.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: alpha(color, 0.15), borderColor: color }]}
    >
      <Txt size="sm" weight="medium" color={selected ? Tw.color.foreground : Tw.color.mutedForeground}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Une sortie : l'heure en colonne (et « dans 3 h » le jour même), l'affiche, le titre, l'épisode, la plateforme ; « Vu ✓ » ou « +1 » si l'œuvre est dans ma liste. */
function OccurrenceRow({ occurrence, entry, now }: Readonly<{ occurrence: IAgendaOccurrence; entry?: IListEntry; now: Date }>) {
  const patch = usePatchEntry();
  const { anime } = occurrence;
  const mine = !!entry;
  const released = occurrence.date.getTime() <= now.getTime();
  const watched = mine && (entry.episodesWatched ?? 0) >= occurrence.episode;
  const canPlus = mine && released && !watched && (entry.episodesWatched ?? 0) === occurrence.episode - 1 && !!entry.media;
  const countdown = !occurrence.timeUnknown && sameDay(occurrence.date, now) ? countdownLabel(occurrence.date, now) : null;
  const episode = occurrence.total ? `Ép. ${occurrence.episode} / ${occurrence.total}` : `Ép. ${occurrence.episode}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={animeTitle(anime)}
      onPress={() => openMedia('anime', mediaId(anime))}
      style={[styles.occurrence, mine && styles.occurrenceMine]}
    >
      <View style={styles.time}>
        <Txt size="sm" weight="semibold" tabular>
          {occurrence.timeUnknown ? '—' : clock.format(occurrence.date)}
        </Txt>
        {countdown ? (
          <Txt size="10" color={Tw.color.primary}>
            {countdown}
          </Txt>
        ) : null}
      </View>
      <View style={styles.thumb}>
        {anime.posterUrl ? <Image source={{ uri: anime.posterUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} /> : <Tv size={20} color={Tw.color.mutedForeground} />}
      </View>
      <View style={styles.flex}>
        <Txt size="sm" weight="semibold" numberOfLines={2}>
          {animeTitle(anime)}
        </Txt>
        <Txt size="xs" color={Tw.color.mutedForeground} numberOfLines={1}>
          {[episode, ...occurrence.platforms].join(' · ')}
        </Txt>
        {occurrence.provisional ? (
          <View style={styles.pills}>
            <Pill label="Prévisionnel" color={Tw.color.yellow400} background={alpha(Tw.color.yellow500, 0.15)} border={alpha(Tw.color.yellow500, 0.3)} />
          </View>
        ) : null}
      </View>
      {watched ? (
        <Txt size="xs" weight="semibold" color={Tw.color.green400} style={styles.state}>
          Vu ✓
        </Txt>
      ) : canPlus ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Marquer l'épisode ${occurrence.episode} comme vu`}
          onPress={() => patch.mutate({ entry: entry!, patch: { progress: occurrence.episode } })}
          style={styles.plus}
        >
          <Txt size="sm" weight="bold" color={Tw.color.primaryForeground}>
            +1
          </Txt>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

function SeasonSection({ title, icon, period }: Readonly<{ title: string; icon: typeof Sparkles; period: 'current' | 'next' }>) {
  const season = useSeasonAnimes(period);
  const animes = season.data ?? [];
  if (!season.isPending && animes.length === 0) return null;
  return (
    <SectionCard title={title} icon={icon} count={animes.length || undefined}>
      {season.isPending ? (
        <Loading />
      ) : (
        <CardCarousel
          items={animes.map(
            (anime): ICarouselItem => ({
              id: mediaId(anime),
              title: animeTitle(anime),
              imageUrl: anime.posterUrl,
              subtitle: formatLabel(anime.format) ?? undefined,
              onPress: () => openMedia('anime', mediaId(anime)),
            }),
          )}
          width={112}
        />
      )}
    </SectionCard>
  );
}

/**
 * Agenda des animes (`planning` du site) : sorties de la semaine ou du mois (créneau dérivé de `date.start`), filtres
 * « dans ma liste » et plateformes, puis les animes de la saison en cours et de la suivante.
 */
export function AgendaScreen() {
  // Tablette : jours sur deux colonnes ; en paysage, le calendrier du mois à côté des sorties du jour (M-9).
  const { tablet, landscape, gutter } = useLayout();
  const agenda = useAgendaAnimes();
  const mine = useMyEntries('Anime');
  const [view, setView] = useState<View_>('week');
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Date());
  const [filters, setFilters] = useStoredFilters();
  const { onlyMine, platform, noLong } = filters;
  const setOnlyMine = (update: (value: boolean) => boolean) => setFilters({ ...filters, onlyMine: update(onlyMine) });
  const setPlatform = (update: (value: IAgendaPlatform | null) => IAgendaPlatform | null) => setFilters({ ...filters, platform: update(platform) });
  const [showPast, setShowPast] = useState(false);

  const now = useMemo(() => new Date(), []);
  const mineById = useMemo(() => new Map((mine.data ?? []).filter((entry) => entry.mediaId).map((entry) => [entry.mediaId as string, entry])), [mine.data]);
  const mineIds = useMemo(() => new Set(mineById.keys()), [mineById]);
  const animes = useMemo(
    () =>
      (agenda.data ?? []).filter(
        (anime: IMedia) =>
          (!onlyMine || mineIds.has(mediaId(anime))) && (!platform || getAnimePlatforms(anime).includes(platform)) && (!noLong || !isLongSeries(anime, now)),
      ),
    [agenda.data, onlyMine, platform, mineIds, noLong, now],
  );

  const days = view === 'week' ? weekDays(cursor) : monthCells(cursor).filter((day): day is Date => day !== null);
  const occurrencesByDay = useMemo(() => new Map(days.map((day) => [day.toDateString(), getOccurrencesOnDay(animes, day, now)])), [days, animes, now]);

  const pastDays = view === 'week' ? days.filter((day) => startOfDay(day).getTime() < startOfDay(now).getTime()) : [];
  const step = (direction: -1 | 1) => setCursor((current) => (view === 'week' ? addDays(current, direction * 7) : new Date(current.getFullYear(), current.getMonth() + direction, 1)));
  const label =
    view === 'month'
      ? capitalize(monthName.format(cursor))
      : `${rangeDay.format(startOfWeek(cursor))} – ${rangeDay.format(addDays(startOfWeek(cursor), 6))} ${addDays(startOfWeek(cursor), 6).getFullYear()}`;

  const dayBlock = (day: Date) => {
    const list = occurrencesByDay.get(day.toDateString()) ?? [];
    const today = sameDay(day, now);
    return (
      <View key={day.toDateString()} style={styles.day}>
        <Txt size="sm" weight="semibold" color={today ? Tw.color.primary : Tw.color.foreground}>
          {capitalize(dayName.format(day))}
          {today ? ' · aujourd’hui' : ''}
        </Txt>
        {list.length === 0 ? (
          <Txt size="xs" color={Tw.color.mutedForeground}>
            Aucune sortie
          </Txt>
        ) : (
          orderDay(list).map((occurrence, index, ordered) => (
            <View key={`${occurrence.anime.id}-${occurrence.episode}`} style={styles.day}>
              {occurrence.timeUnknown && index === 0 ? (
                <Txt size="xs" weight="semibold" upper color={Tw.color.mutedForeground}>
                  Dans la journée
                </Txt>
              ) : null}
              {!occurrence.timeUnknown && index > 0 && ordered[index - 1]!.timeUnknown ? <View style={styles.divider} /> : null}
              <OccurrenceRow occurrence={occurrence} entry={mineById.get(mediaId(occurrence.anime))} now={now} />
            </View>
          ))
        )}
      </View>
    );
  };

  return (
    <Screen wide>
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: gutter }]}>
        <View style={styles.title}>
          <Calendar size={26} color={Tw.color.primary} />
          <Txt size="2xl" weight="bold">
            Agenda des animes
          </Txt>
        </View>

        <View style={styles.row}>
          <Chip label="Semaine" selected={view === 'week'} onPress={() => setView('week')} />
          <Chip label="Mois" selected={view === 'month'} onPress={() => setView('month')} />
        </View>

        <View style={styles.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Précédent" onPress={() => step(-1)} style={styles.navButton}>
            <ChevronLeft size={22} color={Tw.color.foreground} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Aujourd’hui" onPress={() => { setCursor(new Date()); setSelected(new Date()); }} style={styles.navLabel}>
            <Txt size="sm" weight="semibold" style={styles.centered}>
              {label}
            </Txt>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Suivant" onPress={() => step(1)} style={styles.navButton}>
            <ChevronRight size={22} color={Tw.color.foreground} />
          </Pressable>
        </View>

        {/* Les filtres vont à la ligne : jamais de défilement horizontal pour un débordement. */}
        <View style={styles.filters}>
          <Chip label="Sans les séries longues" selected={noLong} onPress={() => setFilters({ ...filters, noLong: !noLong })} />
          <Chip label="Dans ma liste" selected={onlyMine} onPress={() => setOnlyMine((value) => !value)} accent={Tw.color.green500} />
          {AGENDA_PLATFORMS.map((name) => (
            <Chip key={name} label={name} selected={platform === name} onPress={() => setPlatform((current) => (current === name ? null : name))} />
          ))}
        </View>

        {agenda.isPending ? (
          <Loading />
        ) : agenda.isError ? (
          <ErrorState error={agenda.error} onRetry={() => void agenda.refetch()} />
        ) : view === 'week' ? (
          <>
            {pastDays.length > 0 ? (
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: showPast }} onPress={() => setShowPast((open) => !open)} style={styles.past}>
                <Txt size="sm" weight="medium" color={Tw.color.primary}>
                  {showPast ? 'Masquer les jours passés' : `Voir les jours passés (${pastDays.length})`}
                </Txt>
              </Pressable>
            ) : null}
            <SectionGrid columns={tablet ? 2 : 1}>{(showPast ? days : days.filter((day) => !pastDays.includes(day))).map(dayBlock)}</SectionGrid>
          </>
        ) : (
          <SectionGrid columns={tablet && landscape ? 2 : 1}>
            <View style={styles.grid}>
              {WEEKDAY_INITIALS.map((initial, index) => (
                <View key={`${initial}-${index}`} style={styles.cell}>
                  <Txt size="xs" color={Tw.color.mutedForeground}>
                    {initial}
                  </Txt>
                </View>
              ))}
              {monthCells(cursor).map((day, index) => {
                if (!day) return <View key={`blank-${index}`} style={styles.cell} />;
                const count = occurrencesByDay.get(day.toDateString())?.length ?? 0;
                const isSelected = sameDay(day, selected);
                return (
                  <Pressable
                    key={day.toDateString()}
                    accessibilityRole="button"
                    accessibilityLabel={`${dayName.format(day)}, ${count} sortie${count > 1 ? 's' : ''}`}
                    onPress={() => setSelected(day)}
                    style={[styles.cell, styles.dayCell, isSelected && styles.dayCellSelected]}
                  >
                    <Txt size="sm" weight={sameDay(day, now) ? 'bold' : 'normal'} color={sameDay(day, now) ? Tw.color.primary : Tw.color.foreground}>
                      {day.getDate()}
                    </Txt>
                    {count > 0 ? (
                      <Txt size="10" color={Tw.color.mutedForeground}>
                        {count}
                      </Txt>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
            {dayBlock(selected)}
          </SectionGrid>
        )}

        <View style={styles.seasons}>
          <SeasonSection title={seasonOf(0).label} icon={Sparkles} period="current" />
          <SeasonSection title={`Prochaine saison — ${seasonOf(1).label}`} icon={CalendarClock} period="next" />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  centered: { textAlign: 'center' },
  content: { padding: ScreenGutter, gap: 16, paddingBottom: 32 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Tw.color.border,
    backgroundColor: Tw.color.card,
  },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Tw.radius.lg, backgroundColor: Tw.color.card },
  navLabel: { flex: 1, minHeight: 44, justifyContent: 'center' },
  day: { gap: 8 },
  occurrence: { flexDirection: 'row', gap: 12, padding: 8, minHeight: 72, borderRadius: Tw.radius.lg, backgroundColor: Tw.color.card, borderWidth: 1, borderColor: 'transparent' },
  occurrenceMine: { borderColor: alpha(Tw.color.green500, 0.5) },
  time: { width: 52, alignItems: 'center', justifyContent: 'center', gap: 2 },
  state: { alignSelf: 'center' },
  plus: { alignSelf: 'center', minWidth: 44, height: 36, borderRadius: Tw.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Tw.color.primary },
  past: { minHeight: 44, justifyContent: 'center' },
  divider: { height: 1, backgroundColor: Tw.color.border, marginVertical: 4 },
  thumb: { width: 52, height: 72, borderRadius: Tw.radius.md, overflow: 'hidden', backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  dayCell: { borderRadius: Tw.radius.md, borderWidth: 1, borderColor: 'transparent' },
  dayCellSelected: { borderColor: Tw.color.primary, backgroundColor: alpha(Tw.color.primary, 0.12) },
  seasons: { gap: 16 },
});
