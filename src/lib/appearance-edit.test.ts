import { describe, expect, it } from 'vitest';
import { resolveMemberPerks } from '@actunime/types';
import { DEFAULT_MEMBER_APPEARANCE, THEME_PRESETS, type IMemberAppearanceBody } from '@actunime/validations';

import { appearanceToSignature, backgroundFor, backgroundReadability, normalizeHex, themeOutcome, type IThemeSource } from './appearance-edit';

const base = DEFAULT_MEMBER_APPEARANCE as IMemberAppearanceBody;
const member = (tier: number, isSupporter = false, appearance = base): IThemeSource => ({ appearance, isSupporter, perks: resolveMemberPerks({ tier: tier as never, isSupporter }) });
const forest = THEME_PRESETS.find((preset) => preset.id === 'foret')!;

describe('themeOutcome', () => {
  it('sans changement, rien à enregistrer', () => {
    expect(themeOutcome(base, member(0))).toMatchObject({ locked: [], problems: [], hasChanges: false });
  });

  it('enregistre ce qui est débloqué et nomme le reste', () => {
    const draft = { ...base, nameColor: '#fbbf24', fontFamily: 'serif' as const };
    const outcome = themeOutcome(draft, member(1));
    expect(outcome.allowed.nameColor).toBe('#fbbf24');
    expect(outcome.allowed.fontFamily).toBe(base.fontFamily);
    expect(outcome.locked).toEqual([{ label: 'Police', lock: 'theme' }]);
    expect(outcome.hasChanges).toBe(true);
  });

  it('un thème prêt à l’emploi s’ouvre au troisième palier', () => {
    const draft = { ...base, colors: forest.colors, accentColor: forest.accentColor };
    expect(themeOutcome(draft, member(2)).locked.map(({ label }) => label)).toEqual(['Thème Forêt']);
    expect(themeOutcome(draft, member(3)).locked).toEqual([]);
  });

  it('les auras de l’offre ne se débloquent avec aucun palier', () => {
    const draft = { ...base, aura: { source: 'tier' as const, profile: true, style: 'ember' as const } };
    expect(themeOutcome(draft, member(8)).locked.map(({ lock }) => lock)).toContain('supporter');
    expect(themeOutcome(draft, member(0, true)).locked).toEqual([]);
  });

  it('refuse un texte illisible', () => {
    const draft = { ...base, colors: { ...forest.colors!, foreground: '#0a0a0a' } };
    expect(themeOutcome(draft, member(5)).problems.length).toBeGreaterThan(0);
  });
});

describe('image de fond', () => {
  it('reprend les réglages d’avant ou les défauts du site', () => {
    expect(backgroundFor('https://x/a.jpg', null)).toEqual({ imageUrl: 'https://x/a.jpg', blur: 4, overlay: 0.7, fixed: true, scope: 'page' });
    expect(backgroundFor('https://x/b.jpg', { imageUrl: 'https://x/a.jpg', blur: 6, overlay: 0.3, fixed: false, scope: 'profile', overlayColor: '#112233' })).toMatchObject({ blur: 6, overlay: 0.3, fixed: false, scope: 'profile', overlayColor: '#112233' });
  });

  it('mesure la lisibilité sur l’image enregistrée seulement', () => {
    const background = { ...backgroundFor('https://x/a.jpg', null), overlay: 0 };
    const saved = { ...member(6, false, { ...base, background }), backdropSamples: [[255, 255, 255]] as [number, number, number][] };
    expect(backgroundReadability({ ...base, background }, saved)?.issues.length).toBeGreaterThan(0);
    expect(backgroundReadability({ ...base, background: { ...background, imageUrl: 'https://x/neuve.jpg' } }, saved)).toBeNull();
  });
});

it('la signature porte l’aura d’un autre palier', () => {
  expect(appearanceToSignature({ ...base, aura: { source: 'tier', profile: true, tier: 6 } })).toMatchObject({ auraTier: 6, auraSource: 'tier' });
});

it('normalise une saisie hexadécimale', () => {
  expect(normalizeHex('FFAA00')).toBe('#ffaa00');
  expect(normalizeHex('#abc')).toBe('#aabbcc');
  expect(normalizeHex('zz')).toBeNull();
});
