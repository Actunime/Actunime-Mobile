import type { IMemberSignature } from '@actunime/types';
import {
  MemberAppearanceBody,
  backdropContrast,
  sameAppearance,
  splitByRights,
  type IBackdropSample,
  type ILockedChoice,
  type IMemberAppearanceBody,
  type IThemeRights,
} from '@actunime/validations';

/**
 * Règles de l'éditeur de thème, les mêmes que celles de l'API (`themeRequirements`, `MemberAppearanceBody`) et du
 * site : l'app n'invente aucun avantage, elle lit `perks` renvoyé par `GET /billing/appearance`.
 */

/** Lisibilité d'un thème sur son image de fond : mesurée sur les cellules de couleur que l'API renvoie pour l'image enregistrée. */
const samplesFor = (appearance: IMemberAppearanceBody, source: IThemeSource) =>
  appearance.background && appearance.background.imageUrl === source.appearance.background?.imageUrl ? (source.backdropSamples ?? null) : null;

export interface IThemeSource extends IThemeRights {
  appearance: IMemberAppearanceBody;
  backdropSamples?: IBackdropSample[] | null;
}

export interface IThemeOutcome {
  /** Ce qui s'enregistre : le brouillon, moins les réglages pas encore débloqués. */
  allowed: IMemberAppearanceBody;
  locked: ILockedChoice[];
  problems: string[];
  hasChanges: boolean;
}

/** Ce que donnera l'enregistrement du brouillon, réglage par réglage, comme sur le site (E242). */
export function themeOutcome(draft: IMemberAppearanceBody, source: IThemeSource): IThemeOutcome {
  const { allowed, locked } = splitByRights(draft, source.appearance, source);
  const parsed = MemberAppearanceBody.safeParse(allowed);
  const samples = samplesFor(allowed, source);
  const problems = [
    ...(parsed.success ? [] : parsed.error.issues.map((issue) => issue.message)),
    ...(allowed.background && samples?.length ? backdropContrast(allowed, samples).issues.map((issue) => issue.message) : []),
  ];
  return { allowed, locked, problems: [...new Set(problems)], hasChanges: !sameAppearance(allowed, source.appearance) };
}

export const backgroundReadability = (draft: IMemberAppearanceBody, source: IThemeSource) => {
  const samples = samplesFor(draft, source);
  return samples?.length ? backdropContrast(draft, samples) : null;
};

/** Réglages d'une image de fond tout juste choisie : ceux d'avant s'ils existent, sinon les défauts du site. */
export function backgroundFor(imageUrl: string, previous: IMemberAppearanceBody['background']): NonNullable<IMemberAppearanceBody['background']> {
  return { imageUrl, blur: previous?.blur ?? 4, overlay: previous?.overlay ?? 0.7, ...(previous?.overlayColor ? { overlayColor: previous.overlayColor } : {}), fixed: previous?.fixed ?? true, scope: previous?.scope ?? 'page' };
}

/** `#rgb` ou `#rrggbb` saisi à la main, sans dièse ou en majuscules : la forme que l'API accepte, ou `null`. */
export function normalizeHex(input: string): string | null {
  const raw = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) return `#${raw.split('').map((c) => c + c).join('')}`.toLowerCase();
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw}`.toLowerCase();
  return null;
}

/** Signature (pseudo, accent, aura) que le thème donnera au membre : sert à l'aperçu de l'éditeur, comme `appearanceToSignature` du site. */
export function appearanceToSignature(appearance: IMemberAppearanceBody): IMemberSignature {
  return {
    nameColor: appearance.nameColor,
    accentColor: appearance.accentColor,
    ...(appearance.colors ? { primaryColor: appearance.colors.primary, cardColor: appearance.colors.card } : {}),
    ...(appearance.aura?.source === 'tier' ? { auraSource: 'tier' as const } : {}),
    ...(appearance.aura?.tier ? { auraTier: appearance.aura.tier } : {}),
    ...(appearance.aura?.style ? { auraStyle: appearance.aura.style } : {}),
    ...(appearance.aura?.color ? { auraColor: appearance.aura.color } : {}),
    ...(appearance.aura?.intensity ? { auraIntensity: appearance.aura.intensity } : {}),
  };
}
