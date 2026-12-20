import { useEffect, useState, type RefObject } from 'react';
import type { ScrollView, View } from 'react-native';

import { mostlyVisible } from '@/lib/visible';

const CHECK_MS = 250;

/**
 * L'élément se voit-il, à plus de la moitié, dans la page qui défile ? Relu par petites touches plutôt qu'au défilement :
 * une section qui se charge au-dessus le déplace aussi. `watch` à faux : rien n'est mesuré.
 */
export function useMostlyVisible(element: RefObject<View | null>, viewport: RefObject<ScrollView | null>, watch: boolean): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!watch) return;
    let cancelled = false;
    const check = () =>
      viewport.current?.getNativeScrollRef()?.measureInWindow((_vx, viewportY, _vw, viewportHeight) => {
        element.current?.measureInWindow((_x, y, _w, height) => {
          if (!cancelled) setVisible(mostlyVisible({ y, height }, { y: viewportY, height: viewportHeight }));
        });
      });
    check();
    const timer = setInterval(check, CHECK_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
      setVisible(false);
    };
  }, [element, viewport, watch]);
  return visible;
}
