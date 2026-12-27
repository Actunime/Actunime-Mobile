import { ContributionTiers } from '@actunime/types';
import { APPEARANCE_PRESET_COLORS, baseColor, CONTRAST_TEXT_MIN, CONTRAST_UI_MIN, nameColorSurfaces, presetOf, SITE_SURFACES, SITE_THEME_COLORS, textFor, THEME_PRESETS, type IMemberAppearanceBody } from '@actunime/validations';
import { Image } from 'expo-image';
import { Check, ChevronDown, ChevronRight, Upload, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Segmented } from '@/components/segmented';
import { StatusNote } from '@/components/settings/settings-ui';
import { errorMessage } from '@/components/states';
import { Pressable } from '@/components/tap';
import { TierEmblem } from '@/components/tier-emblem';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import type { IThemeColors, IThemeEditor } from '@/hooks/use-theme-draft';
import { backgroundFor } from '@/lib/appearance-edit';
import { STYLE_COLORS } from '@/lib/aura';
import { billingApi } from '@/lib/billing';
import { exactColor } from '@/lib/color-remap';
import { pickImage } from '@/lib/image-picker';
import { ColorRow, type IColorRowProps } from './color-row';
import { SettingRow, SliderRow, SwitchRow, ThemeSection, Tile, TileGroup } from './controls';
import { LockTag } from './lock-tag';
import { ThemePhoto, type IPreviewMember } from './theme-preview';

interface ISectionProps {
  editor: IThemeEditor;
  draft: IMemberAppearanceBody;
}

function Expander({ open, label, onPress }: Readonly<{ open: boolean; label: string; onPress: () => void }>) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onPress} style={styles.expander}>
      <Txt size="sm" weight="medium">
        {label}
      </Txt>
      <View style={open && styles.flip}>
        <ChevronDown size={16} color={Tw.color.foreground} />
      </View>
    </Pressable>
  );
}

export function PresetsSection({ editor, draft, children }: Readonly<ISectionProps & { children?: ReactNode }>) {
  const lock = editor.lock('presets');
  const current = presetOf(draft.colors);
  return (
    <ThemeSection title="Thème" aside={lock ? <LockTag lock={lock} /> : null}>
      {lock ? (
        <Txt size="sm" color={Tw.color.mutedForeground}>
          Site et Noir pur sont ouverts à tout le monde.
        </Txt>
      ) : null}
      <TileGroup label="Thèmes prêts à l’emploi">
        {THEME_PRESETS.map((preset) => {
          const c = preset.colors ?? SITE_THEME_COLORS;
          return (
            <Tile key={preset.id} label={preset.label} selected={current?.id === preset.id} onSelect={() => editor.patch({ colors: preset.colors, accentColor: preset.accentColor })} aside={lock && !preset.free ? <LockTag lock={lock} compact /> : null}>
              <View style={[styles.preset, { backgroundColor: exactColor(baseColor(c.background)), borderColor: exactColor(c.border) }]}>
                <View style={[styles.presetSide, { backgroundColor: exactColor(baseColor(c.sidebar)), borderColor: exactColor(c.border) }]} />
                <View style={styles.presetBody}>
                  <View style={[styles.presetText, { backgroundColor: exactColor(c.foreground) }]} />
                  <View style={[styles.presetButton, { backgroundColor: exactColor(c.primary) }]} />
                </View>
              </View>
            </Tile>
          );
        })}
      </TileGroup>
      <View>{children}</View>
    </ThemeSection>
  );
}

