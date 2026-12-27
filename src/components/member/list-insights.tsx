import { Image } from 'expo-image';
import { Archive, BookOpen, Building2, CalendarDays, CheckCheck, Clapperboard, Flame, Ghost, Heart, Info, Moon, Play, Repeat, Scale, Sparkles, Star, Tags, ThumbsDown, Tv, Users, Zap } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { CardCarousel, SectionCard, SectionGrid, type ICarouselItem } from '@/components/media/detail-parts';
import { ChartWithTop, DONUT_COLORS, Donut, RadarShape, SmoothArea, TopList, type ITopItem } from '@/components/member/insight-charts';
import { PeriodActivity, PeriodEmpty, StatsPeriodBar } from '@/components/member/insights-period';
import { openMedia } from '@/components/media-row';
import { EmptyState, ErrorState, Loading } from '@/components/states';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Floating, Tw, alpha } from '@/constants/theme';
import { useLayout } from '@/hooks/use-layout';
import type { MediaKind } from '@/lib/api';
import { STATUS_META, WEEKDAY_FULL, WEEKDAY_LABELS, formatDuration, formatPercent, formatScore, formatSpan, labelFor, plural } from '@/lib/insights';
import { useStatsPeriod } from '@/lib/stats-period-store';
import { shadowOf } from '@/lib/shadow';
import { useMemberListInsights } from '@/lib/queries';
import { insightRangeLabel, type IMemberInsightCount, type IMemberInsightMedia, type IMemberListInsights } from '@actunime/types';

const SKY = '#00a6f4';
const AMBER = '#f59e0b';
const nf = new Intl.NumberFormat('fr-FR');

/** Bandeau « Bon à savoir » de la page Statistiques du site (`StatsNotice`). */
export function StatsNotice() {
  return (
    <View accessibilityRole="text" style={styles.notice}>
      <Info size={16} color={SKY} style={styles.noticeIcon} />
      <Txt size="sm" color={Tw.color.mutedForeground} style={styles.flex}>
        <Txt size="sm" weight="medium">
          Bon à savoir :
        </Txt>{' '}
        les statistiques évoluent avec le projet. Selon leur coût en performances, certaines pourront être retirées ou limitées, et certaines pourront
        devenir réservées à Ultinime. Tu es prévenu dès maintenant.
      </Txt>
    </View>
  );
}

