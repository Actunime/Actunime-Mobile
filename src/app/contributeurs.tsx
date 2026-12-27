import { ContributionTiers, TIER_PERKS } from '@actunime/types';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { openMember } from '@/components/member/open-member';
import { SectionGrid } from '@/components/media/detail-parts';
import { Segmented } from '@/components/segmented';
import { SettingsCard, SettingsPage } from '@/components/settings/settings-ui';
import { useLayout } from '@/hooks/use-layout';
import { EmptyState, ErrorState, Loading } from '@/components/states';
import { Pressable } from '@/components/tap';
import { TierEmblem } from '@/components/tier-emblem';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import { api } from '@/lib/api';

type Period = 'week' | 'month' | 'all';
const PERIODS: { value: Period; label: string }[] = [
  { value: 'week', label: 'Semaine' },
  { value: 'month', label: 'Mois' },
  { value: 'all', label: 'Tout' },
];

/** Contributeurs (`/communaute/contributeurs` et `/paliers` du site) : le classement de la période et les paliers « Éclaireur ». */
export default function ContributorsScreen() {
  const [period, setPeriod] = useState<Period>('month');
  // Tablette : classement sur deux colonnes en portrait ; en paysage, classement et paliers côte à côte (M-9).
  const { tablet, landscape } = useLayout();
  const sideBySide = tablet && landscape;
  const board = useQuery({ queryKey: ['contributors', period], queryFn: () => api.getContributorsLeaderboard(period), staleTime: 5 * 60_000 });

  return (
    <SettingsPage wide title="Contributeurs" description="Les membres qui font grandir Actunime : fiches proposées et validées.">
      <Segmented label="Période" options={PERIODS} value={period} onChange={setPeriod} />

      <SectionGrid columns={sideBySide ? 2 : 1}>
      {board.isPending ? (
        <Loading />
      ) : board.isError ? (
        <ErrorState error={board.error} onRetry={() => void board.refetch()} />
      ) : board.data.results.length === 0 ? (
        <EmptyState title="Personne pour l’instant" hint="Les contributions validées de la période apparaissent ici." />
      ) : (
        <View style={[styles.list, tablet && !sideBySide && styles.listWide]}>
          {board.data.results.map((entry) => {
            const tier = entry.tier > 0 ? ContributionTiers[entry.tier - 1] : null;
            const name = entry.displayName ?? entry.username ?? 'Membre privé';
            return (
              <Pressable key={entry.authorId} accessibilityRole="button" disabled={!entry.username} onPress={() => entry.username && openMember(entry.username)} style={[styles.row, tablet && !sideBySide && styles.rowHalf]}>
                <Txt size="sm" weight="bold" color={Tw.color.mutedForeground} style={styles.rank}>
                  {entry.rank}
                </Txt>
                <View style={styles.avatar}>
                  {entry.avatar ? <Image source={{ uri: entry.avatar }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Txt weight="bold">{name.slice(0, 1).toUpperCase()}</Txt>}
                </View>
                <View style={styles.flex}>
                  <Txt size="sm" weight="semibold" numberOfLines={1}>
                    {name}
                  </Txt>
                  <Txt size="xs" color={tier?.color ?? Tw.color.mutedForeground}>
                    {tier ? `${tier.label} · ` : ''}
                    {entry.approvedCount} validée{entry.approvedCount > 1 ? 's' : ''}
                  </Txt>
                </View>
                <Txt size="sm" weight="bold">
                  {entry.points} pts
                </Txt>
              </Pressable>
            );
          })}
        </View>
      )}

      <SettingsCard>
        <Txt size="base" weight="medium">
          Les paliers
        </Txt>
        <Txt size="sm" color={Tw.color.mutedForeground}>
          Chaque palier ajoute un avantage, gardé pour toujours.
        </Txt>
        {ContributionTiers.map((tier, index) => {
          const level = (index + 1) as keyof typeof TIER_PERKS;
          return (
            <View key={tier.name} style={[styles.tier, index > 0 && styles.line]}>
              <TierEmblem tier={level} size={44} />
              <View style={styles.flex}>
                <View style={styles.tierHead}>
                  <Txt size="sm" weight="semibold" color={tier.color} style={styles.flex}>
                    {tier.label}
                  </Txt>
                  <Txt size="xs" color={Tw.color.mutedForeground}>
                    {tier.min.toLocaleString('fr-FR')} contribution{tier.min > 1 ? 's' : ''}
                  </Txt>
                </View>
                <Txt size="sm" weight="medium">
                  {TIER_PERKS[level].title}
                </Txt>
                <Txt size="xs" color={Tw.color.mutedForeground}>
                  {TIER_PERKS[level].text}
                </Txt>
              </View>
            </View>
          );
        })}
        <Button label="Essayer dans Thème & signature" variant="outline" onPress={() => router.push('/settings/theme')} />
      </SettingsCard>
      </SectionGrid>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  list: { gap: 8 },
  listWide: { flexDirection: 'row', flexWrap: 'wrap' },
  rowHalf: { width: '48%', flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, padding: 8, borderRadius: Tw.radius.lg, borderWidth: 1, borderColor: Tw.color.border, backgroundColor: Tw.color.card },
  rank: { width: 24, textAlign: 'center' },
  avatar: { width: 40, height: 40, borderRadius: Tw.radius.md, overflow: 'hidden', backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center' },
  tier: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  tierHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  line: { borderTopWidth: 1, borderTopColor: Tw.color.border },
});

/** Garde d'erreur : une erreur imprévue reste dans l'écran (R1). */
export { RouteError as ErrorBoundary } from '@/components/route-error';