export function ColorsSection({ editor, draft }: Readonly<ISectionProps>) {
  const [all, setAll] = useState(false);
  const { lock, patch, patchColors } = editor;
  const c = draft.colors ?? SITE_THEME_COLORS;
  const freeName = lock('aura');
  const inPalette = (APPEARANCE_PRESET_COLORS as readonly string[]).includes(draft.nameColor.toLowerCase());
  const color = (key: keyof IThemeColors, props: Omit<IColorRowProps, 'value' | 'onChange'> & Partial<Pick<IColorRowProps, 'onChange'>>) => (
    <ColorRow lock={lock('theme')} alphaLock={lock('themeAdvanced')} value={c[key] ?? '#000000'} onChange={(value) => patchColors({ [key]: value })} {...props} />
  );
  return (
    <ThemeSection title="Couleurs">
      <View>
        <ColorRow first label="Ton pseudo" lock={lock('signature') ?? (inPalette ? null : freeName)} freeLock={freeName} value={draft.nameColor} onChange={(nameColor) => patch({ nameColor })} against={nameColorSurfaces(draft.colors)} />
        <ColorRow
          label="Ton accent"
          hint="Contour de ta photo et de tes cartes"
          lock={lock('accent')}
          value={draft.accentColor}
          onChange={(accentColor) => patch({ accentColor })}
          against={SITE_SURFACES}
          min={CONTRAST_UI_MIN}
          shortcuts={[{ label: 'Comme ton pseudo', color: draft.nameColor, active: draft.accentColor === draft.nameColor, onPick: () => patch({ accentColor: draft.nameColor }) }]}
        />
        {color('primary', { label: 'Boutons et liens', against: [c.background], min: CONTRAST_UI_MIN })}
        {color('background', { label: 'Fond des pages', hint: 'Le texte s’adapte tout seul', surface: true, onChange: (background) => patchColors({ background, foreground: textFor(c.foreground, background, CONTRAST_TEXT_MIN) }) })}
        {color('card', { label: 'Cartes', surface: true, onChange: (card) => patchColors({ card, cardForeground: textFor(c.cardForeground, card, CONTRAST_TEXT_MIN) }) })}
        {all ? (
          <>
            {color('foreground', { label: 'Texte', against: [c.background] })}
            {color('cardForeground', { label: 'Texte des cartes', against: [c.card] })}
            {color('border', { label: 'Bordures', surface: true })}
          </>
        ) : null}
      </View>
      <Expander open={all} label={all ? 'Moins de couleurs' : 'Régler chaque couleur (3 de plus)'} onPress={() => setAll(!all)} />
      <Txt size="xs" color={Tw.color.mutedForeground}>
        Les couleurs de la barre latérale se règlent sur le site : l’application n’en a pas.
      </Txt>
    </ThemeSection>
  );
}

const AURAS = [
  ['tier', 'De ton palier'],
  ['ember', 'Braise'],
  ['aurora', 'Aurore'],
  ['sakura', 'Sakura'],
  ['stars', 'Étoiles'],
] as const;
const INTENSITIES = [
  { value: 'soft', label: 'Discrète' },
  { value: 'normal', label: 'Normale' },
  { value: 'intense', label: 'Intense' },
] as const;

export function PhotoSection({ editor, draft, member, onAnimated }: Readonly<ISectionProps & { member: IPreviewMember; onAnimated: () => void }>) {
  const { lock, patch, patchAura } = editor;
  const tier = editor.data?.tier ?? 0;
  const shape = draft.avatarShape ?? 'rounded';
  const style = draft.aura?.style ?? 'tier';
  const shown = draft.aura?.profile ?? true;
  const original = style === 'tier' ? ContributionTiers[Math.max(draft.aura?.tier ?? tier, 4) - 1].color : STYLE_COLORS[style];
  const fromAura = draft.aura?.source === 'tier';
  const custom = draft.aura?.color;
  const circleLock = lock('accent');
  const auraLock = lock('aura');
  const offerLock = lock('supporter');
  const anyLock = lock('anyAura');
  const animated = editor.data?.perks.animatedMedia;
  const sample = (aura: NonNullable<IMemberAppearanceBody['aura']>, level = Math.max(tier, 4)) => (
    <View style={styles.sample}>
      <ThemePhoto member={member} appearance={{ ...draft, aura }} tier={level} size={44} />
    </View>
  );
  return (
    <ThemeSection title="Photo et aura">
      <TileGroup label="Forme de la photo">
        {(
          [
            ['rounded', 'Carrée'],
            ['circle', 'Ronde'],
          ] as const
        ).map(([id, label]) => (
          <Tile key={id} label={label} selected={shape === id} onSelect={() => patch({ avatarShape: id })} aside={id === 'circle' && circleLock ? <LockTag lock={circleLock} /> : null}>
            <View style={styles.shape}>
              <ThemePhoto member={member} appearance={{ ...draft, avatarShape: id, aura: { source: 'theme', profile: false } }} tier={0} size={52} />
            </View>
          </Tile>
        ))}
      </TileGroup>

      <TileGroup label="Aura">
        {AURAS.map(([id, label]) => {
          const tileLock = id === 'tier' ? auraLock : offerLock;
          return (
            <Tile key={id} label={label} selected={shown && style === id} onSelect={() => patchAura({ style: id, profile: true, source: id === 'tier' && !fromAura ? 'theme' : 'tier', color: undefined })} aside={tileLock ? <LockTag lock={tileLock} /> : null}>
              {sample({ source: 'tier', profile: true, style: id })}
            </Tile>
          );
        })}
        <Tile label="Aucune" selected={!shown} onSelect={() => patchAura({ profile: false })} aside={auraLock ? <LockTag lock={auraLock} /> : null}>
          {sample({ source: 'theme', profile: false })}
        </Tile>
      </TileGroup>

      <View>
        <ColorRow
          first
          label="Couleur de l’aura"
          lock={style === 'tier' && !anyLock ? null : offerLock}
          value={custom ?? (fromAura ? original : draft.accentColor)}
          onChange={(color) => patchAura({ color })}
          against={SITE_SURFACES}
          min={CONTRAST_UI_MIN}
          shortcuts={[
            { label: 'Couleur d’origine de l’aura', color: original, active: !custom && fromAura, onPick: () => patchAura({ color: undefined, source: 'tier' }) },
            { label: 'Comme ton accent', color: draft.accentColor, active: !custom && !fromAura, onPick: () => patchAura({ color: undefined, source: 'theme' }) },
          ]}
        />
        <SettingRow style={styles.wrap}>
          <Txt size="sm" weight="medium" style={styles.flex}>
            Aura d’un autre palier
          </Txt>
          {anyLock ? <LockTag lock={anyLock} /> : null}
          <View style={styles.tiers}>
            {ContributionTiers.slice(3).map(({ label }, index) => {
              const level = index + 4;
              const active = style === 'tier' && draft.aura?.tier === level;
              return (
                <Pressable key={label} accessibilityRole="button" accessibilityLabel={`Aura ${label}`} accessibilityState={{ selected: active }} onPress={() => patchAura({ tier: active ? undefined : level, style: 'tier', profile: true })} style={[styles.tier, active && styles.tierOn]}>
                  <TierEmblem tier={level} size={32} />
                </Pressable>
              );
            })}
          </View>
        </SettingRow>
        <SettingRow style={styles.wrap}>
          <Txt size="sm" weight="medium" style={styles.flex}>
            Intensité
          </Txt>
          {offerLock ? <LockTag lock={offerLock} /> : null}
          <View style={styles.full}>
            <Segmented label="Intensité de l’aura" options={INTENSITIES} value={draft.aura?.intensity ?? 'normal'} onChange={(intensity) => patchAura({ intensity: intensity === 'normal' ? undefined : intensity })} />
          </View>
        </SettingRow>
        <Pressable accessibilityRole="button" accessibilityLabel="Photo animée" onPress={onAnimated}>
          <SettingRow>
            <View style={styles.flex}>
              <Txt size="sm" weight="medium">
                Photo animée
              </Txt>
              <Txt size="xs" color={Tw.color.mutedForeground}>
                GIF ou WebP, dans Paramètres, Profil
              </Txt>
            </View>
            {animated ? null : <LockTag lock="animatedMedia" />}
            <ChevronRight size={16} color={Tw.color.foreground} />
          </SettingRow>
        </Pressable>
      </View>
    </ThemeSection>
  );
}

