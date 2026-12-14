import { ActivityReactionArray, ActivityReactionObj, type IActivity, type IActivityLikeResult } from '@actunime/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SmilePlus } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { AuraAvatar } from '@/components/member/aura-avatar';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Selected, Tw } from '@/constants/theme';
import { api, type INewsArticle } from '@/lib/api';

const NEWS_ANONYMOUS_AUTHOR = 'Rédaction Actunime';

type IReaction = (typeof ActivityReactionArray)[number];

const activityKey = (id: string) => ['activity', id] as const;

/** Activité qui porte les réactions d'une actu (E200), partagée entre la carte du rail et la page de l'actu. */
export function useNewsActivity(activityId?: string | null) {
  return useQuery({ queryKey: activityKey(activityId ?? ''), queryFn: () => api.getActivity(activityId!), enabled: !!activityId, staleTime: 60_000 });
}

/** Réactions posées, de la plus fréquente à la plus rare. */
function reactionEntries(activity: IActivity): [IReaction, number][] {
  const likesCount = activity.likesCount ?? 0;
  return (Object.entries(activity.reactionCounts ?? (likesCount > 0 ? { LIKE: likesCount } : {})) as [IReaction, number][])
    .filter(([reaction, n]) => n > 0 && reaction in ActivityReactionObj)
    .sort((a, b) => b[1] - a[1]);
}

/** Résumé des réactions d'une carte (« ❤️ 4 🔥 2 ») ; rien tant que personne n'a réagi. */
export function ReactionSummary({ activityId }: Readonly<{ activityId?: string | null }>) {
  const activity = useNewsActivity(activityId);
  if (!activity.data) return null;
  const entries = reactionEntries(activity.data).slice(0, 3);
  if (entries.length === 0) return null;
  return (
    <Txt size="xs" tabular color={Tw.color.mutedForeground} accessibilityLabel={`${activity.data.likesCount ?? 0} réactions`}>
      {entries.map(([reaction, n]) => `${ActivityReactionObj[reaction].emoji} ${n}`).join('  ')}
    </Txt>
  );
}

