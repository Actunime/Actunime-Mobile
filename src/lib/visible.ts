/** Position d'un élément dans la fenêtre, telle que la rend `measureInWindow`. */
export interface IFrame {
  y: number;
  height: number;
}

/** Plus de la moitié de l'élément se voit dans la zone qui défile, comme `useMostlyVisible` du site. */
export function mostlyVisible(element: IFrame, viewport: IFrame): boolean {
  if (element.height <= 0 || viewport.height <= 0) return false;
  const shown = Math.min(element.y + element.height, viewport.y + viewport.height) - Math.max(element.y, viewport.y);
  return shown > element.height / 2;
}