const VEIL_COLORS = ['#000000', '#0b1020', '#1a0010', '#001a0e', '#1c0f05', '#ffffff'];
type IBackground = NonNullable<IMemberAppearanceBody['background']>;

export function BackgroundSection({ editor, draft }: Readonly<ISectionProps>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previous, setPrevious] = useState<IBackground | null>(null);
  const value = draft.background ?? null;
  const shown = value ?? previous;
  const lock = editor.lock('themeAdvanced');
  const { readability } = editor;
  const change = (part: Partial<IBackground>) => value && editor.patch({ background: { ...value, ...part } });
  // Sans l'avantage, l'image reste sur le téléphone : simple essai, jamais envoyé.
  const pick = async () => {
    setError(null);
    setBusy(true);
    try {
      const file = await pickImage('BACKGROUND');
      if (!file) return;
      const url = lock ? file : (await billingApi.uploadBackground(file)).url;
      editor.patch({ background: backgroundFor(url, shown) });
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  };
  return (
    <ThemeSection title="Image de fond" aside={lock ? <LockTag lock={lock} /> : null}>
      <Txt size="sm" color={Tw.color.mutedForeground}>
        WebP, PNG ou JPEG, 10 Mo au plus.{lock ? ' Pour cet essai, l’image reste sur ton téléphone.' : ''}
      </Txt>
      <TileGroup label="Image de fond">
        <Tile
          label="Sans image"
          selected={!value}
          onSelect={() => {
            if (value) setPrevious(value);
            editor.patch({ background: null });
          }}
        >
          <View style={styles.image} />
        </Tile>
        <Tile label={shown ? 'Ton image' : 'Choisir une image'} selected={!!value} disabled={busy} onSelect={() => (!value && previous ? editor.patch({ background: previous }) : void pick())}>
          <View style={styles.image}>
            {shown ? <Image source={{ uri: shown.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
            {busy ? <ActivityIndicator color={Tw.color.foreground} /> : shown ? null : <Upload size={20} color={Tw.color.foreground} />}
          </View>
        </Tile>
      </TileGroup>
      {error ? <StatusNote tone="error">{error}</StatusNote> : null}
      {value ? (
        <>
          <Button label={busy ? 'Envoi…' : 'Changer l’image'} variant="outline" disabled={busy} onPress={() => void pick()} />
          <View>
            <SliderRow first label="Flou" value={value.blur} max={20} unit="px" onChange={(blur) => change({ blur })} />
            <SliderRow label="Voile" value={Math.round(value.overlay * 100)} max={90} unit="%" onChange={(percent) => change({ overlay: percent / 100 })} />
            <ColorRow label="Couleur du voile" value={value.overlayColor ?? '#000000'} onChange={(overlayColor) => change({ overlayColor })} presets={VEIL_COLORS} />
            <SwitchRow label="L’image reste en place quand tu défiles" checked={value.fixed} onChange={(fixed) => change({ fixed })} />
            <SwitchRow label="Aussi dans toute l’application, pas seulement ton profil" checked={value.scope === 'page'} onChange={(page) => change({ scope: page ? 'page' : 'profile' })} />
          </View>
          {readability ? (
            <View accessibilityLiveRegion="polite" style={styles.verdict}>
              {readability.issues.length === 0 ? <Check size={16} color={Tw.color.green400} /> : <X size={16} color={Tw.color.destructive} />}
              <Txt size="sm" style={styles.flex}>
                {readability.issues.length === 0 ? 'Le texte se lit bien sur toute l’image' : readability.suggestedOverlay === null ? 'Le texte se lit mal, même avec le voile au maximum. Change la couleur du voile, les couleurs du thème ou l’image.' : 'Le texte se lit mal sur cette image'}
              </Txt>
            </View>
          ) : null}
          {readability?.issues.length && readability.suggestedOverlay !== null ? <Button variant="outline" label={`Mettre le voile à ${Math.round(readability.suggestedOverlay * 100)} %`} onPress={() => change({ overlay: readability.suggestedOverlay as number })} /> : null}
        </>
      ) : null}
    </ThemeSection>
  );
}

const FONTS = [
  ['sans', 'Simple', 'Outfit_400Regular'],
  ['serif', 'Classique', 'serif'],
  ['mono', 'Machine', 'monospace'],
] as const;

export function FontSection({ editor, draft }: Readonly<ISectionProps>) {
  const { effects } = draft;
  const lock = editor.lock('theme');
  const advanced = editor.lock('themeAdvanced');
  const set = (key: keyof typeof effects) => (value: boolean) => editor.patch({ effects: { ...effects, [key]: value } });
  return (
    <ThemeSection title="Police et effets" aside={lock ? <LockTag lock={lock} /> : null}>
      <TileGroup label="Police">
        {FONTS.map(([id, label, fontFamily]) => (
          <Tile key={id} columns={3} label={label} selected={draft.fontFamily === id} onSelect={() => editor.patch({ fontFamily: id })}>
            <Txt size="2xl" style={{ fontFamily }}>
              Aa
            </Txt>
          </Tile>
        ))}
      </TileGroup>
      <View>
        <SwitchRow first label="Lueur autour des cartes" checked={effects.cardGlow} onChange={set('cardGlow')} />
        <SwitchRow label="Ton profil apparaît en douceur" checked={effects.entryTransition} onChange={set('entryTransition')} />
        <SwitchRow label="Bannière sur toute la largeur du site" checked={!!effects.bannerFullBleed} onChange={set('bannerFullBleed')} />
        <SwitchRow label="Cartes transparentes" checked={effects.transparentCards} onChange={set('transparentCards')} aside={advanced ? <LockTag lock={advanced} /> : null} />
      </View>
    </ThemeSection>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { flexWrap: 'wrap' },
  full: { width: '100%', paddingBottom: 6 },
  expander: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  flip: { transform: [{ rotate: '180deg' }] },
  preset: { flexDirection: 'row', height: 52, borderRadius: Tw.radius.md, borderWidth: 1, overflow: 'hidden' },
  presetSide: { width: '25%', borderRightWidth: 1 },
  presetBody: { flex: 1, justifyContent: 'center', gap: 6, padding: 8 },
  presetText: { width: '75%', height: 6, borderRadius: 3 },
  presetButton: { width: '50%', height: 10, borderRadius: 2 },
  shape: { alignItems: 'center', paddingVertical: 4 },
  sample: { height: 92, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tiers: { flexDirection: 'row', width: '100%', justifyContent: 'space-between' },
  tier: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: Tw.radius.md },
  tierOn: { backgroundColor: Tw.color.input },
  image: { height: 72, borderRadius: Tw.radius.md, borderWidth: 1, borderColor: Tw.color.border, backgroundColor: Tw.color.background, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
});
