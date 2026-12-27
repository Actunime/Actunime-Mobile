import { useId } from 'react';
import Svg, { Defs, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';

import { LOGO_ICONS, LOGO_ICON_RIBBON, type ILogoIconShape, type LogoIconName } from '@/components/nav/logo-icons.data';
import { Tw } from '@/constants/theme';

/** Dégradés réservés à deux signaux : les tendances et les goûts en commun. */
const GRADIENTS = { flame: ['#ffd84d', '#ff8a1f', '#ff4d2e'], tastes: ['#5ce1ff', '#94b8ff', '#c58bff'] } as const;

interface IActIconProps {
  name: LogoIconName;
  size?: number;
  color?: string;
  gradient?: keyof typeof GRADIENTS;
}

/** Icône du jeu Actunime à une seule couleur (`ActIcon` de `@actunime/ui`). Décorative : le mot est porté par l'appelant. */
export function ActIcon({ name, size = 14, color = Tw.color.foreground, gradient }: Readonly<IActIconProps>) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const shape = LOGO_ICONS[name] as ILogoIconShape;
  const stops = gradient ? GRADIENTS[gradient] : null;
  const fill = stops ? `url(#g${uid})` : color;
  return (
    <Svg width={size} height={size} viewBox="1 0 22 24">
      <Defs>
        <Mask id={`m${uid}`} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
          <Rect x="-2" y="-2" width="28" height="28" fill="#fff" />
          <Path d={LOGO_ICON_RIBBON} fill="#000" stroke="#000" strokeWidth={2.6} strokeLinejoin="round" />
        </Mask>
        {stops ? (
          <LinearGradient id={`g${uid}`} gradientUnits="userSpaceOnUse" x1="12" y1="2" x2="12" y2="21">
            <Stop offset="0" stopColor={stops[0]} />
            <Stop offset="0.55" stopColor={stops[1]} />
            <Stop offset="1" stopColor={stops[2]} />
          </LinearGradient>
        ) : null}
      </Defs>
      <Path d={shape.d} fillRule={shape.evenodd ? 'evenodd' : 'nonzero'} fill={fill} mask={`url(#m${uid})`} />
      <Path d={LOGO_ICON_RIBBON} fill={fill} opacity={0.6} />
    </Svg>
  );
}
