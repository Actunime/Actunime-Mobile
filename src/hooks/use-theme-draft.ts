import { hasRight, sameAppearance, SITE_THEME_COLORS, type IMemberAppearanceBody, type IThemeLock } from '@actunime/validations';
import { useMemo, useState } from 'react';

import { backgroundReadability, themeOutcome } from '@/lib/appearance-edit';
import type { IAppearanceResponse } from '@/lib/billing-model';

export type IThemeColors = NonNullable<IMemberAppearanceBody['colors']>;
type IAura = NonNullable<IMemberAppearanceBody['aura']>;

/** Brouillon du thème : essais libres, droits réglage par réglage et lisibilité, comme `useThemeDraft` du site. */
export function useThemeDraft(data: IAppearanceResponse | undefined) {
  const [edited, setEdited] = useState<IMemberAppearanceBody | null>(null);
  const saved = data?.appearance ?? null;
  const draft = edited ?? saved;
  const change = (next: (base: IMemberAppearanceBody) => Partial<IMemberAppearanceBody>) =>
    setEdited((previous) => {
      const base = previous ?? saved;
      return base ? { ...base, ...next(base) } : previous;
    });
  const outcome = useMemo(() => (draft && data ? themeOutcome(draft, data) : null), [draft, data]);
  return {
    data,
    draft,
    dirty: !!edited && !!saved && !sameAppearance(edited, saved),
    outcome,
    readability: draft && data ? backgroundReadability(draft, data) : null,
    patch: (part: Partial<IMemberAppearanceBody>) => change(() => part),
    patchColors: (part: Partial<IThemeColors>) => change((base) => ({ colors: { ...(base.colors ?? SITE_THEME_COLORS), ...part } })),
    patchAura: (part: Partial<IAura>) => change((base) => ({ aura: { source: 'theme', profile: true, ...base.aura, ...part } })),
    lock: (lock: IThemeLock) => (data && !hasRight(lock, data) ? lock : null),
    reset: () => setEdited(null),
  };
}

export type IThemeEditor = ReturnType<typeof useThemeDraft>;