/** Chiffre clé (`HeroStat` du site) : libellé, valeur en grand, précision. */
export function HeroStat({ label, value, hint }: Readonly<{ label: string; value: string; hint?: string }>) {
  return (
    <View style={styles.hero}>
      <Txt size="xs" weight="medium" color={Tw.color.mutedForeground} style={styles.kicker}>
        {label}
      </Txt>
      <Txt size="2xl" weight="bold">
        {value}
      </Txt>
      {hint ? (
        <Txt size="xs" color={Tw.color.mutedForeground}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

/** Carte « Mon genre n°1 »… (`HighlightCard` du site) : dégradé bleu, titre en grand, affiche ou logo à droite. */
function HighlightCard({
  kicker,
  title,
  hint,
  image,
  logo,
  fallbackInitial,
  warn = false,
}: Readonly<{ kicker: string; title: string; hint: string; image?: string | null; logo?: boolean; fallbackInitial?: string; warn?: boolean }>) {
  const tint = warn ? AMBER : Tw.color.primary;
  return (
    <View style={[styles.highlight, warn && styles.warn]}>
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 1 1">
        <Defs>
          <LinearGradient id="highlight" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={tint} stopOpacity={0.15} />
            <Stop offset="0.5" stopColor={tint} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="1" height="1" fill="url(#highlight)" />
      </Svg>
      <View style={styles.flex}>
        <Txt size="xs" weight="semibold" color={tint} style={styles.kicker}>
          {kicker}
        </Txt>
        <Txt size="xl" weight="bold" numberOfLines={2}>
          {title}
        </Txt>
        <Txt size="sm" color={Tw.color.mutedForeground}>
          {hint}
        </Txt>
      </View>
      {logo ? (
        <View style={styles.logo}>
          {image ? (
            <Image source={{ uri: image }} style={styles.logoImage} contentFit="contain" transition={150} />
          ) : (
            <Txt size="2xl" weight="bold" color={Tw.color.primary}>
              {fallbackInitial}
            </Txt>
          )}
        </View>
      ) : image ? (
        <Image source={{ uri: image }} style={styles.poster} contentFit="cover" transition={150} />
      ) : null}
    </View>
  );
}

/** Rangées d'affiches du site (`PosterCarousel`) : le carrousel des fiches, la note ou l'avancement en bandeau. */
function posters(kind: MediaKind, list: IMemberInsightMedia[], overlay: (m: IMemberInsightMedia) => string | undefined): ICarouselItem[] {
  return list.map((m) => ({
    id: m.mediaId,
    title: m.title ?? 'Sans titre',
    imageUrl: m.posterUrl,
    overlay: overlay(m),
    onPress: () => openMedia(kind, m.mediaId),
  }));
}

/** Précision sous le titre d'un bloc (`description` des sections du site). */
export function Description({ children }: Readonly<{ children: string }>) {
  return (
    <Txt size="xs" color={Tw.color.mutedForeground} style={styles.description}>
      {children}
    </Txt>
  );
}

/** Pastille d'un thème ou d'un public (`WeightedChip` du site), plus grosse quand il revient plus souvent. */
function WeightedChip({ label, count, max }: Readonly<{ label: string; count: number; max: number }>) {
  const ratio = count / Math.max(max, 1);
  const size = Math.round(13 + ratio * 7);
  return (
    <View style={[styles.chip, { opacity: 0.6 + ratio * 0.4 }]}>
      <Txt weight="medium" style={{ fontSize: size, lineHeight: size + 6 }}>
        {label}
      </Txt>
      <Txt size="xs" weight="semibold" color={Tw.color.primary}>
        {count}
      </Txt>
    </View>
  );
}

/** Ligne d'un studio (`StudioRow` du site) : logo ou initiale, nom, nombre d'œuvres. */
function StudioRow({ name, count, logo }: Readonly<{ name: string; count: number; logo?: string | null }>) {
  return (
    <View style={styles.studio}>
      <View style={styles.studioLogo}>
        {logo ? (
          <Image source={{ uri: logo }} style={styles.logoImage} contentFit="contain" transition={120} />
        ) : (
          <Txt size="base" weight="bold" color={Tw.color.primary}>
            {name.slice(0, 1).toUpperCase()}
          </Txt>
        )}
      </View>
      <View style={styles.flex}>
        <Txt size="sm" weight="semibold" numberOfLines={1}>
          {name}
        </Txt>
        <Txt size="xs" color={Tw.color.mutedForeground}>
          {plural(count, 'œuvre')}
        </Txt>
      </View>
    </View>
  );
}

/** Top d'œuvres du marathon (`MediaTopList` du site) : rang, petite affiche, titre, ligne forte et précision ; chaque ligne ouvre la fiche. */
function MediaTopList({ kind, rows }: Readonly<{ kind: MediaKind; rows: Array<{ media: IMemberInsightMedia; headline: string; detail?: string }> }>) {
  return (
    <View style={styles.mediaTop}>
      {rows.map(({ media, headline, detail }, i) => (
        <Pressable key={media.mediaId} accessibilityRole="button" onPress={() => openMedia(kind, media.mediaId)} style={styles.mediaTopRow}>
          <View style={styles.rank}>
            <Txt size="xs" weight="bold" color={Tw.color.primary}>
              {i + 1}
            </Txt>
          </View>
          {media.posterUrl ? <Image source={{ uri: media.posterUrl }} style={styles.thumb} contentFit="cover" transition={120} /> : <View style={[styles.thumb, styles.thumbEmpty]} />}
          <View style={styles.flex}>
            <Txt size="sm" weight="semibold" numberOfLines={1}>
              {media.title ?? 'Œuvre'}
            </Txt>
            <Txt size="sm" color={Tw.color.primary}>
              {headline}
            </Txt>
            {detail ? (
              <Txt size="xs" color={Tw.color.mutedForeground}>
                {detail}
              </Txt>
            ) : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Bloc du « côté ombre » : bordure et fond ambrés (`tone="warn"` du site). */
function WarnCard({ icon: Icon, title, description, count, children }: Readonly<{ icon: typeof Moon; title: string; description: string; count: number; children: ReactNode }>) {
  return (
    <View style={styles.warnCard}>
      <View style={styles.warnHeader}>
        <Icon size={20} color={AMBER} />
        <Txt size="base" weight="medium">
          {title}
        </Txt>
        <Txt size="xs" color={Tw.color.mutedForeground}>
          ({count})
        </Txt>
      </View>
      <Txt size="xs" color={Tw.color.mutedForeground}>
        {description}
      </Txt>
      {children}
    </View>
  );
}

/** Rangée de blocs de même hauteur (M1), qui passe à la ligne selon la place. */
export function TileRows({ perRow, children }: Readonly<{ perRow: number; children: ReactNode[] }>) {
  const rows: ReactNode[][] = [];
  for (let i = 0; i < children.length; i += perRow) rows.push(children.slice(i, i + perRow));
  return (
    <View style={styles.rows}>
      {rows.map((row, index) => (
        <View key={index} style={styles.row}>
          {row.map((cell, cellIndex) => (
            <View key={cellIndex} style={styles.cell}>
              {cell}
            </View>
          ))}
          {/* Dernière rangée incomplète : des cases vides gardent la largeur des autres. */}
          {Array.from({ length: perRow - row.length }, (_, k) => (
            <View key={`vide-${k}`} style={styles.cell} />
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * Onglet Animes ou Mangas de la page Statistiques (`ListInsightsTab` du site, E168), transposé dans l'app (E216) :
 * chiffres clés, cartes « Mon genre n°1 »…, puis les rangées d'œuvres. Tout est calculé depuis le début, ou sur une
 * période : Ultinime et son propre profil seulement (l'API refuse sinon).
 */
export function ListInsights({ username, kind }: Readonly<{ username: string; kind: MediaKind }>) {
  const chosen = useStatsPeriod();
  const always = useMemberListInsights(username, kind);
  const range = always.data?.periodAvailable ? chosen : undefined;
  const dated = useMemberListInsights(username, kind, range, !!range);
  const isAnime = kind === 'anime';

  if (always.isPending) return <Loading />;
  if (always.isError) return <ErrorState error={always.error} onRetry={() => void always.refetch()} />;
  if (!always.data || always.data.entryCount === 0) {
    return <EmptyState title={isAnime ? 'Aucun anime dans cette liste pour le moment.' : 'Aucun manga dans cette liste pour le moment.'} />;
  }
  const data = range ? dated.data : always.data;
  return (
    <View style={styles.stack}>
      {always.data.viewerIsOwner ? <StatsPeriodBar available={!!always.data.periodAvailable} since={always.data.tracking?.since} range={range} /> : null}
      {range && dated.isError ? (
        <PeriodEmpty message="Les statistiques de cette période n’ont pas pu être chargées." />
      ) : !data ? (
        <Loading />
      ) : data.period && data.entryCount === 0 ? (
        <PeriodEmpty message={`Rien de noté dans ta liste ${insightRangeLabel(data.period)}.`} />
      ) : (
        <InsightsContent data={data} kind={kind} />
      )}
    </View>
  );
}

function InsightsContent({ data, kind }: Readonly<{ data: IMemberListInsights; kind: MediaKind }>) {
  const { tablet } = useLayout();
  const isAnime = kind === 'anime';
  const period = data.period;

  const { progress, score, rhythm, shelves, severity } = data;
  const unit = isAnime ? 'ép.' : 'ch.';
  const completedCount = data.byStatus.find((s) => s.status === 'COMPLETED')?.count ?? 0;
  // Titres selon qui regarde : « Mon genre » sur sa propre page, « Son genre » sur celle d'un autre.
  const own = !!data.viewerIsOwner;
  const who = (visitor: string, mine: string) => (own ? mine : visitor);

  const heroes = [
    isAnime ? (
      <HeroStat
        key="temps"
        label="Temps passé"
        value={formatDuration(progress.minutes ?? 0)}
        hint={progress.withoutDuration > 0 ? `${plural(progress.withoutDuration, 'œuvre')} sans durée connue` : undefined}
      />
    ) : (
      <HeroStat key="chapitres" label="Chapitres lus" value={nf.format(progress.units)} hint={progress.rewatches > 0 ? `dont ${progress.rewatches} relecture(s)` : undefined} />
    ),
    isAnime ? (
      <HeroStat key="episodes" label="Épisodes vus" value={nf.format(progress.units)} hint={progress.rewatches > 0 ? `dont ${progress.rewatches} revisionnage(s)` : undefined} />
    ) : progress.volumes > 0 ? (
      <HeroStat key="tomes" label="Tomes lus" value={nf.format(progress.volumes)} />
    ) : (
      <HeroStat key="termines" label="Terminés" value={nf.format(completedCount)} />
    ),
    <HeroStat
      key="note"
      label="Note moyenne"
      value={score.average ? `${formatScore(score.average)} / 10` : '—'}
      hint={score.rated > 0 ? `${plural(score.rated, 'œuvre')} notée${score.rated > 1 ? 's' : ''}` : 'Aucune note'}
    />,
    <HeroStat
      key="completion"
      label="Taux de complétion"
      value={data.completionRate === undefined ? '—' : formatPercent(data.completionRate)}
      hint={`${data.entryCount} ${isAnime ? 'animes' : 'mangas'} ${period ? 'pendant la période' : 'dans la liste'}`}
    />,
  ];

  const topGenre = data.genres[0];
  const topStudio = data.studios[0];
  const topDecade = [...data.decades].sort((a, b) => b.count - a.count)[0];
  const hasWeekdays = rhythm.weekdays.some((n) => n > 0);
  const bestDay = rhythm.weekdays.indexOf(Math.max(...rhythm.weekdays));
  const average = (n?: number) => (n ? ` · ${formatScore(n)}/10 de moyenne` : '');

  const highlights = [
    topGenre && (
      <HighlightCard
        key="genre"
        kicker={who('Son genre n°1', 'Mon genre n°1')}
        title={topGenre.label ?? topGenre.key}
        hint={`${plural(topGenre.count, 'œuvre')}${average(topGenre.averageScore)}`}
        image={topGenre.top?.posterUrl}
      />
    ),
    topStudio && (
      <HighlightCard
        key="studio"
        kicker={who('Son studio favori', 'Mon studio favori')}
        title={topStudio.label ?? topStudio.key}
        hint={`${plural(topStudio.count, 'œuvre')}${average(topStudio.averageScore)}`}
        image={topStudio.imageUrl}
        logo
        fallbackInitial={(topStudio.label ?? topStudio.key).slice(0, 1).toUpperCase()}
      />
    ),
    topDecade && data.decades.length > 1 && (
      <HighlightCard
        key="epoque"
        kicker={who('Son époque', 'Mon époque')}
        title={labelFor('decade', topDecade.key)}
        hint={`${plural(topDecade.count, 'œuvre')} sorties à cette époque`}
        image={topDecade.top?.posterUrl}
      />
    ),
    hasWeekdays && (
      <HighlightCard
        key="jour"
        kicker={who('Son jour pour finir', 'Mon jour pour finir')}
        title={WEEKDAY_FULL[bestDay]}
        hint={
          rhythm.longestStreakDays > 1
            ? `Plus longue série : ${rhythm.longestStreakDays} jours de suite`
            : own
              ? 'Le jour où je termine le plus d’œuvres'
              : 'Le jour où il termine le plus d’œuvres'
        }
      />
    ),
    severity && (
      <HighlightCard
        key="notes"
        kicker={who('Sa façon de noter', 'Ma façon de noter')}
        title={severity.tendency === 'severe' ? 'Plutôt sévère' : severity.tendency === 'generous' ? 'Plutôt généreux' : 'Aligné sur la communauté'}
        hint={`${severity.meanGap > 0 ? '+' : ''}${formatScore(severity.meanGap)} pt face aux autres membres · ${plural(severity.sample, 'œuvre')} comparées`}
      />
    ),
  ].filter(Boolean) as ReactNode[];

  // Graphiques, chacun avec son top 5 (`graphBlocks` du site), dans le même ordre.
  const share = (n: number, total: number) => formatPercent(n / Math.max(total, 1));
  const topOf = (list: IMemberInsightCount[], total: number, label: (key: string, fallback?: string) => string): ITopItem[] =>
    list.slice(0, 5).map((c) => ({
      key: c.key,
      label: label(c.key, c.label),
      value: plural(c.count, 'œuvre'),
      hint: c.averageScore ? `${formatScore(c.averageScore)}/10 · ${share(c.count, total)}` : share(c.count, total),
      image: c.top?.posterUrl,
    }));
  const colored = (list: IMemberInsightCount[], kindOf: 'format-anime' | 'format-manga' | 'source') =>
    list.map((f, i) => ({ label: labelFor(kindOf, f.key), value: f.count, color: DONUT_COLORS[i % DONUT_COLORS.length]! }));
  const formatKind = isAnime ? 'format-anime' : 'format-manga';
  const formatEntries = colored(data.formats, formatKind);
  const sourceEntries = colored(data.sources, 'source');
  const sourceTotal = sourceEntries.reduce((sum, e) => sum + e.value, 0);
  const genreRadar = data.genres.slice(0, 8).map((g) => ({ label: g.label ?? g.key, value: g.count }));
  const genreTop = topOf(data.genres, data.entryCount, (key, fallback) => fallback ?? key);
  const formatTop = topOf(data.formats, data.entryCount, (key) => labelFor(formatKind, key));
  const sourceTop = topOf(data.sources, sourceTotal, (key) => labelFor('source', key));
  const decadeCurve = data.decades.map((d) => ({ label: labelFor('decade', d.key), value: d.count }));
  const decadeTop = topOf([...data.decades].sort((a, b) => b.count - a.count), data.entryCount, (key) => labelFor('decade', key)).slice(0, 3);
  const statusEntries = data.byStatus.map((st) => ({ label: STATUS_META[st.status].label, value: st.count, color: STATUS_META[st.status].color }));
  const statusTop: ITopItem[] = data.byStatus.map((st) => ({
    key: st.status,
    label: STATUS_META[st.status].label,
    value: String(st.count),
    hint: share(st.count, data.entryCount),
    color: STATUS_META[st.status].color,
  }));
  const scoreCurve = score.distribution.map((value, i) => ({ label: String(i + 1), value }));
  const scoreTop: ITopItem[] = score.distribution
    .map((count, i) => ({ note: i + 1, count }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count || b.note - a.note)
    .slice(0, 3)
    .map((x) => ({ key: String(x.note), label: `${x.note}/10`, value: plural(x.count, 'œuvre'), hint: share(x.count, score.rated) }));

  const graphBlocks = [
    genreTop.length > 0 && (
      <SectionCard key="genres" icon={Sparkles} title={who('Ses genres', 'Mes genres')}>
        <Description>{genreRadar.length >= 3 ? 'Radar et top 5' : 'Top 5'}</Description>
        <ChartWithTop chart={genreRadar.length >= 3 ? <RadarShape data={genreRadar} /> : null} top={<TopList items={genreTop} />} />
      </SectionCard>
    ),
    <SectionCard key="statuts" icon={isAnime ? Tv : BookOpen} title="Répartition par statut">
      <ChartWithTop chart={<Donut entries={statusEntries} centerValue={String(data.entryCount)} centerLabel="œuvres" />} top={<TopList items={statusTop} />} />
    </SectionCard>,
    score.rated > 0 && (
      <SectionCard key="notes" icon={Star} title={who('Ses notes', 'Mes notes')}>
        <Description>Nombre d'œuvres par note, de 1 à 10</Description>
        <ChartWithTop chart={<SmoothArea data={scoreCurve} />} top={<TopList items={scoreTop} />} />
      </SectionCard>
    ),
    decadeCurve.length > 1 && (
      <SectionCard key="epoques" icon={CalendarDays} title="Époque de sortie">
        <Description>Nombre d'œuvres par décennie</Description>
        <ChartWithTop chart={<SmoothArea data={decadeCurve} />} top={<TopList items={decadeTop} />} />
      </SectionCard>
    ),
    formatEntries.length > 0 && (
      <SectionCard key="formats" icon={Clapperboard} title={who('Ses formats', 'Mes formats')}>
        <ChartWithTop chart={<Donut entries={formatEntries} centerValue={String(data.entryCount)} centerLabel="œuvres" />} top={<TopList items={formatTop} />} />
      </SectionCard>
    ),
    sourceEntries.length > 0 && (
      <SectionCard key="sources" title="Œuvre d'origine">
        <ChartWithTop chart={<Donut entries={sourceEntries} centerValue={String(sourceTotal)} centerLabel="œuvres" />} top={<TopList items={sourceTop} />} />
      </SectionCard>
    ),
  ].filter(Boolean) as ReactNode[];

  // Là où il détonne, une œuvre par genre.
  const genreShowcase = data.genres.filter((g) => g.top);
  const outliers = severity?.outliers ?? [];

  // Côté ombre : mêmes seuils que le site, rien n'apparaît sans être notable.
  const shadow = shadowOf(data, isAnime);
  const stalled = data.shadow.stalled.items;
  const backlog = data.shadow.backlog.items;
  const flops = data.shadow.flops;

  // Le reste : thèmes, publics, studios, rythme, records.
  const maxTheme = Math.max(...data.themes.map((t) => t.count), 1);
  const maxDemo = Math.max(...data.demographics.map((t) => t.count), 1);
  const weekdayRadar = rhythm.weekdays.map((value, i) => ({ label: WEEKDAY_LABELS[i]!, value }));
  const dayTop: ITopItem[] = rhythm.weekdays
    .map((count, i) => ({ count, i }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map((x) => ({ key: String(x.i), label: WEEKDAY_FULL[x.i]!, value: plural(x.count, 'œuvre') }));
  // `topMarathons` vient des API récentes (absent des types installés) ; une API plus ancienne n'envoie que le premier.
  const records = data.records as typeof data.records & { topMarathons?: IMemberInsightMedia[] };
  const marathons = records.topMarathons ?? (records.fastestFinished ? [records.fastestFinished] : []);
  const unitWord = isAnime ? 'épisode' : 'chapitre';

  const restBlocks = [
    data.themes.length > 0 && (
      <SectionCard key="themes" icon={Tags} title="Thèmes qui reviennent">
        <View style={styles.chips}>
          {data.themes.map((t) => (
            <WeightedChip key={t.key} label={t.label ?? t.key} count={t.count} max={maxTheme} />
          ))}
        </View>
      </SectionCard>
    ),
    data.demographics.length > 0 && (
      <SectionCard key="publics" icon={Users} title="Publics visés">
        <View style={styles.chips}>
          {data.demographics.map((t) => (
            <WeightedChip key={t.key} label={t.label ?? t.key} count={t.count} max={maxDemo} />
          ))}
        </View>
      </SectionCard>
    ),
    data.studios.length > 0 && (
      <SectionCard key="studios" icon={Building2} title={who('Ses studios', 'Mes studios')}>
        <Description>Top 5</Description>
        <View style={styles.studios}>
          {data.studios.map((st) => (
            <StudioRow key={st.key} name={st.label ?? st.key} count={st.count} logo={st.imageUrl} />
          ))}
        </View>
      </SectionCard>
    ),
    hasWeekdays && (
      <SectionCard key="rythme" icon={Flame} title="Rythme">
        <Description>Jour de la semaine des œuvres terminées</Description>
        <ChartWithTop chart={<RadarShape data={weekdayRadar} height={230} />} top={<TopList items={dayTop} />} />
      </SectionCard>
    ),
    marathons.length > 0 && (
      <SectionCard key="marathon" icon={Zap} title="Marathon">
        <Description>{marathons.length > 1 ? 'Les meilleurs rythmes sur des œuvres terminées' : 'Le meilleur rythme sur une œuvre terminée'}</Description>
        <MediaTopList
          kind={kind}
          rows={marathons.map((m) => ({
            media: m,
            headline: `${plural(m.units ?? 0, unitWord)} en ${plural(m.value, 'jour')}`,
            detail: m.minutes ? `soit environ ${formatDuration(m.minutes)} au total` : undefined,
          }))}
        />
      </SectionCard>
    ),
    data.records.mostRewatched.length > 0 && (
      <SectionCard key="revus" icon={Repeat} title={isAnime ? 'Les plus revus' : 'Les plus relus'}>
        <CardCarousel kind={kind} items={posters(kind, data.records.mostRewatched, (m) => `${m.value} fois`)} />
      </SectionCard>
    ),
  ].filter(Boolean) as ReactNode[];

  return (
    <View style={styles.stack}>
      <TileRows perRow={tablet ? 4 : 2}>{heroes}</TileRows>
      {period ? <PeriodActivity period={period} unitWord={unitWord} columns={tablet ? 2 : 1} /> : null}
      {highlights.length > 0 ? <SectionGrid columns={tablet ? 2 : 1}>{highlights}</SectionGrid> : null}
      {shelves.topRated.length > 0 ? (
        <SectionCard icon={Heart} title={who('Ses mieux notés', 'Mes mieux notés')}>
          <CardCarousel kind={kind} items={posters(kind, shelves.topRated, (m) => `${m.value}/10`)} />
        </SectionCard>
      ) : null}
      <SectionGrid columns={tablet ? 2 : 1}>{graphBlocks}</SectionGrid>
      {outliers.length > 0 || genreShowcase.length > 1 ? (
        <SectionGrid columns={tablet ? 2 : 1}>
          {severity && outliers.length > 0 ? (
            <SectionCard icon={Scale} title={who('Là où il détonne', 'Là où je détonne')} count={outliers.length}>
              <Description>{`${who('Ses', 'Mes')} plus gros écarts avec la note moyenne des autres membres · au-dessus pour ${severity.above}, en dessous pour ${severity.below}`}</Description>
              <CardCarousel
                kind={kind}
                items={outliers.map((m) => {
                  const gap = Math.round((m.value - (m.reference ?? m.value)) * 10) / 10;
                  return {
                    id: m.mediaId,
                    title: m.title ?? 'Sans titre',
                    subtitle: `Communauté ${String(m.reference).replace('.', ',')} (${gap > 0 ? '+' : ''}${String(gap).replace('.', ',')})`,
                    imageUrl: m.posterUrl,
                    overlay: `${m.value}/10`,
                    onPress: () => openMedia(kind, m.mediaId),
                  };
                })}
              />
            </SectionCard>
          ) : null}
          {genreShowcase.length > 1 ? (
            <SectionCard icon={Tags} title="Une œuvre par genre" count={genreShowcase.length}>
              <Description>La mieux notée dans chaque genre préféré</Description>
              <CardCarousel
                kind={kind}
                items={genreShowcase.map((g) => ({
                  id: g.key,
                  title: g.top?.title ?? 'Sans titre',
                  subtitle: `${g.label ?? g.key} · ${g.count}`,
                  imageUrl: g.top?.posterUrl,
                  overlay: g.top && g.top.value > 0 ? `${g.top.value}/10` : undefined,
                  onPress: () => openMedia(kind, g.top!.mediaId),
                }))}
              />
            </SectionCard>
          ) : null}
        </SectionGrid>
      ) : null}
      {!period && (shadow.cards.length > 0 || shadow.stalledShelf || shadow.backlogShelf || shadow.flops) ? (
        <View style={styles.stack}>
          <View style={styles.shadowHeader}>
            <View style={styles.ghost}>
              <Ghost size={16} color={AMBER} />
            </View>
            <View style={styles.flex}>
              <Txt size="lg" weight="semibold">
                Côté ombre
              </Txt>
              <Txt size="xs" color={Tw.color.mutedForeground}>
                Tout n'est pas rose : ce qui traîne dans la liste
              </Txt>
            </View>
          </View>
          {shadow.cards.length > 0 ? (
            <SectionGrid columns={tablet ? 2 : 1}>
              {shadow.cards.map(({ key, ...card }) => (
                <HighlightCard key={key} warn {...card} />
              ))}
            </SectionGrid>
          ) : null}
          <SectionGrid columns={tablet ? 2 : 1}>
            {shadow.stalledShelf ? (
              <WarnCard icon={Moon} title="À l'arrêt" count={stalled.length} description={`${isAnime ? 'Animes' : 'Mangas'} en cours qu'on n'a pas touchés depuis un mois ou plus`}>
                <CardCarousel kind={kind} items={posters(kind, stalled, () => undefined).map((item, i) => ({ ...item, subtitle: `Inactif depuis ${formatSpan(stalled[i]!.value)}` }))} />
              </WarnCard>
            ) : null}
            {shadow.backlogShelf ? (
              <WarnCard icon={Archive} title="La pile à regarder" count={backlog.length} description="Les plus anciennes œuvres prévues, jamais commencées">
                <CardCarousel kind={kind} items={posters(kind, backlog, () => undefined).map((item, i) => ({ ...item, subtitle: `Ajouté il y a ${formatSpan(backlog[i]!.value)}` }))} />
              </WarnCard>
            ) : null}
            {shadow.flops ? (
              <WarnCard icon={ThumbsDown} title="Ses plus gros flops" count={flops.length} description="Les œuvres les moins bien notées">
                <CardCarousel kind={kind} items={posters(kind, flops, (m) => `${m.value}/10`)} />
              </WarnCard>
            ) : null}
          </SectionGrid>
        </View>
      ) : null}
      {restBlocks.length > 0 ? <SectionGrid columns={tablet ? 2 : 1}>{restBlocks}</SectionGrid> : null}
      <SectionGrid columns={tablet ? 2 : 1}>
        {shelves.inProgress.length > 0 ? (
          <SectionCard icon={Play} title={isAnime ? 'En cours de visionnage' : 'En cours de lecture'} count={shelves.inProgress.length}>
            <CardCarousel
              kind={kind}
              items={posters(kind, shelves.inProgress, (m) => (m.total && m.value <= m.total ? `${unit} ${m.value} / ${m.total}` : `${unit} ${m.value}`))}
            />
          </SectionCard>
        ) : null}
        {shelves.recentlyCompleted.length > 0 ? (
          <SectionCard icon={CheckCheck} title="Derniers terminés" count={shelves.recentlyCompleted.length}>
            <CardCarousel kind={kind} items={posters(kind, shelves.recentlyCompleted, (m) => (m.value > 0 ? `${m.value}/10` : undefined))} />
          </SectionCard>
        ) : null}
      </SectionGrid>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stack: { gap: 16 },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    borderRadius: Tw.radius.xl,
    borderWidth: 1,
    borderColor: alpha(SKY, 0.3),
    backgroundColor: alpha(SKY, 0.05),
  },
  noticeIcon: { marginTop: 2 },
  description: { marginTop: -8, marginBottom: 12 },
  warn: { borderWidth: 1, borderColor: alpha(AMBER, 0.3) },
  warnCard: { borderRadius: Tw.radius.xl, borderWidth: 1, borderColor: alpha(AMBER, 0.3), backgroundColor: alpha(AMBER, 0.05), padding: 16, gap: 12 },
  warnHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shadowHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 8 },
  ghost: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(AMBER, 0.15) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: alpha('#ffffff', 0.06),
    backgroundColor: alpha(Tw.color.primary, 0.1),
  },
  studios: { gap: 12 },
  studio: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  studioLogo: {
    width: 44,
    height: 44,
    padding: 4,
    borderRadius: Tw.radius.lg,
    backgroundColor: Tw.color.background,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mediaTop: { gap: 8 },
  mediaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Tw.radius.lg,
    borderWidth: 1,
    borderColor: alpha('#ffffff', 0.06),
    backgroundColor: alpha(Tw.color.background, 0.4),
  },
  rank: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(Tw.color.primary, 0.15) },
  thumb: { width: 40, height: 56, borderRadius: Tw.radius.md },
  thumbEmpty: { backgroundColor: Tw.color.muted },
  kicker: { textTransform: 'uppercase', letterSpacing: 0.6 },
  rows: { gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  cell: { flex: 1, minWidth: 0 },
  hero: { ...Floating, flex: 1, padding: 16, gap: 4 },
  highlight: { ...Floating, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  poster: { width: 80, height: 112, borderRadius: Tw.radius.lg },
  logo: {
    width: 64,
    height: 64,
    padding: 6,
    borderRadius: Tw.radius.xl,
    backgroundColor: Tw.color.background,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: { width: '100%', height: '100%' },
});
