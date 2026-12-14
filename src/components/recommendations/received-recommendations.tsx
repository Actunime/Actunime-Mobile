import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Bookmark, Clock, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CardAction } from '@/components/cards/card-action';
import { ManageEntry } from '@/components/list/manage-entry';
import { openMedia } from '@/components/media-row';
import { AuraAvatar } from '@/components/member/aura-avatar';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';
import { api } from '@/lib/api';
import { useEntryForMedia, useMedia } from '@/lib/queries';
import { errorMessage } from '@/components/states';
import { RECOMMENDATION_REASONS, recommendationPoster, recommendationSender, recommendationTitle, type IRecommendation, type IRecommendationAnswer } from '@/lib/recommendations';
import { signatureNameColor } from '@/lib/signature';
import { Pill } from '@/components/media/detail-parts';

/** Recommandations reçues en attente de réponse, avec leurs trois réponses (`ReceivedRecommendations` du site). */
export const useReceivedRecommendations = () =>
  useQuery({ queryKey: ['recommendations', 'received'], queryFn: () => api.getReceivedRecommendations('PENDING'), staleTime: 60_000, retry: false });

function RecommendationCard({ rec }: Readonly<{ rec: IRecommendation }>) {
  const client = useQueryClient();
  const respond = useMutation({
    mutationFn: (status: IRecommendationAnswer) => api.respondToRecommendation(rec.id, status),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['recommendations'] }),
  });
  const kind = rec.mediaType === 'Anime' ? 'anime' : 'manga';
  const poster = recommendationPoster(rec);
  const busy = respond.isPending;
  // « Ma liste » ouvre le choix du statut : rien n'est ajouté avant ce choix (PO, 2026-12-14). La réponse « ajoutée »
  // ne part qu'une fois l'œuvre dans ma liste : ajoutée depuis le tiroir, ou déjà présente quand on le ferme.
  const [manageOpen, setManageOpen] = useState(false);
  const media = useMedia(kind, manageOpen ? rec.mediaId : undefined);
  const entry = useEntryForMedia(manageOpen ? rec.mediaId : undefined);
  const accepted = useRef(false);
  const accept = () => {
    if (accepted.current) return;
    accepted.current = true;
    respond.mutate('ACCEPTED', { onError: () => (accepted.current = false) });
  };
  const closeManage = () => {
    setManageOpen(false);
    if (entry.data) accept();
  };
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ouvrir ${recommendationTitle(rec)}`} onPress={() => openMedia(kind, rec.mediaId)} style={styles.poster}>
        {poster ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      </Pressable>
      <View style={styles.body}>
        <View style={styles.sender}>
          {rec.from ? <AuraAvatar uri={rec.from.avatarUrl} name={recommendationSender(rec)} size={24} radius={12} signature={rec.from.signature} tier={rec.from.contributionTier} /> : null}
          <Txt size="sm" numberOfLines={2} style={styles.flex}>
            <Txt size="sm" weight="semibold" color={signatureNameColor(rec.from?.signature)}>
              {recommendationSender(rec)}
            </Txt>{' '}
            te recommande{' '}
            <Txt size="sm" weight="semibold" onPress={() => openMedia(kind, rec.mediaId)}>
              {recommendationTitle(rec)}
            </Txt>
          </Txt>
        </View>
        <Txt size="xs" color={Tw.color.mutedForeground}>
          {RECOMMENDATION_REASONS[rec.reason]}
        </Txt>
        {rec.message ? (
          <Txt size="sm" color={Tw.color.mutedForeground} style={styles.message}>
            « {rec.message} »
          </Txt>
        ) : null}
        {respond.isError ? (
          <Txt size="xs" color={Tw.color.destructive}>
            {errorMessage(respond.error)}
          </Txt>
        ) : null}
        {media.isError ? (
          <Txt size="xs" color={Tw.color.destructive}>
            {errorMessage(media.error)}
          </Txt>
        ) : null}
        <View style={styles.actions}>
          <CardAction icon={Bookmark} label="Ma liste" size="small" accessibilityLabel={`Ajouter ${recommendationTitle(rec)} à ma liste`} disabled={busy} onPress={() => setManageOpen(true)} />
          <Pressable accessibilityRole="button" disabled={busy} hitSlop={6} onPress={() => respond.mutate('LATER')} style={[styles.action, busy && styles.disabled]}>
            <Clock size={14} color={Tw.color.foreground} />
            <Txt size="xs" weight="medium">
              Plus tard
            </Txt>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} hitSlop={6} onPress={() => respond.mutate('DECLINED')} style={[styles.action, busy && styles.disabled]}>
            <X size={14} color={Tw.color.mutedForeground} />
            <Txt size="xs" weight="medium" color={Tw.color.mutedForeground}>
              Pas pour moi
            </Txt>
          </Pressable>
        </View>
      </View>
      <ManageEntry kind={kind} media={media.data ?? null} entry={entry.data ?? null} open={manageOpen && !!media.data && !entry.isPending} onClose={closeManage} onSaved={accept} />
    </View>
  );
}

/** Carte « Recommandé par tes amis » : rien tant qu'il n'y en a pas (ou si l'API ne connaît pas encore les recommandations). */
export function ReceivedRecommendations() {
  const { data } = useReceivedRecommendations();
  const items = data?.results ?? [];
  if (items.length === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.title}>
        <Txt size="lg" weight="semibold">
          Recommandé par tes amis
        </Txt>
        <Pill label={String(items.length)} color={Tw.color.primary} background="rgba(0,153,255,0.12)" border="rgba(0,153,255,0.35)" />
      </View>
      {items.map((rec) => (
        <RecommendationCard key={rec.id} rec={rec} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 8 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: Tw.radius.xl, backgroundColor: Tw.color.card },
  poster: { width: 64, height: 96, borderRadius: Tw.radius.md, overflow: 'hidden', backgroundColor: Tw.color.muted },
  body: { flex: 1, gap: 6 },
  sender: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  message: { fontStyle: 'italic' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 10, borderRadius: Tw.radius.lg, backgroundColor: alpha(Tw.color.input, 0.3), borderWidth: 1, borderColor: Tw.color.input },
  disabled: { opacity: 0.5 },
});
