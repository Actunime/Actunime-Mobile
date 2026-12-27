import { Image } from 'expo-image';
import { BookOpen, Calendar, Clock, Film, Layers, Pencil, Plus, Star, Tv } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ActIcon } from '@/components/act-icon';
import { ListPill, ListStatusBadge, PosterBadges, StatusLine } from '@/components/cards/poster-badges';
import { CardAction } from '@/components/cards/card-action';
import { Pressable } from '@/components/tap';
import { openMember } from '@/components/member/open-member';
import { ListEntryBand } from '@/components/cards/list-entry-band';
import { Txt } from '@/components/tw';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Tw, alpha, Floating } from '@/constants/theme';
import type { IFriendEntry, IFriendsOfMedia, IListEntry, IMedia, MediaKind } from '@/lib/api';
import { entryShortLabel } from '@/lib/list-form';
import { LIST_STATUS_BAR, LIST_STATUS_META, formatDisplay } from '@/lib/list-status';
import { cardOverride } from '@/lib/palette';
import { signatureNameColor, signatureRing } from '@/lib/signature';
import { usePalette } from '@/components/theme-context';
import { ANIME_FORMAT_LABELS, MANGA_FORMAT_LABELS, SOURCE_LABELS, formatReleaseDate, formatStartDate, mediaTitle, seasonLabel, totalOf } from '@/lib/media';
import type { IEntryPatch } from '@/lib/queries';
import { estimatedAired } from '@/lib/suivi';

/** Épisodes sortis (anime en diffusion), `undefined` quand rien n'est sorti ou pour un manga. */
export const airedFor = (kind: MediaKind, media?: IMedia | null): number | undefined => {
  if (kind !== 'anime' || !media) return undefined;
  const aired = estimatedAired(media);
  return aired > 0 ? aired : undefined;
};

/** Image d'une carte (`CardImage`) : affiche ou aplat `bg-muted` avec l'icône du type. */
export function CardImage({
  uri,
  kind,
  style,
  iconSize = 28,
  icon,
}: Readonly<{ uri?: string | null; kind: MediaKind; style?: StyleProp<ViewStyle>; iconSize?: number; icon?: typeof Tv }>) {
  const Icon = icon ?? (kind === 'manga' ? BookOpen : Tv);
  return (
    <View style={[styles.image, style]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={uri} />
      ) : (
        <Icon size={iconSize} color={Tw.color.mutedForeground} />
      )}
    </View>
  );
}

const formatScore = (value: number) => value.toFixed(1).replace('.', ',');

/** Ligne de notes : communauté (« ★ 8,1 » ou « Pas encore assez de notes (2/3) ») et ma note avec l'écart. */
export function ScoreLine({ community, mine }: Readonly<{ community?: { average?: number; count: number }; mine?: number | null }>) {
  const myScore = mine && mine > 0 ? mine : undefined;
  const average = community?.average;
  if (average === undefined && !myScore && !community?.count) return null;
  const gap = average !== undefined && myScore !== undefined ? Math.round((myScore - average) * 10) / 10 : undefined;
  return (
    <View style={styles.scoreLine}>
      {average !== undefined ? (
        <View style={styles.inline}>
          <Star size={12} color={Tw.color.amber400} fill={Tw.color.amber400} />
          <Txt size="xs" weight="medium" tabular color={alpha(Tw.color.foreground, 0.8)}>
            {formatScore(average)}
          </Txt>
        </View>
      ) : community?.count ? (
        <Txt size="xs" color={Tw.color.mutedForeground}>
          Pas encore assez de notes ({community.count}/3)
        </Txt>
      ) : null}
      {myScore !== undefined ? (
        <Txt size="xs" tabular color={Tw.color.mutedForeground}>
          Ma note{' '}
          <Txt size="xs" weight="semibold">
            {myScore}
          </Txt>
          {gap !== undefined && gap !== 0 ? (
            <Txt size="xs" weight="medium" color={gap > 0 ? Tw.color.emerald500 : Tw.color.amber500}>
              {' '}({gap > 0 ? '+' : '−'}
              {formatScore(Math.abs(gap))})
            </Txt>
          ) : null}
        </Txt>
      ) : null}
    </View>
  );
}

