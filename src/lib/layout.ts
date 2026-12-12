/** Plus petit côté (dp) à partir duquel l'appareil est traité comme une tablette. */
export const TABLET_MIN_SIDE = 600;
/** Largeur du volet de liste en deux volets (paysage tablette). */
export const LIST_PANE_WIDTH = 440;

export interface ILayout {
  width: number;
  height: number;
  /** Tablette : le plus petit côté fait au moins 600 dp. */
  tablet: boolean;
  landscape: boolean;
  /** Deux volets (liste à gauche, fiche à droite) : tablette en paysage (décision M-9, 2026-12-12). */
  twoPane: boolean;
  /** Marge latérale des pages : 16 dp sur téléphone, 24 dp sur tablette. */
  gutter: number;
}

export function layoutFor(width: number, height: number): ILayout {
  const tablet = Math.min(width, height) >= TABLET_MIN_SIDE;
  const landscape = width > height;
  return { width, height, tablet, landscape, twoPane: tablet && landscape, gutter: tablet ? 24 : 16 };
}
