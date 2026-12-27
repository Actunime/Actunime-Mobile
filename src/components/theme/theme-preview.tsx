import type { IMemberAppearanceBody } from '@actunime/validations';
import { Image } from 'expo-image';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AvatarAura } from '@/components/member/avatar-aura';
import { PaletteProvider, ThemeBackdrop } from '@/components/theme-context';
import { TierEmblem, UltinimeEmblem } from '@/components/tier-emblem';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import { resolveAura } from '@/lib/aura';
import { appearanceToSignature } from '@/lib/appearance-edit';
import { exactColor } from '@/lib/color-remap';
import { paletteFromAppearance } from '@/lib/palette';
import { ContributionTiers } from '@actunime/types';

export interface IPreviewMember {
  name: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
}

/** Photo du membre dans la forme, le contour et l'aura d'un thème. */
export function ThemePhoto({ member, appearance, tier, size }: Readonly<{ member: IPreviewMember; appearance: IMemberAppearanceBody; tier: number; size: number }>) {
  const radius = appearance.avatarShape === 'circle' ? size / 2 : Tw.radius.lg;
  const aura = appearance.aura?.profile === false ? null : resolveAura(appearanceToSignature(appearance), tier);
  return (
    <AvatarAura size={size} radius={radius} aura={aura}>
      <View style={[styles.photo, { width: size, height: size, borderRadius: radius, borderColor: exactColor(appearance.accentColor) }]}>
        {member.avatarUrl ? <Image source={{ uri: member.avatarUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Txt weight="bold">{member.name.slice(0, 1).toUpperCase()}</Txt>}
      </View>
    </AvatarAura>
  );
}

/** Aperçu qui reste en haut de l'éditeur : le profil tel que les autres le verront. */
export function ThemePreview({ member, draft, tier, isSupporter }: Readonly<{ member: IPreviewMember; draft: IMemberAppearanceBody; tier: number; isSupporter: boolean }>) {
  const palette = useMemo(() => paletteFromAppearance(draft, 'profile'), [draft]);
  const level = ContributionTiers[tier - 1];
  return (
    <PaletteProvider palette={palette}>
      <View accessible accessibilityLabel="Aperçu de ton profil" style={[styles.root, { backgroundColor: palette.backgroundImage ? '#000000' : exactColor(palette.background), borderColor: exactColor(palette.border) }]}>
        <ThemeBackdrop palette={palette} />
        <View style={styles.banner}>
          {member.bannerUrl ? <Image source={{ uri: member.bannerUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: exactColor(palette.primary), opacity: 0.25 }]} />}
        </View>
        <View style={styles.identity}>
          <View style={styles.photoBox}>
            <ThemePhoto member={member} appearance={draft} tier={tier} size={68} />
          </View>
          <View style={styles.names}>
            <Txt size="xl" weight="bold" numberOfLines={1} color={exactColor(draft.nameColor)}>
              {member.name}
            </Txt>
            <View style={styles.marks}>
              {level ? (
                <>
                  <TierEmblem tier={tier} size={24} />
                  <Txt size="xs" weight="semibold" color={level.color}>
                    {level.label}
                  </Txt>
                </>
              ) : null}
              {isSupporter ? (
                <>
                  <UltinimeEmblem size={18} />
                  <Txt size="xs" weight="semibold" color="#7cc9ff">
                    Ultinime
                  </Txt>
                </>
              ) : null}
            </View>
          </View>
          <View style={[styles.button, { backgroundColor: exactColor(palette.primary) }]}>
            <Txt size="xs" weight="semibold" color={exactColor(palette.primaryForeground)}>
              Bouton
            </Txt>
          </View>
        </View>
      </View>
    </PaletteProvider>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: Tw.radius.xl, borderWidth: 1, overflow: 'hidden' },
  banner: { height: 56, overflow: 'hidden' },
  identity: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: -28, paddingHorizontal: 8, paddingBottom: 12 },
  /** Même place avec ou sans aura (photo et marge des effets) : l'aperçu ne bouge pas et le pseudo reste sous la bannière. */
  photoBox: { width: 92, height: 92, alignItems: 'center', justifyContent: 'center' },
  names: { flex: 1, gap: 2 },
  marks: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 24 },
  button: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: Tw.radius.md },
  photo: { borderWidth: 2, overflow: 'hidden', backgroundColor: Tw.color.muted, alignItems: 'center', justifyContent: 'center' },
});
