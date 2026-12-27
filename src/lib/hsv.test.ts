import { expect, it } from 'vitest';

import { hexToHsv, hsvToHex } from './hsv';

it('une couleur survit à l’aller-retour', () => {
  for (const color of ['#38bdf8', '#ff0000', '#00ff7f', '#7b2ff7', '#000000', '#ffffff', '#808080']) expect(hsvToHex(hexToHsv(color))).toBe(color);
});
