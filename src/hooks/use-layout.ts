import { useWindowDimensions } from 'react-native';

import { layoutFor, type ILayout } from '@/lib/layout';

export { LIST_PANE_WIDTH, TABLET_MIN_SIDE, type ILayout } from '@/lib/layout';

/** Disposition de l'écran courant ; se recalcule à la rotation. */
export function useLayout(): ILayout {
  const { width, height } = useWindowDimensions();
  return layoutFor(width, height);
}
