import { ActivityActionObj, type IActivity } from '@actunime/types';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Lock, Plus, Star } from 'lucide-react-native';
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ActIcon } from '@/components/act-icon';
import { ListPill, PosterBadges } from '@/components/cards/poster-badges';
import { AuraAvatar } from '@/components/member/aura-avatar';
import { Pressable } from '@/components/tap';
import { TierEmblem, UltinimeEmblem } from '@/components/tier-emblem';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import { entityRoute, parseDescribe } from '@/lib/activity-describe';
import type { IListEntry, IMedia } from '@/lib/api';
import { listStartCounts, describeListActivity, getActivityMedia, getTargetName, type IListActivitySummary } from '@/lib/list-activity';
import { LIST_STATUS_META } from '@/lib/list-status';
import { timeAgo } from '@/lib/notifications';
import { signatureCardTint, signatureNameColor } from '@/lib/signature';
import { STATE_COLOR } from '@/lib/state-tone';

const formatScore = (score: number) => String(score).replace('.', ',');

/** Fiche montrée en image : l'œuvre d'une activité de liste, ou la fiche que vise une proposition. */
function imageTarget(activity: IActivity) {
  if (!/^(LIST|FAVORIS|PROPOSAL)_/.test(activity.action)) return undefined;
  const targets = activity.targets ?? [];
  return targets.find((t) => t.relation === 'related') ?? targets.find((t) => t.relation === 'primary' && t.type !== 'ListEntry' && t.type !== 'Proposal');
}

function targetImage(target: unknown): string | undefined {
  const entity = target as { posterUrl?: string; avatarUrl?: string; logoUrl?: string; coverUrl?: string } | null | undefined;
  return entity?.posterUrl ?? entity?.avatarUrl ?? entity?.logoUrl ?? entity?.coverUrl ?? undefined;
}

