import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ThumbsUp } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';
import { api, type MediaKind } from '@/lib/api';
import { useAuth } from '@/lib/auth-store';

export interface ITagVote {
  id: number;
  name: string;
  count: number;
  spoiler?: boolean;
}

const RANKED = 5;

/**
 * Tags d'une fiche classés par votes, comme `TagVoteList` du site : les cinq premiers en lignes avec une barre de
 * consensus et « Voter » écrit en toutes lettres, les suivants en pastilles qui votent au toucher, les tags spoiler
 * derrière un lien. Un visiteur voit les tags sans pouvoir voter.
 */
export function TagVotes({ kind, mediaId, tags }: Readonly<{ kind: MediaKind; mediaId: string; tags: ITagVote[] }>) {
  const { auth } = useAuth();
  const queryClient = useQueryClient();
  const [showSpoilers, setShowSpoilers] = useState(false);
  const key = ['tag-votes', kind, mediaId];
  const mine = useQuery({ queryKey: key, queryFn: () => api.getMyTagVotes(kind, mediaId), enabled: !!auth });
  const vote = useMutation({
    mutationFn: (tagId: number) => api.voteTag(kind, mediaId, tagId),
    onMutate: (tagId) => {
      const before = queryClient.getQueryData<number[]>(key) ?? [];
      queryClient.setQueryData<number[]>(key, before.includes(tagId) ? before.filter((t) => t !== tagId) : [...before, tagId]);
      return { before };
    },
    onError: (_error, _tagId, context) => queryClient.setQueryData(key, context?.before ?? []),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });

  const voted = new Set(mine.data ?? []);
  const sorted = [...tags].sort((a, b) => b.count - a.count);
  const visible = sorted.filter((tag) => !tag.spoiler);
  const spoilers = sorted.filter((tag) => tag.spoiler);
  const ranked = visible.slice(0, RANKED);
  const others = [...visible.slice(RANKED), ...(showSpoilers ? spoilers : [])];
  const max = Math.max(1, ...sorted.map((tag) => tag.count));
  const canVote = !!auth;

  return (
    <View style={styles.root}>
      {ranked.map((tag) => {
        const on = voted.has(tag.id);
        return (
          <View key={tag.id} style={styles.row}>
            <View style={styles.rowText}>
              <Txt size="sm" weight="semibold">
                {tag.name}
              </Txt>
              <View style={styles.bar} accessibilityLabel={`${tag.count} vote${tag.count > 1 ? 's' : ''}`}>
                <View style={[styles.fill, { width: `${Math.max(4, Math.round((tag.count / max) * 100))}%`, backgroundColor: on ? Tw.color.primary : alpha(Tw.color.primary, 0.5) }]} />
              </View>
            </View>
            {canVote ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={on ? `Retirer mon vote pour ${tag.name}` : `Voter pour ${tag.name}`}
                onPress={() => vote.mutate(tag.id)}
                style={[styles.vote, on ? styles.voteOn : styles.voteOff]}
              >
                {on ? <Check size={14} color={Tw.color.primaryForeground} /> : <ThumbsUp size={14} color={Tw.color.foreground} />}
                <Txt size="xs" weight="semibold" color={on ? Tw.color.primaryForeground : Tw.color.foreground}>
                  {on ? 'Voté' : 'Voter'}
                </Txt>
              </Pressable>
            ) : null}
          </View>
        );
      })}
      {others.length ? (
        <View style={styles.others}>
          {ranked.length ? (
            <Txt size="xs" weight="semibold" color={Tw.color.mutedForeground} style={styles.caption}>
              AUTRES TAGS
            </Txt>
          ) : null}
          <View style={styles.wrap}>
            {others.map((tag) => {
              const on = voted.has(tag.id);
              return (
                <Pressable
                  key={tag.id}
                  disabled={!canVote}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={on ? `Retirer mon vote pour ${tag.name}` : `Voter pour ${tag.name}`}
                  onPress={() => vote.mutate(tag.id)}
                  style={[styles.chip, on ? styles.chipOn : styles.chipOff]}
                >
                  {canVote ? (on ? <Check size={12} color={Tw.color.foreground} /> : <Txt size="xs" color={Tw.color.mutedForeground}>+</Txt>) : null}
                  <Txt size="xs" color={on ? Tw.color.foreground : Tw.color.mutedForeground}>
                    {tag.name}
                  </Txt>
                  <Txt size="xs" color={Tw.color.mutedForeground}>
                    {tag.count}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
      {spoilers.length ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showSpoilers }} onPress={() => setShowSpoilers((value) => !value)} style={styles.spoiler}>
          <Txt size="xs" color={Tw.color.primary} style={styles.underline}>
            {showSpoilers ? 'Masquer' : 'Afficher'} {spoilers.length} tag{spoilers.length > 1 ? 's' : ''} spoiler
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowText: { flex: 1, gap: 6 },
  bar: { height: 6, borderRadius: Tw.radius.full, backgroundColor: alpha(Tw.color.foreground, 0.1), overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Tw.radius.full },
  vote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minWidth: 84, minHeight: 44, paddingHorizontal: 12, borderRadius: Tw.radius.md, borderWidth: 1 },
  voteOn: { backgroundColor: Tw.color.primary, borderColor: Tw.color.primary },
  voteOff: { borderColor: Tw.color.border },
  others: { gap: 6 },
  caption: { letterSpacing: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingHorizontal: 10, borderRadius: Tw.radius.full, borderWidth: 1 },
  chipOn: { borderColor: Tw.color.primary, backgroundColor: alpha(Tw.color.primary, 0.15) },
  chipOff: { borderColor: Tw.color.border },
  spoiler: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
});