/** Signature d'une actu (`NewsByline` du site) : l'auteur et son avatar, vers son profil ; sinon la rédaction. */
export function NewsByline({ article }: Readonly<{ article: INewsArticle }>) {
  const author = article.author;
  if (!author?.username) {
    return (
      <Txt size="sm" color={Tw.color.mutedForeground}>
        {NEWS_ANONYMOUS_AUTHOR}
      </Txt>
    );
  }
  const name = author.displayName || author.username;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Par ${name}`}
      onPress={() => router.push({ pathname: '/member/[username]', params: { username: author.username } })}
      style={styles.byline}
    >
      <Txt size="sm" color={Tw.color.mutedForeground}>
        Par
      </Txt>
      <AuraAvatar uri={author.avatarUrl} name={name} size={24} radius={12} signature={author.signature} />
      <Txt size="sm" weight="medium" numberOfLines={1} style={styles.shrink}>
        {name}
      </Txt>
    </Pressable>
  );
}

function applyResult(activity: IActivity, result: IActivityLikeResult): IActivity {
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
export function NewsReactions({ activityId }: Readonly<{ activityId: string }>) {
  const queryClient = useQueryClient();
  const activity = useNewsActivity(activityId);
  const [picking, setPicking] = useState(false);
  const [likersOpen, setLikersOpen] = useState(false);
  const [pending, setPending] = useState(false);

  if (!activity.data) return null;
  const data = activity.data;
  const viewerReaction = data.viewerReaction ?? (data.viewerHasLiked ? 'LIKE' : null);
  const entries = reactionEntries(data);
  const likers = data.recentLikers ?? [];

  const choose = async (reaction: IReaction) => {
    if (pending) return;
    setPicking(false);
    setPending(true);
    try {
      const result = reaction === viewerReaction ? await api.removeActivityReaction(activityId) : await api.reactToActivity(activityId, reaction);
      queryClient.setQueryData<IActivity>(activityKey(activityId), (old) => (old ? applyResult(old, result) : old));
    } finally {
      setPending(false);
      void queryClient.invalidateQueries({ queryKey: activityKey(activityId) });
    }
  };

  return (
    <View style={styles.reactions}>
      <View style={styles.row}>
        {likers.length > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Voir qui a réagi à cette actualité" onPress={() => setLikersOpen(true)} style={styles.stack}>
            {likers.slice(0, 3).map((member, i) => (
              <AuraAvatar key={member.id} uri={member.avatarUrl} name={member.displayName || member.username} size={24} radius={12} style={i > 0 ? styles.stacked : undefined} />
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
              accessibilityLabel={`${ActivityReactionObj[reaction].label} : ${n}${mine ? ' (ma réaction)' : ''}`}
              onPress={() => void choose(reaction)}
              style={[styles.chip, mine ? styles.chipMine : null]}
            >
              <Txt size="base">{ActivityReactionObj[reaction].emoji}</Txt>
              <Txt size="sm" tabular color={mine ? Selected.color : Tw.color.mutedForeground}>
                {n}
              </Txt>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={viewerReaction ? 'Changer ma réaction' : 'Réagir'}
          accessibilityState={{ expanded: picking }}
          onPress={() => setPicking((open) => !open)}
          style={[styles.chip, styles.react]}
        >
          {pending ? <ActivityIndicator size="small" color={Tw.color.mutedForeground} /> : <SmilePlus size={18} color={Tw.color.mutedForeground} />}
          {entries.length === 0 ? (
            <Txt size="sm" color={Tw.color.mutedForeground}>
              Réagir
            </Txt>
          ) : null}
        </Pressable>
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
                accessibilityLabel={selected ? `Retirer : ${ActivityReactionObj[reaction].label}` : ActivityReactionObj[reaction].label}
                onPress={() => void choose(reaction)}
                style={[styles.pick, selected ? styles.pickOn : null]}
              >
                <Txt size="xl">{ActivityReactionObj[reaction].emoji}</Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <ReactionsSheet activityId={activityId} open={likersOpen} onClose={() => setLikersOpen(false)} />
    </View>
  );
}

/** Qui a réagi à l'actu (`ActivityLikesDialog` du site), chaque membre vers son profil. */
function ReactionsSheet({ activityId, open, onClose }: Readonly<{ activityId: string; open: boolean; onClose: () => void }>) {
  const likes = useQuery({ queryKey: ['activity', activityId, 'likes'], queryFn: () => api.getActivityReactions(activityId), enabled: open });
  return (
    <BottomSheet open={open} onClose={onClose} title="Réactions à cette actualité">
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
                  router.push({ pathname: '/member/[username]', params: { username: member.username } });
                }}
                style={styles.liker}
              >
                <AuraAvatar uri={member.avatarUrl} name={name} size={36} radius={18} signature={member.signature} />
                <Txt size="sm" weight="medium" numberOfLines={1} style={styles.shrink}>
                  {name}
                </Txt>
                <Txt size="lg">{ActivityReactionObj[(like.reaction ?? 'LIKE') as IReaction].emoji}</Txt>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, flexShrink: 1 },
  reactions: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  stack: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingRight: 4 },
  stacked: { marginLeft: -8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, borderColor: Tw.color.border, paddingHorizontal: 12, minHeight: 40 },
  chipMine: { borderColor: Selected.borderColor, backgroundColor: Selected.backgroundColor },
  react: { minWidth: 44, justifyContent: 'center' },
  picker: { alignSelf: 'flex-start', flexDirection: 'row', gap: 4, padding: 6, borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: Tw.color.border, backgroundColor: Tw.color.card },
  pick: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Tw.radius.md },
  pickOn: { backgroundColor: Selected.backgroundColor, borderWidth: 1, borderColor: Selected.borderColor },
  likers: { gap: 4, paddingBottom: 16 },
  liker: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
});
