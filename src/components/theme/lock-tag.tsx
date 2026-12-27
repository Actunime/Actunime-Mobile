import type { ISupporterPerk } from '@actunime/types';
import { lockTier, type IThemeLock } from '@actunime/validations';
import { StyleSheet, View } from 'react-native';

import { TierEmblem, UltinimeEmblem } from '@/components/tier-emblem';
import { Txt } from '@/components/tw';

/** Ce qui débloque un réglage : l'emblème et le nom du palier, ou l'offre. */
export function LockTag({ lock, compact }: Readonly<{ lock: IThemeLock | ISupporterPerk; compact?: boolean }>) {
  const tier = lockTier(lock);
  const name = tier ? tier.label : 'Avec Ultinime';
  return (
    <View accessible accessibilityLabel={tier ? `Dès le palier ${tier.label}` : name} style={styles.tag}>
      {tier ? <TierEmblem tier={tier.level} size={20} /> : <UltinimeEmblem size={16} />}
      {compact ? null : (
        <Txt size="xs" weight="semibold">
          {name}
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ tag: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 } });
