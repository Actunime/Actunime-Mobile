import type { ReactNode } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';

import { LOGO_ICON_RIBBON, LOGO_ICONS } from '@/components/nav/logo-icons.data';

/** Emblèmes de palier et d'Ultinime, transposés de `BadgeEmblem` et `SupporterEmblem` du site, sans leurs effets animés. */

const ARCH = 'M2.500 20.500 C4.300 10 8.200 2 12 2 C15.800 2 19.700 10 21.500 20.500 H16.300 C15.400 14.500 13.700 9.800 12 7 C10.300 9.800 8.600 14.500 7.700 20.500Z';
const SPARK = 'M12 0 L15 9 L24 12 L15 15 L12 24 L9 15 L0 12 L9 9Z';

type Stops = readonly (readonly [number, string])[];
const BODY: Record<number, Stops> = {
  1: [[0, '#2daae1'], [1, '#3c88c8']],
  2: [[0, '#2daae1'], [0.55, '#4a7fd8'], [1, '#6a5fd6']],
  3: [[0, '#7d6bff'], [0.5, '#a56bff'], [1, '#ff7ad9']],
  4: [[0, '#7ff0ff'], [0.3, '#b9a6ff'], [0.65, '#ff9be8'], [1, '#ffd98a']],
  5: [[0, '#fff3c9'], [0.4, '#ffd35e'], [1, '#e08a1e']],
  6: [[0, '#7ff0ff'], [0.3, '#b9a6ff'], [0.65, '#ff9be8'], [1, '#ffd98a']],
  7: [[0, '#ffffff'], [0.3, '#ffb3ec'], [0.65, '#8ad8ff'], [1, '#b39dff']],
  8: [[0, '#ffffff'], [0.35, '#fff3c9'], [0.7, '#ffd98a'], [1, '#ff9be8']],
};
const RIBBON: Record<number, Stops> = {
  1: [[0, '#3a5db0'], [1, '#16336f']],
  2: [[0, '#3a5db0'], [1, '#16336f']],
  3: [[0, '#5a3fb0'], [1, '#2a1670']],
  4: [[0, '#7a4fd0'], [1, '#1c2f7a']],
  5: [[0, '#8a4a10'], [1, '#3a1c06']],
  6: [[0, '#6a3fd0'], [1, '#16286a']],
  7: [[0, '#7a2fb0'], [1, '#1a1070']],
  8: [[0, '#c07020'], [1, '#4a1a60']],
};
const WINGS: Record<number, string> = { 3: '#c9b8ff', 4: '#ffe3a8', 5: '#ffe08f', 6: '#ffffff', 7: '#ffd0f4', 8: '#ffffff' };

const stops = (list: Stops) => list.map(([offset, color]) => <Stop key={offset} offset={offset} stopColor={color} />);

const Wings = ({ fill }: Readonly<{ fill: string }>) => (
  <G fill={fill} opacity={0.95}>
    <Path d="M1.2 12.6 C-.8 8.8 -.4 4.8 2.2 1.4 C1.9 6 3.2 9.4 5.4 11.6Z" />
    <Path d="M-1.4 15.6 C-3.4 12 -3.2 8.4 -1.2 5.4 C-1.4 9.2 -.2 12.2 1.6 14.2Z" opacity={0.7} />
    <Path d="M22.8 12.6 C24.8 8.8 24.4 4.8 21.8 1.4 C22.1 6 20.8 9.4 18.6 11.6Z" />
    <Path d="M25.4 15.6 C27.4 12 27.2 8.4 25.2 5.4 C25.4 9.2 24.2 12.2 22.4 14.2Z" opacity={0.7} />
  </G>
);

const Flame = () => (
  <G>
    <Ellipse cx={12} cy={1.2} rx={6.2} ry={1.7} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={0.5} />
    <Path d="M7.4 1 C7.2 -1.6 8.4 -3.2 9.4 -4 C9.4 -2.2 10.4 -1.4 11 -.2Z" fill="#ffd98a" />
    <Path d="M11 -.6 C10.6 -3.8 11.8 -5.8 12 -6.8 C12.2 -5.8 13.4 -3.8 13 -.6Z" fill="#fff3c9" />
    <Path d="M13 -.2 C13.6 -1.4 14.6 -2.2 14.6 -4 C15.6 -3.2 16.8 -1.6 16.6 1Z" fill="#ffd98a" />
  </G>
);

const Crown = () => (
  <G fill="#ffe9a8" stroke="#fff" strokeWidth={0.25}>
    <Path d="M6.6 2.6 L7.6 -2.4 L9.8 .6 L12 -3.6 L14.2 .6 L16.4 -2.4 L17.4 2.6Z" />
    <Circle cx={12} cy={-3.8} r={0.7} fill="#fff" />
    <Circle cx={7.6} cy={-2.6} r={0.55} fill="#fff" />
    <Circle cx={16.4} cy={-2.6} r={0.55} fill="#fff" />
  </G>
);

/** Arche du logo parée des ornements du palier (1 à 8). Décoratif : le nom du palier est écrit par l'appelant. */
export function TierEmblem({ tier, size = 22 }: Readonly<{ tier: number; size?: number }>) {
  const level = Math.min(Math.max(Math.round(tier), 1), 8);
  const sparks: ReactNode =
    level === 1 ? (
      <Path d={SPARK} transform="translate(9.6 -2.2) scale(.2)" fill="#fff" />
    ) : level === 2 ? (
      <Path d={SPARK} transform="translate(8.7 -3.6) scale(.275)" fill="#fff" />
    ) : level === 6 ? (
      <>
        <Path d={SPARK} transform="translate(-2 -2) scale(.22)" fill="#fff" />
        <Path d={SPARK} transform="translate(21.8 -2) scale(.22)" fill="#fff" />
      </>
    ) : null;
  return (
    <Svg width={size} height={size} viewBox="-6 -8 36 36" importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="body" gradientUnits="userSpaceOnUse" x1="4" y1="2" x2="20" y2="22">
          {stops(BODY[level])}
        </LinearGradient>
        <LinearGradient id="ribbon" gradientUnits="userSpaceOnUse" x1="2" y1="14" x2="22" y2="22">
          {stops(RIBBON[level])}
        </LinearGradient>
      </Defs>
      {WINGS[level] ? <Wings fill={WINGS[level]} /> : null}
      <Path d={ARCH} fill="url(#body)" />
      <Path d={LOGO_ICON_RIBBON} fill="url(#ribbon)" />
      {level === 4 || level === 6 ? <Flame /> : null}
      {level === 5 || level >= 7 ? <Crown /> : null}
      {sparks}
    </Svg>
  );
}

/** Étincelle d'Ultinime, l'offre d'Actunime, dans le bleu du logo. */
export function UltinimeEmblem({ size = 22 }: Readonly<{ size?: number }>) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="grad" gradientUnits="userSpaceOnUse" x1="4" y1="2" x2="20" y2="22">
          {stops([[0, '#8fdcff'], [0.5, '#2d9be1'], [1, '#5a55c8']])}
        </LinearGradient>
        <Mask id="cut" maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
          <Rect x="-2" y="-2" width="28" height="28" fill="#fff" />
          <Path d={LOGO_ICON_RIBBON} fill="#000" stroke="#000" strokeWidth={2.6} strokeLinejoin="round" />
        </Mask>
      </Defs>
      <Path d={LOGO_ICONS.etincelle.d} fill="url(#grad)" mask="url(#cut)" />
      <Path d={LOGO_ICON_RIBBON} fill="url(#grad)" />
    </Svg>
  );
}
