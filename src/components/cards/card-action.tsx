import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw, alpha } from '@/constants/theme';

/**
 * Rendu d'un bouton d'action de carte (E214) :
 * - `default` : le bleu sourd des actions répétées sur les cartes (fond `input`, texte et icône `foreground`, 44 dp de
 *   haut, `radius-lg`). Un « +1 » bleu plein par carte prenait toute la hiérarchie ;
 * - `secondary` : un bouton déjà discret (fond et bordure `input`) ;
 * - `quiet` : un état déjà renseigné (fond et bordure teintés de la couleur principale), comme « dans ma liste ».
 *
 * Le bleu plein (`Tw.color.primary`) reste à l'action principale unique d'un écran ou d'un tiroir.
 */
type CardActionVariant = 'default' | 'secondary' | 'quiet';

interface ICardActionProps {
  /** Libellé affiché (« Ajouter », « Reprendre »…). Sans libellé, le bouton ne porte qu'une icône. */
  label?: string;
  /** Deuxième ligne courte, sous le libellé : l'unité du « +1 » (« Ép. 4 »). Donne sa forme de pastille au bouton. */
  detail?: string;
  /** Icône à gauche du libellé. */
  icon?: LucideIcon;
  /** Icône pleine (▶ de « Reprendre »). */
  iconFill?: boolean;
  onPress: () => void;
  /** Nom lu par le lecteur d'écran ; par défaut le libellé. */
  accessibilityLabel?: string;
  /** Bouton inopérant (opacité 0,6) : l'action du moment n'est pas disponible. */
  disabled?: boolean;
  variant?: CardActionVariant;
  /** `small` : dessiné à 32 dp (comme le site, `h-8`) sur les lignes compactes ; la zone touchée reste à 44 dp. */
  size?: 'default' | 'small';
  /** Le libellé reste sur une seule ligne (« En cours · ép. 12 »). */
  numberOfLines?: number;
  /** Ajustements locaux (alignement dans la carte) : les couleurs et rayons viennent d'ici. */
  style?: StyleProp<ViewStyle>;
}

/** Bouton d'action d'une carte : bleu sourd de 44 dp, icône et libellé optionnels, enfoncé à 0,95. */
export function CardAction({
  label,
  detail,
  icon: Icon,
  iconFill = false,
  onPress,
  accessibilityLabel,
  disabled = false,
  variant = 'default',
  size = 'default',
  numberOfLines,
  style,
}: Readonly<ICardActionProps>) {
  const quiet = variant === 'quiet';
  const outlined = variant !== 'default';
  const background = quiet ? alpha(Tw.color.primary, 0.12) : variant === 'default' ? Tw.color.input : alpha(Tw.color.input, 0.3);
  const border = quiet ? alpha(Tw.color.primary, 0.5) : Tw.color.input;
  const tint = quiet ? Tw.color.primary : Tw.color.foreground;
  // L'icône est un peu plus grande quand elle est seule dans le bouton.
  const iconSize = size === 'small' ? 14 : label ? 16 : 18;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      hitSlop={size === 'small' ? 6 : undefined}
      style={({ pressed }) => [
        detail ? styles.plus : styles.action,
        size === 'small' && !detail ? styles.small : null,
        { backgroundColor: background },
        outlined ? { borderWidth: 1, borderColor: border } : null,
        pressed && { transform: [{ scale: 0.95 }] },
        disabled && { opacity: 0.6 },
        style,
      ]}
    >
      {detail ? (
        <>
          <Txt size="base" weight="bold" leading={1} color={tint}>
            {label}
          </Txt>
          <Txt size="xs" weight="medium" leading={1} color={alpha(tint, 0.8)}>
            {detail}
          </Txt>
        </>
      ) : (
        <>
          {Icon ? <Icon size={iconSize} color={tint} fill={iconFill ? tint : 'transparent'} /> : null}
          {label ? (
            <Txt size={size === 'small' ? 'xs' : 'sm'} weight="semibold" color={tint} numberOfLines={numberOfLines}>
              {label}
            </Txt>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    minWidth: 44,
    maxWidth: '100%',
    paddingHorizontal: 10,
    borderRadius: Tw.radius.lg,
  },
  small: { height: 32, minWidth: 32, gap: 4, paddingHorizontal: 10 },
  // Forme du « +1 » : le libellé et son unité sur deux lignes, pour rester étroit dans la bande de la carte.
  plus: { flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 44, minWidth: 56, paddingHorizontal: 8, borderRadius: Tw.radius.lg },
});