/** Fin inconnue : la barre s'estompe au lieu d'annoncer un pourcentage. */
function FadingBar({ color }: Readonly<{ color: string }>) {
  const id = `f${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width="100%" height={6}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0.35" stopColor={color} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={6} rx={3} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Où en est le membre : d'où il vient (estompé), ce qu'il vient d'avancer (plein), puis sa note. */
function ActivityProgress({ summary }: Readonly<{ summary: IListActivitySummary }>) {
  const { progress, score, kind } = summary;
  if (!progress && !score) return null;
  const scale = progress && (progress.total ?? progress.available);
  const unit = kind === 'anime' ? 'ép.' : 'ch.';
  return (
    <View style={styles.progress}>
      {progress ? (
        <>
          <View style={[styles.bar, scale ? styles.track : null]}>
            {scale ? (
              <>
                <View style={{ width: `${(progress.from / scale) * 100}%`, backgroundColor: STATE_COLOR[progress.tone], opacity: progress.done > progress.from ? 0.45 : 1 }} />
                <View style={{ width: `${((progress.done - progress.from) / scale) * 100}%`, backgroundColor: STATE_COLOR[progress.tone] }} />
              </>
            ) : (
              <FadingBar color={STATE_COLOR[progress.tone]} />
            )}
          </View>
          <Txt size="xs" weight="semibold" tabular>
            {progress.total ? `${progress.done}/${progress.total} ${unit}` : `${progress.done} ${unit}`}
          </Txt>
        </>
      ) : null}
      {score ? (
        <View style={styles.score} accessible accessibilityLabel={`Note : ${formatScore(score.value)} sur 10`}>
          <Star size={12} color={Tw.color.amber400} fill={Tw.color.amber400} />
          <Txt size="xs" weight="semibold" tabular color={Tw.color.amber400} numberOfLines={1}>
            {`${score.from ? `${formatScore(score.from)} → ` : ''}${formatScore(score.value)}/10`}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

interface IActivityCardProps {
  activity: IActivity;
  /** Sur la fiche elle-même : ni image, ni titre, ni bouton qui la répéteraient. */
  onOwnPage?: boolean;
  /** Mon entrée sur l'œuvre : ma progression remplace « Ajouter ». */
  myEntry?: IListEntry | null;
  /** Ajoute l'œuvre à ma liste ou ouvre mon entrée ; sans lui, rien n'est proposé. */
  onMyList?: () => void;
}

/**
 * Carte d'une activité (`ActivityCard` du site, E248) : ce qui s'est passé, l'œuvre, l'avancée en barre, puis le membre.
 * Hauteur minimale selon l'image : affiche en 2:3 pour un anime ou un manga, carré pour les autres fiches.
 */
export function ActivityCard({ activity, onOwnPage, myEntry, onMyList }: Readonly<IActivityCardProps>) {
  const summary = describeListActivity(activity);
  const target = onOwnPage ? undefined : imageTarget(activity);
  const media = getActivityMedia(activity);
  const kind = media?.type === 'Manga' ? 'manga' : 'anime';
  const route = target && entityRoute(target.type, target.targetId);
  const name = getTargetName(target);
  const image = targetImage(target?.target);
  const author = activity.author;
  const hidden = !!author?.isAnonymous;
  const authorName = hidden ? 'Membre privé' : (author?.displayName ?? '');
  const isArrival = activity.action === 'AUTH_REGISTER';
  const started = activity.action === 'LIST_START';
  const fixedLabel = isArrival ? 'Vient de rejoindre Actunime' : started ? 'A commencé sa liste' : undefined;
  const label = summary?.headline ?? fixedLabel ?? (ActivityActionObj as Record<string, string>)[activity.action] ?? activity.action;
  const status = summary?.status && LIST_STATUS_META[summary.status];
  const describe = !isArrival && !(summary && (name || onOwnPage)) ? (started ? listStartCounts(activity.metadata) : activity.describe) : undefined;

  const member = author ? (
    <Pressable
      accessibilityRole={hidden ? undefined : 'link'}
      accessibilityLabel={hidden ? authorName : `Profil de ${authorName}`}
      disabled={hidden || !author.username}
      hitSlop={10}
      onPress={() => router.push({ pathname: '/member/[username]', params: { username: author.username } })}
      style={styles.member}
    >
      {hidden ? (
        <View style={styles.hidden}>
          <Lock size={12} color={Tw.color.mutedForeground} />
        </View>
      ) : (
        <AuraAvatar uri={author.avatarUrl} name={authorName} size={24} radius={12} signature={author.signature} tier={author.contributionTier} />
      )}
      <Txt size="xs" weight="semibold" numberOfLines={1} color={hidden ? Tw.color.mutedForeground : signatureNameColor(author.signature)} style={styles.shrink}>
        {authorName}
      </Txt>
      {author.signature?.isSupporter ? <UltinimeEmblem size={14} /> : null}
      {author.contributionTier ? <TierEmblem tier={author.contributionTier} size={16} /> : null}
    </Pressable>
  ) : null;

  return (
    <Pressable
      accessibilityRole={route ? 'button' : undefined}
      disabled={!route}
      onPress={() => router.push(route as Href)}
      style={[styles.card, signatureCardTint(author?.signature), { minHeight: !target ? 98 : media ? 137 : 120 }]}
    >
      {target ? (
        <View style={{ width: media ? 90 : 118, backgroundColor: Tw.color.muted }}>
          {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
          {media ? <PosterBadges kind={kind} media={(media.target ?? {}) as unknown as IMedia} /> : null}
        </View>
      ) : null}
      <View style={styles.body}>
        <View style={styles.head}>
          {summary ? (
            <View style={styles.nudge}>
              <ActIcon name={summary.icon} size={16} color={summary.tone ? STATE_COLOR[summary.tone] : undefined} />
            </View>
          ) : null}
          <Txt size="sm" weight="semibold" style={styles.flex}>
            {label}
            {status ? (
              <Txt size="sm" weight="medium" color={Tw.color.mutedForeground}>
                {` · ${status.short}`}
              </Txt>
            ) : null}
          </Txt>
          <Txt size="xs" color={Tw.color.mutedForeground} style={styles.nudge}>
            {timeAgo(activity.createdAt)}
          </Txt>
        </View>
        {name ? (
          <Txt size="sm" weight="semibold" color={Tw.color.primary} numberOfLines={2}>
            {name}
          </Txt>
        ) : null}
        {summary ? <ActivityProgress summary={summary} /> : null}
        {describe ? (
          <Txt size="sm" color={Tw.color.mutedForeground}>
            {parseDescribe(describe).map((segment, index) =>
              segment.route ? (
                <Txt key={index} size="sm" weight="semibold" color={Tw.color.primary} accessibilityRole="link" onPress={() => router.push(segment.route as Href)}>
                  {segment.text}
                </Txt>
              ) : (
                segment.text
              ),
            )}
          </Txt>
        ) : null}
        {member || (onMyList && media) ? (
          <View style={styles.foot}>
            {member ?? <View />}
            {onMyList && target && media && activity.action !== 'LIST_REMOVE' ? (
              <Pressable accessibilityRole="button" accessibilityLabel={myEntry ? `Ma liste : ${name ?? 'cette œuvre'}` : `Ajouter ${name ?? 'cette œuvre'} à ma liste`} hitSlop={11} onPress={onMyList}>
                {myEntry ? (
                  <ListPill markMine entry={myEntry} kind={kind} total={summary?.progress?.total} />
                ) : (
                  <View style={styles.add}>
                    <Plus size={14} color="#fff" />
                    <Txt size="11" weight="semibold" color="#fff">
                      Ajouter
                    </Txt>
                  </View>
                )}
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  card: { flexDirection: 'row', overflow: 'hidden', borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: Tw.color.border, backgroundColor: Tw.color.card },
  body: { flex: 1, minWidth: 0, justifyContent: 'space-between', gap: 6, paddingHorizontal: 10, paddingVertical: 8 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  nudge: { marginTop: 2 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  score: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  bar: { flex: 1, minWidth: 48, maxWidth: 224, height: 6, borderRadius: 3, overflow: 'hidden', flexDirection: 'row' },
  track: { backgroundColor: Tw.color.muted },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  member: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4 },
  hidden: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: Tw.color.muted },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.82)' },
});
