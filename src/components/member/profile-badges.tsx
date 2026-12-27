import { ContributionTiers, contributionTierOf, type IBadgeMember } from '@actunime/types';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Pill } from '@/components/media/detail-parts';
import { Pressable } from '@/components/tap';
import { TierEmblem, UltinimeEmblem } from '@/components/tier-emblem';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';
import { tierOfBadges } from '@/lib/aura';

const SUPPORTER_BADGE_NAME = 'supporter';
const ULTINIME_COLOR = '#7fd0f2';
// Fond sombre sous la teinte : la pastille reste lisible sur une bannière ou une image de thème chargée (L1).
const BACKGROUND = alpha('#000000', 0.6);

/**
 * Badges d'un profil (`ProfileTopBadge` du site) : l'emblème du palier de contribution le plus haut, celui d'Ultinime,
 * puis les autres en étiquettes. Un appui mène à ce que donnent les paliers, ou l'offre.
 */
export function ProfileBadges({ badges }: Readonly<{ badges: readonly IBadgeMember[] | null | undefined }>) {
  const router = useRouter();
  const tier = tierOfBadges(badges);
  const current = tier > 0 ? ContributionTiers[tier - 1] : undefined;
  const others = (badges ?? []).filter((entry) => entry.badge?.label && contributionTierOf(entry.badge.name) === 0);
  if (!current && others.length === 0) return null;
  return (
    <View style={styles.row}>
      {current ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`Palier ${current.label}, voir tous les paliers`} hitSlop={8} onPress={() => router.push('/contributeurs')} style={[styles.badge, { borderColor: alpha(current.color, 0.5) }]}>
          <TierEmblem tier={tier} size={24} />
          <Txt size="xs" weight="semibold" color={current.color}>
            {current.label}
          </Txt>
        </Pressable>
      ) : null}
      {others.map((entry) => {
        const badge = entry.badge!;
        if (badge.name === SUPPORTER_BADGE_NAME) {
          return (
            <Pressable key={entry.id} accessibilityRole="link" accessibilityLabel="Ultinime, voir ce que l’offre apporte" hitSlop={8} onPress={() => router.push('/settings/soutenir')} style={[styles.badge, { borderColor: alpha(ULTINIME_COLOR, 0.5) }]}>
              <UltinimeEmblem size={20} />
              <Txt size="xs" weight="semibold" color={ULTINIME_COLOR}>
                Ultinime
              </Txt>
            </Pressable>
          );
        }
        const color = badge.color ?? Tw.color.primary;
        return <Pill key={entry.id} label={badge.label} color={color} background={BACKGROUND} border={alpha(color, 0.6)} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  badge: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 6, paddingRight: 12, borderRadius: 16, borderWidth: 1, backgroundColor: BACKGROUND },
});