const nameOf = (friend: IFriendEntry) => friend.displayName || friend.username;

function FriendAvatar({ friend, size }: Readonly<{ friend: IFriendEntry; size: number }>) {
  return (
    <View style={[styles.avatarRing, { width: size + 4, height: size + 4, borderRadius: (size + 4) / 2 }, friend.signature ? { backgroundColor: signatureRing(friend.signature)?.borderColor } : null]}>
      <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
        {friend.avatarUrl ? (
          <Image source={{ uri: friend.avatarUrl }} style={StyleSheet.absoluteFill} />
        ) : (
          <Txt size={size > 28 ? 'sm' : 'xs'} color={Tw.color.mutedForeground}>
            {nameOf(friend).charAt(0).toUpperCase()}
          </Txt>
        )}
      </View>
      <View style={[styles.avatarDot, { backgroundColor: LIST_STATUS_BAR[friend.status] }]} />
    </View>
  );
}

/**
 * Pastille d'amis d'une carte (`FriendsPill`) : avatars et moyenne, avatars seuls en `compact` (affiche, ligne) ; un appui ouvre, à la place du
 * menu du site, un tiroir avec le statut et la note de chacun comparés aux miens.
 */
export function FriendsPill({
  entry,
  social,
  kind,
  compact,
  max = 3,
}: Readonly<{ entry?: IListEntry | null; /** Amis qui ont l'œuvre quand elle n'est pas dans ma liste. */ social?: IFriendsOfMedia; kind: MediaKind; compact?: boolean; max?: number }>) {
  const [open, setOpen] = useState(false);
  const friends = entry?.friends ?? social?.friends;
  if (!friends?.length) return null;
  const summary = entry?.friends ? entry.friendsSummary : social?.summary;
  const scores = friends.map((f) => f.score).filter((s): s is number => !!s);
  const total = Math.max(summary?.count ?? 0, friends.length);
  const average = summary ? summary.average : scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : undefined;
  const completed = summary?.completed ?? friends.filter((f) => f.status === 'COMPLETED').length;
  const shown = friends.slice(0, max);
  const extra = total - shown.length;
  const mine = entry?.score && entry.score > 0 ? entry.score : undefined;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Voir ce qu'ont mis les ${total} amis qui ont cette œuvre`}
        onPress={() => setOpen(true)}
        hitSlop={8}
        style={styles.friendsPill}
      >
        <View style={styles.avatars}>
          {shown.map((friend, index) => (
            <View key={friend.memberId} style={index > 0 && styles.avatarOverlap}>
              <FriendAvatar friend={friend} size={compact ? 18 : 24} />
            </View>
          ))}
          {extra > 0 ? (
            <View style={[styles.avatarOverlap, styles.extra, compact && styles.extraCompact]}>
              <Txt size="10" weight="medium" color={Tw.color.mutedForeground}>
                +{extra}
              </Txt>
            </View>
          ) : null}
        </View>
        {average !== undefined && !compact ? (
          <View style={styles.inline}>
            <Star size={12} color={Tw.color.amber400} fill={Tw.color.amber400} />
            <Txt size="xs" weight="medium" tabular color={alpha(Tw.color.foreground, 0.8)}>
              {formatScore(average)}
            </Txt>
          </View>
        ) : null}
      </Pressable>
      <BottomSheet open={open} onClose={() => setOpen(false)}>
        <View style={styles.friendsSheet}>
          <Txt size="11" weight="medium" upper tracking={0.5} color={Tw.color.mutedForeground}>
            Amis · {total}
          </Txt>
          {entry ? (
            <View style={styles.meRow}>
              <View style={styles.meBadge}>
                <Txt size="10" weight="semibold" color={Tw.color.primaryForeground}>
                  Moi
                </Txt>
              </View>
              <Txt size="sm" weight="medium" style={styles.flex}>
                Ma liste
              </Txt>
              <ListStatusBadge status={entry.status} />
              <Txt size="sm" weight="semibold" tabular style={styles.friendScore}>
                {mine ? `★ ${mine}` : '–'}
              </Txt>
            </View>
          ) : null}
          {friends.map((friend) => {
            const done = kind === 'anime' ? friend.episodesWatched : friend.chaptersRead;
            const progress =
              friend.status === 'COMPLETED' || friend.status.startsWith('PLAN') || !done ? null : `${kind === 'anime' ? 'Ép.' : 'Ch.'} ${done}`;
            return (
              <View key={friend.memberId} style={styles.friendRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Profil de ${nameOf(friend)}`}
                  onPress={() => {
                    setOpen(false);
                    openMember(friend.username);
                  }}
                  style={styles.friendWho}
                >
                  <FriendAvatar friend={friend} size={32} />
                  <View style={styles.flex}>
                    <Txt size="sm" numberOfLines={1} color={signatureNameColor(friend.signature)}>
                      {nameOf(friend)}
                    </Txt>
                    {progress ? (
                      <Txt size="xs" tabular color={Tw.color.mutedForeground}>
                        {progress}
                      </Txt>
                    ) : null}
                  </View>
                </Pressable>
                <ListStatusBadge status={friend.status} />
                <View style={styles.friendScoreCol}>
                  <Txt size="sm" weight="semibold" tabular>
                    {friend.score ? `★ ${friend.score}` : '–'}
                  </Txt>
                  {!friend.score ? (
                    <Txt size="xs" color={Tw.color.mutedForeground}>
                      pas noté
                    </Txt>
                  ) : mine ? (
                    friend.score === mine ? (
                      <Txt size="xs" color={Tw.color.emerald500}>
                        même note
                      </Txt>
                    ) : (
                      <Txt size="xs" tabular color={Tw.color.mutedForeground}>
                        {friend.score - mine > 0 ? '+' : '−'}
                        {Math.abs(friend.score - mine)} pt
                      </Txt>
                    )
                  ) : null}
                </View>
              </View>
            );
          })}
          <View style={styles.friendsFooter}>
            <Txt size="xs" color={Tw.color.mutedForeground}>
              Moyenne des amis{' '}
              <Txt size="xs" weight="semibold">
                {average !== undefined ? `★ ${formatScore(average)}` : '–'}
              </Txt>
            </Txt>
            <Txt size="xs" color={Tw.color.mutedForeground}>
              {completed} terminé{completed > 1 ? 's' : ''}
            </Txt>
          </View>
        </View>
      </BottomSheet>
    </>
  );
}

interface ICardBaseProps {
  kind: MediaKind;
  media: IMedia;
  /** Mon entrée pour cette œuvre, s'il y en a une. */
  entry?: IListEntry | null;
  /** Amis qui ont l'œuvre (résultat de recherche) ; à défaut, ceux joints à mon entrée. */
  social?: IFriendsOfMedia;
  onPress?: () => void;
  /** Appui long : entre dans la sélection de Ma liste (E207). */
  onLongPress?: () => void;
}

/**
 * Carte en grille (`AnimeCard` / `MangaCard` par défaut) : affiche 3:4 avec format et public en haut, ma progression en
 * bas, puis le titre et le statut de diffusion.
 */
export function MediaGridCard({ kind, media, entry, social, onPress, onLongPress, dense }: Readonly<ICardBaseProps & { dense?: boolean }>) {
  const palette = usePalette();
  const year = media.date?.start ? String(new Date(media.date.start).getUTCFullYear()) : null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={mediaTitle(media)} onPress={onPress} onLongPress={onLongPress} style={({ pressed }) => [styles.gridCard, cardOverride(palette), pressed && styles.pressed]}>
      <View>
        <CardImage uri={media.posterUrl} kind={kind} style={styles.gridImage} />
        <PosterBadges kind={kind} media={media} />
        {entry ? <ListPill entry={entry} kind={kind} total={totalOf(kind, media)} onPoster foldWord={dense && !!(entry.friends ?? social?.friends)?.length} /> : null}
        <View style={styles.friendsOnPoster}>
          <FriendsPill entry={entry} social={social} kind={kind} compact max={dense && entry ? 1 : 2} />
        </View>
      </View>
      <View style={dense ? styles.gridBodyDense : styles.gridBody}>
        <Txt size={dense ? 'xs' : 'sm'} weight="semibold" numberOfLines={2}>
          {mediaTitle(media)}
        </Txt>
        <StatusLine media={media} extra={year} />
      </View>
    </Pressable>
  );
}

/** Ligne compacte (`AnimeCard.Inline`) : vignette, titre, statut de diffusion, bouton d'action. */
export function MediaRowCard({
  kind,
  media,
  entry,
  social,
  onPress,
  onLongPress,
  action,
  pill,
}: Readonly<ICardBaseProps & { action?: React.ReactNode; /** Ma progression en pastille, quand le bouton ne la dit pas. */ pill?: boolean }>) {
  const palette = usePalette();
  const format = formatDisplay(kind, media.format);
  const year = media.date?.start ? String(new Date(media.date.start).getUTCFullYear()) : null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={mediaTitle(media)} onPress={onPress} onLongPress={onLongPress} style={({ pressed }) => [styles.rowCard, cardOverride(palette), pressed && styles.pressed]}>
      <View>
        <CardImage uri={media.posterUrl} kind={kind} style={styles.rowImage} iconSize={18} />
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowMeta}>
          <ActIcon name={format.icon} color={format.color} />
          <Txt size="11" weight="semibold" color={Tw.color.mutedForeground} numberOfLines={1} style={styles.flex}>
            {format.label}
          </Txt>
        </View>
        <Txt size="sm" weight="semibold" numberOfLines={2}>
          {mediaTitle(media)}
        </Txt>
        <StatusLine media={media} extra={year} />
        {entry && pill ? <ListPill entry={entry} kind={kind} total={totalOf(kind, media)} /> : null}
      </View>
      <View style={styles.rowAction}>
        {action}
        <FriendsPill entry={entry} social={social} kind={kind} compact max={2} />
      </View>
    </Pressable>
  );
}

/** Bouton d'action d'une carte (`CardActions`, taille `sm`) : « Gérer dans ma liste » ou « Ajouter à ma liste ». */
export function CardActionButton({
  icon,
  label,
  onPress,
  variant = 'default',
}: Readonly<{ icon: 'edit' | 'add'; label: string; onPress: () => void; variant?: 'default' | 'secondary' }>) {
  const Icon = icon === 'edit' ? Pencil : Plus;
  return (
    <CardAction
      icon={Icon}
      accessibilityLabel={label}
      onPress={onPress}
      variant={variant}
    />
  );
}

/** « Ajouter » libellé, ou mon statut (« En cours · ép. 3 ») quand l'œuvre est dans ma liste (E208). */
export function CardListButton({ entry, onPress }: Readonly<{ entry?: IListEntry | null; onPress: () => void }>) {
  const label = entry ? entryShortLabel(entry) : 'Ajouter';
  return (
    <CardAction
      icon={entry ? undefined : Plus}
      leading={entry ? <ActIcon name={LIST_STATUS_META[entry.status].icon} size={15} color={LIST_STATUS_META[entry.status].color} /> : undefined}
      label={label}
      accessibilityLabel={entry ? `Modifier dans ma liste : ${label}` : 'Ajouter à ma liste'}
      onPress={onPress}
      variant={entry ? 'secondary' : 'default'}
      size="small"
      numberOfLines={1}
      style={styles.listButton}
    />
  );
}

interface IDetailedCardProps extends ICardBaseProps {
  /** Ma liste filtrée sur un statut : pas de pastille de statut sur la carte (E207). */
  hideStatus?: boolean;
  /** Résultat de recherche : une ligne « Série · 12 ép. · 2026 », les genres sur une ligne et l'action (E208). */
  result?: boolean;
  /** Résultat de recherche : nom du studio. */
  studio?: string;
  /** Genres déjà résolus (noms). */
  genres?: { id: string | number; name: string }[];
  /** Ma liste : la carte entière ouvre le tiroir et ne garde que la gestion (titre, format, progression, statut). */
  manage?: boolean;
  onListChange?: (patch: IEntryPatch) => void;
  onListEdit?: () => void;
  /** Bouton d'action (ajout ou gestion dans ma liste), en bas de la carte. */
  action?: React.ReactNode;
  /** Bandeau sous la carte (œuvre en attente de référencement, proposition rejetée). */
  footer?: React.ReactNode;
}

/**
 * Carte détaillée (`AnimeCard.InlineDetailed` / `MangaCard.InlineDetailed`), mode « Liste détaillée » des pages de
 * recherche et de ma liste. En recherche : badges statut / format / source / VF, épisodes, durée, saison, date,
 * diffusion, genres, synopsis ; toute la carte ouvre la fiche. Sur ma liste (`manage`) : titre, amis, format et total, notes,
 * bande de gestion.
 */
export function MediaDetailedCard({
  kind,
  media,
  entry,
  social,
  studio,
  onPress,
  onLongPress,
  genres,
  manage,
  onListChange,
  onListEdit,
  action,
  footer,
  result,
  hideStatus,
}: Readonly<IDetailedCardProps>) {
  const palette = usePalette();
  const anime = kind === 'anime';
  const total = totalOf(kind, media);
  const aired = airedFor(kind, media);
  const showBand = !result && !!entry && (!!onListChange || !!onListEdit);
  const compact = !!manage && showBand;
  const status = media.status;
  const sourceLabel = media.source ? SOURCE_LABELS[media.source] : null;
  const releaseDate = anime
    ? media.date?.startPrecision === 'year'
      ? formatStartDate(media.date.start, 'year')
      : formatReleaseDate(media.date?.start, media.date?.startPrecision)
    : media.date?.start
      ? String(new Date(media.date.start).getUTCFullYear())
      : null;
  const volumes = media.volumesInfo?.total;
  const season = seasonLabel(media.season);
  const broadcastDay = anime && status === 'AIRING' && media.format !== 'FILM' ? broadcastDayLabel(media) : null;
  const shownGenres = (genres ?? []).slice(0, 4);
  const formatLabel = media.format ? (anime ? ANIME_FORMAT_LABELS : MANGA_FORMAT_LABELS)[media.format] ?? media.format : undefined;

  const body = (
    <View style={styles.detailed}>
      <View>
        <CardImage uri={media.posterUrl} kind={kind} style={styles.detailedImage} />
        <PosterBadges kind={kind} media={media} />
      </View>
      <View style={styles.detailedBody}>
        <View style={styles.titleRow}>
          <Txt size="base" weight="semibold" numberOfLines={2} leading={1.375} style={styles.flex}>
            {mediaTitle(media)}
          </Txt>
          <FriendsPill entry={entry} social={social} kind={kind} />
        </View>
        {result ? (
          <>
            <Txt size="xs" color={Tw.color.mutedForeground} numberOfLines={1}>
              {[formatLabel, total ? `${total} ${anime ? 'ép.' : 'chap.'}` : null, studio].filter(Boolean).join(' · ')}
            </Txt>
            <StatusLine media={media} extra={media.date?.start ? String(new Date(media.date.start).getUTCFullYear()) : null} />
            {(genres ?? []).length > 0 ? (
              <Txt size="xs" color={Tw.color.mutedForeground} numberOfLines={1}>
                {(genres ?? []).map((genre) => genre.name).join(' · ')}
              </Txt>
            ) : null}
          </>
        ) : compact ? (
          <>
            <Txt size="xs" color={Tw.color.mutedForeground}>
              {[formatLabel, total ? `${total} ${anime ? 'ép.' : 'chap.'}` : null].filter(Boolean).join(' · ')}
            </Txt>
            <ScoreLine community={entry?.communityScore ?? media.communityScore} mine={entry?.score} />
          </>
        ) : (
          <>
            <StatusLine media={media} extra={season ?? releaseDate} />
            <Txt size="xs" color={Tw.color.mutedForeground}>
              {[formatLabel, anime ? sourceLabel : null, media.vf ? 'VF' : null].filter(Boolean).join(' · ')}
            </Txt>
            <View style={styles.metaRow}>
              {anime && total ? <Meta icon={Film} label={`${total} eps`} /> : null}
              {anime && media.episodesInfo?.durationMinutes ? <Meta icon={Clock} label={`${media.episodesInfo.durationMinutes} min`} /> : null}
              {!anime && media.chaptersInfo?.total ? <Meta icon={BookOpen} label={`${media.chaptersInfo.total} chap.`} /> : null}
              {!anime && volumes ? <Meta icon={Layers} label={`${volumes} vol.`} /> : null}
              {season && releaseDate ? <Meta icon={Calendar} label={releaseDate} /> : null}
            </View>
            {broadcastDay ? (
              <View style={styles.inline}>
                {media.episodesInfo?.broadcastPaused ? (
                  <Txt size="xs" color={Tw.color.mutedForeground}>
                    Diffusion en pause
                  </Txt>
                ) : (
                  <Meta icon={Calendar} label={`Tous les ${broadcastDay}s`} />
                )}
              </View>
            ) : null}
            {shownGenres.length > 0 ? (
              <View style={styles.genreRow}>
                {shownGenres.map((genre) => (
                  <View key={genre.id} style={styles.genre}>
                    <Txt size="10" numberOfLines={1}>
                      {genre.name}
                    </Txt>
                  </View>
                ))}
                {(genres?.length ?? 0) > 4 ? (
                  <Txt size="10" color={Tw.color.mutedForeground}>
                    +{(genres?.length ?? 0) - 4}
                  </Txt>
                ) : null}
              </View>
            ) : null}
            {media.synopsis && !showBand ? (
              <Txt size="xs" color={Tw.color.mutedForeground} numberOfLines={3} leading={1.625}>
                {media.synopsis}
              </Txt>
            ) : null}
          </>
        )}
        {entry && showBand ? (
          <ListEntryBand
            entry={entry}
            kind={kind}
            total={total}
            available={aired}
            onChange={onListChange}
            onEdit={onListEdit}
            interactiveChips={!manage}
            hideStatus={hideStatus}
          />
        ) : null}
        {!compact && action ? (
          <View style={styles.actionsRow}>
            <View style={styles.actionLeft}>{action}</View>
          </View>
        ) : null}
      </View>
    </View>
  );

  // Toute la carte ouvre la fiche (plus de bouton « Voir plus ») ; les boutons d'action et les pastilles de la liste gardent leur propre appui.
  const pressed = ({ pressed: down }: { pressed: boolean }) => down && { backgroundColor: alpha(Tw.color.accent, 0.25) };
  return (
    <View style={[styles.detailedCard, cardOverride(palette)]}>
      {compact ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Gérer ${mediaTitle(media)} dans ma liste`} onPress={onListEdit} onLongPress={onLongPress} style={pressed}>
          {body}
        </Pressable>
      ) : onPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Ouvrir ${mediaTitle(media)}`} onPress={onPress} onLongPress={onLongPress} style={pressed}>
          {body}
          {footer ? <View style={styles.cardFooter}>{footer}</View> : null}
        </Pressable>
      ) : (
        body
      )}
      {!onPress || compact ? (footer ? <View style={styles.cardFooter}>{footer}</View> : null) : null}
    </View>
  );
}

function Meta({ icon: Icon, label }: Readonly<{ icon: typeof Film; label: string }>) {
  return (
    <View style={styles.inline}>
      <Icon size={12} color={Tw.color.mutedForeground} />
      <Txt size="xs" color={Tw.color.mutedForeground}>
        {label}
      </Txt>
    </View>
  );
}

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
/** Jour de diffusion hebdomadaire (`getBroadcastDayLabel`) : celui de la première, si elle est datée au jour près. */
function broadcastDayLabel(media: IMedia): string | null {
  const start = media.date?.start;
  if (!start || (media.date?.startPrecision && media.date.startPrecision !== 'day')) return null;
  const date = new Date(start);
  return Number.isNaN(date.getTime()) ? null : WEEKDAYS[date.getDay()]!;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pressed: { opacity: 0.85 },
  image: { backgroundColor: Tw.color.muted, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  scoreLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 2 },
  // Grille
  gridCard: { ...Floating, overflow: 'hidden' },
  gridImage: { width: '100%', aspectRatio: 3 / 4, borderTopLeftRadius: Tw.radius.lg, borderTopRightRadius: Tw.radius.lg },
  gridBody: { padding: 8, gap: 4 },
  gridBodyDense: { padding: 6 },
  // Ligne compacte
  rowCard: { ...Floating, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8 },
  rowImage: { width: 48, height: 64, borderRadius: Tw.radius.lg },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowAction: { justifyContent: 'center', alignItems: 'flex-end', gap: 10 },
  friendsOnPoster: { position: 'absolute', right: 4, bottom: 4 },
  // Détaillée
  detailedCard: { ...Floating, overflow: 'hidden' },
  detailed: { flexDirection: 'row', gap: 12, padding: 12 },
  detailedImage: { width: 96, aspectRatio: 3 / 4, borderRadius: Tw.radius.md },
  detailedBody: { flex: 1, minWidth: 0, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 2 },
  genreRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  genre: { backgroundColor: alpha(Tw.color.accent, 0.4), paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8, paddingTop: 4, marginTop: 'auto' },
  actionLeft: { marginRight: 'auto' },
  cardFooter: { borderTopWidth: 1, borderColor: Tw.color.border, paddingHorizontal: 12, paddingVertical: 8 },
  // Amis
  friendsPill: { flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: -4 },
  avatars: { flexDirection: 'row', alignItems: 'center' },
  avatarOverlap: { marginLeft: -6 },
  avatarRing: { backgroundColor: Tw.color.card, alignItems: 'center', justifyContent: 'center' },
  avatar: { backgroundColor: Tw.color.input, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarDot: { position: 'absolute', right: 0, bottom: 0, width: 8, height: 8, borderRadius: 4, borderWidth: 2, borderColor: Tw.color.card },
  extra: { width: 24, height: 24, borderRadius: 12, backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Tw.color.card },
  extraCompact: { width: 22, height: 22, borderRadius: 11 },
  listButton: { alignSelf: 'flex-start' },
  friendsSheet: { paddingTop: 8, paddingBottom: 16, gap: 4 },
  meRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: Tw.radius.md, backgroundColor: alpha(Tw.color.accent, 0.4), paddingHorizontal: 4, paddingVertical: 6 },
  meBadge: { width: 24, height: 24, borderRadius: 12, backgroundColor: Tw.color.primary, alignItems: 'center', justifyContent: 'center' },
  friendScore: { width: 32, textAlign: 'right' },
  friendRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingVertical: 6 },
  friendWho: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  friendScoreCol: { width: 56, alignItems: 'flex-end' },
  friendsFooter: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, borderTopWidth: 1, borderColor: Tw.color.border, paddingHorizontal: 4, paddingTop: 8, marginTop: 4 },
});
