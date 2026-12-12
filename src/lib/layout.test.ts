import { describe, expect, it } from 'vitest';

import { layoutFor } from './layout';

describe('layoutFor', () => {
  it('traite un téléphone en portrait comme un téléphone, une seule colonne', () => {
    expect(layoutFor(411, 914)).toMatchObject({ tablet: false, landscape: false, twoPane: false, gutter: 16 });
  });

  it('ne passe pas un téléphone en paysage en deux volets', () => {
    expect(layoutFor(914, 411)).toMatchObject({ tablet: false, landscape: true, twoPane: false });
  });

  it('passe une tablette en paysage en deux volets', () => {
    expect(layoutFor(1280, 800)).toMatchObject({ tablet: true, landscape: true, twoPane: true, gutter: 24 });
  });

  it('garde une tablette en portrait sur un seul volet, en grille', () => {
    expect(layoutFor(800, 1280)).toMatchObject({ tablet: true, landscape: false, twoPane: false, gutter: 24 });
  });
});
