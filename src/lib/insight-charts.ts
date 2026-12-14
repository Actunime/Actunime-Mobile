/** Géométrie des graphiques de statistiques (anneau, radar, courbe), sans dépendance à l'affichage. */

export interface IPoint {
  x: number;
  y: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

const polar = (c: number, radius: number, angle: number): IPoint => ({
  x: round(c + radius * Math.cos(angle)),
  y: round(c + radius * Math.sin(angle)),
});

/**
 * Parts d'un anneau centré en `(c, c)`, entre les rayons `inner` et `outer`, en partant du haut, avec un petit écart
 * entre les parts (`paddingAngle` du site). Une seule part non nulle : un anneau plein (`full`).
 */
export function donutArcs(values: number[], c: number, outer: number, inner: number, padDegrees = 2): Array<{ d: string; full: boolean }> {
  const total = values.reduce((sum, v) => sum + Math.max(0, v), 0);
  const nonZero = values.filter((v) => v > 0).length;
  if (total <= 0) return values.map(() => ({ d: '', full: false }));
  const pad = nonZero > 1 ? (padDegrees * Math.PI) / 180 : 0;
  const usable = 2 * Math.PI - pad * nonZero;
  let angle = -Math.PI / 2;
  return values.map((value) => {
    if (value <= 0) return { d: '', full: false };
    if (nonZero === 1) return { d: '', full: true };
    const sweep = (value / total) * usable;
    const start = angle;
    const end = angle + sweep;
    angle = end + pad;
    const large = sweep > Math.PI ? 1 : 0;
    const o0 = polar(c, outer, start);
    const o1 = polar(c, outer, end);
    const i1 = polar(c, inner, end);
    const i0 = polar(c, inner, start);
    return {
      d: `M${o0.x} ${o0.y} A${outer} ${outer} 0 ${large} 1 ${o1.x} ${o1.y} L${i1.x} ${i1.y} A${inner} ${inner} 0 ${large} 0 ${i0.x} ${i0.y} Z`,
      full: false,
    };
  });
}

/** Sommets d'un radar : un axe par valeur, le premier en haut, dans le sens des aiguilles d'une montre. */
export function radarPoints(values: number[], max: number, radius: number, cx: number, cy: number): IPoint[] {
  const n = values.length;
  return values.map((value, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const r = (Math.max(0, value) / Math.max(max, 1e-9)) * radius;
    return { x: round(cx + r * Math.cos(angle)), y: round(cy + r * Math.sin(angle)) };
  });
}

/**
 * Courbe lissée sans dépassement (interpolation monotone, comme `type="monotone"` de Recharts) et l'aire sous elle,
 * dans un cadre `width × height` (la ligne de base est le bas du cadre).
 */
export function areaPath(values: number[], width: number, height: number, pad: number): { line: string; area: string; points: IPoint[] } {
  const n = values.length;
  if (n === 0 || width <= 0) return { line: '', area: '', points: [] };
  const max = Math.max(...values, 1);
  const step = n > 1 ? (width - 2 * pad) / (n - 1) : 0;
  const points = values.map((v, i) => ({
    x: round(n > 1 ? pad + i * step : width / 2),
    y: round(pad + (1 - Math.max(0, v) / max) * (height - 2 * pad)),
  }));
  if (n === 1) {
    const p = points[0]!;
    return { line: `M${p.x} ${p.y}`, area: '', points };
  }
  // Pentes de Fritsch-Carlson : la courbe ne repasse jamais au-dessus d'un sommet ni sous zéro.
  const delta = points.slice(1).map((p, i) => (p.y - points[i]!.y) / (p.x - points[i]!.x));
  const slope = points.map((_, i) => {
    if (i === 0) return delta[0]!;
    if (i === n - 1) return delta[n - 2]!;
    const a = delta[i - 1]!;
    const b = delta[i]!;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let line = `M${points[0]!.x} ${points[0]!.y}`;
  for (let i = 0; i < n - 1; i++) {
    const p = points[i]!;
    const q = points[i + 1]!;
    const h = (q.x - p.x) / 3;
    line += ` C${round(p.x + h)} ${round(p.y + slope[i]! * h)} ${round(q.x - h)} ${round(q.y - slope[i + 1]! * h)} ${q.x} ${q.y}`;
  }
  const area = `${line} L${points[n - 1]!.x} ${height} L${points[0]!.x} ${height} Z`;
  return { line, area, points };
}

/**
 * Étiquettes d'axe à afficher : toujours la première et la dernière, les autres seulement si elles ne chevauchent pas
 * leurs voisines (`interval="preserveStartEnd"` du site). Largeur d'un caractère estimée à 7 px (police de 12).
 */
export function visibleTicks(labels: string[], width: number, pad = 8): number[] {
  const n = labels.length;
  if (n === 0 || width <= 0) return [];
  if (n === 1) return [0];
  const step = (width - 2 * pad) / (n - 1);
  const x = (i: number) => pad + i * step;
  const half = (i: number) => (labels[i]!.length * 7) / 2 + 4;
  // La dernière est réservée d'abord : une étiquette intermédiaire ne doit pas la chevaucher.
  const last = n - 1;
  const kept = [0];
  for (let i = 1; i < last; i++) {
    const prev = kept[kept.length - 1]!;
    const fitsPrev = x(i) - half(i) >= x(prev) + (prev === 0 ? labels[0]!.length * 7 + 4 : half(prev));
    const fitsLast = x(i) + half(i) <= x(last) - labels[last]!.length * 7 - 4;
    if (fitsPrev && fitsLast) kept.push(i);
  }
  kept.push(last);
  return kept;
}
