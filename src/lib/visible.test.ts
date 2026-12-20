import { describe, expect, it } from 'vitest';

import { mostlyVisible } from './visible';

const viewport = { y: 40, height: 700 };

describe('mostlyVisible', () => {
  it('visible en entier, ou à plus de la moitié', () => {
    expect(mostlyVisible({ y: 100, height: 400 }, viewport)).toBe(true);
    expect(mostlyVisible({ y: 500, height: 400 }, viewport)).toBe(true);
    expect(mostlyVisible({ y: -100, height: 400 }, viewport)).toBe(true);
  });

  it('caché plus bas, plus haut, ou à moitié passé derrière une barre', () => {
    expect(mostlyVisible({ y: 1200, height: 400 }, viewport)).toBe(false);
    expect(mostlyVisible({ y: -900, height: 400 }, viewport)).toBe(false);
    expect(mostlyVisible({ y: 540, height: 400 }, viewport)).toBe(false);
    expect(mostlyVisible({ y: -160, height: 400 }, viewport)).toBe(false);
  });

  it('pas encore mesuré : caché', () => {
    expect(mostlyVisible({ y: 100, height: 0 }, viewport)).toBe(false);
    expect(mostlyVisible({ y: 100, height: 400 }, { y: 0, height: 0 })).toBe(false);
  });
});
