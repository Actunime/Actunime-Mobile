/**
 * Charte Actunime (`ui/src/theme.css`, thème sombre) convertie en hexadécimal.
 * L'app est sombre uniquement, comme la maquette validée (E56) : pas de thème clair.
 */
export const Colors = {
  text: '#f9fafb', // --foreground
  background: '#000616', // --background
  backgroundElement: '#030a1d', // --card
  backgroundSelected: '#102866', // --muted
  textSecondary: '#bed5ff', // --muted-foreground
  primary: '#0099ff', // --primary
  primaryForeground: '#000616', // texte sur fond primary : 6,8:1 (le clair n'en donnait que 2,8:1)
  border: 'rgba(255, 255, 255, 0.1)', // --border
  input: '#2b4587', // --input
  destructive: '#ff6467', // --destructive
  success: '#41a867', // --success
  warning: '#d39045', // --warning
  anime: '#6b9aff', // --c-anime
  manga: '#f072b3', // --c-manga
} as const;

export type ThemeColor = keyof typeof Colors;

/** Outfit, la police du site : une famille par graisse (Android ne gère pas `fontWeight` sur une police personnalisée). */
export const Fonts = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Marge latérale unique de tous les écrans (16 dp) : le contenu ne s'en écarte jamais. */
export const ScreenGutter = 16;

/** Rayons du site : `rounded-md` (5,2 dp), `rounded-lg` (7,2 dp, boutons et cartes), `rounded-xl` (11,2 dp). */
export const Radius = { small: 5.2, medium: 7.2, large: 11.2 } as const;
export const MaxContentWidth = 720;

/**
 * Transposition des classes Tailwind du site (`ui/src/theme.css`, thème sombre) : 1 unité = 4 dp.
 * Les écrans portés du site s'écrivent avec ces jetons pour garder les mêmes tailles, rayons et couleurs.
 */
export const Tw = {
  /** `rounded-*` : `--radius` (0,45rem = 7,2 dp) et ses dérivés, aux valeurs exactes du site (1 px CSS = 1 dp) ; `base` = `rounded` (0,25rem), celui des `Card` du site. */
  radius: { sm: 3.2, base: 4, md: 5.2, lg: 7.2, xl: 11.2, '2xl': 15.2, full: 9999 },
  /** `text-*` : taille et hauteur de ligne par défaut de Tailwind. */
  text: {
    // 12 dp au minimum (convention Android/iOS) : les tailles « 10 » et « 11 » du site sont relevées à 12.
    '10': { fontSize: 12, lineHeight: 16 },
    '11': { fontSize: 12, lineHeight: 16 },
    xs: { fontSize: 12, lineHeight: 16 },
    sm: { fontSize: 14, lineHeight: 20 },
    base: { fontSize: 16, lineHeight: 24 },
    lg: { fontSize: 18, lineHeight: 28 },
    xl: { fontSize: 20, lineHeight: 28 },
    '2xl': { fontSize: 24, lineHeight: 32 },
  },
  /**
   * Échelle des surfaces, du plus sombre au plus clair ; chaque niveau a un rôle et un seul :
   * `background` (page) < `muted` (creux : pistes de progression, fonds d'avatar) < `card` (cartes, panneaux, tiroirs)
   * < `input` (champs et boutons secondaires : ce qui se manipule). `accent` ne sert qu'aux teintes d'appui.
   */
  color: {
    foreground: '#f9fafb',
    background: '#000616',
    card: '#030a1d',
    muted: '#102866',
    mutedForeground: '#bed5ff',
    accent: '#174283',
    input: '#2b4587',
    ring: '#3c5aa6',
    border: 'rgba(255, 255, 255, 0.1)',
    primary: '#0099ff',
    /** Fond des boutons et pastilles pleines : texte clair à 5,1:1 (sur `primary`, 2,8:1 seulement). */
      primaryForeground: '#000616',
    success: '#41a867',
    warning: '#d39045',
    destructive: '#ff6467',
    // Palette Tailwind v4 utilisée par les cartes du site.
    blue400: '#51a2ff',
    blue500: '#2b7fff',
    blue600: '#155dfc',
    green400: '#05df72',
    green500: '#00c950',
    green600: '#00a63e',
    yellow400: '#fdc700',
    yellow500: '#f0b100',
    yellow600: '#d08700',
    red400: '#ff6467',
    red500: '#fb2c36',
    red600: '#e7000b',
    purple400: '#c27aff',
    purple500: '#ad46ff',
    purple600: '#9810fa',
    orange400: '#ff8904',
    orange500: '#ff6900',
    orange600: '#f54900',
    amber400: '#ffb900',
    amber500: '#fe9a00',
    amber600: '#e17100',
    emerald500: '#00bc7d',
    gray400: '#99a1af',
    gray500: '#6a7282',
    gray600: '#4a5565',
    rose400: '#ff637e',
    rose500: '#ff2056',
  },
} as const;

/**
 * Bloc de contenu, comme les cartes du site : surface `card`, `rounded-lg`, sans bordure ni ombre. Tous les blocs
 * (cartes de liste, Mon suivi, fiche, profil) s'en servent.
 */
export const Floating = {
  backgroundColor: Tw.color.card,
  borderRadius: Tw.radius.lg,
} as const;

/** Ce qui flotte au-dessus du contenu (barre d'annulation, barre de sélection) : un bloc avec l'ombre `shadow-lg` du site. */
export const Overlay = {
  ...Floating,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.35,
  shadowRadius: 8,
  elevation: 6,
} as const;

/** Éclaircit une couleur `#rrggbb` en la mélangeant à du blanc (`amount` de 0 à 1) : texte lisible sur sa propre teinte. */
export function lighten(hex: string, amount: number): string {
  const value = hex.replace('#', '');
  const channel = (i: number) => Math.round(parseInt(value.slice(i, i + 2), 16) + (255 - parseInt(value.slice(i, i + 2), 16)) * amount);
  return `rgb(${channel(0)}, ${channel(2)}, ${channel(4)})`;
}

/** Couleur avec opacité (`bg-primary/10` → `alpha(Tw.color.primary, 0.1)`), pour une couleur `#rrggbb`. */
export function alpha(hex: string, opacity: number): string {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

/**
 * Choix actif (pastille de filtre, statut choisi, onglet, segment) : l'actif des `Tabs` de `@actunime/ui`
 * (`bg-input/30 border-input text-foreground`), neutre, sans bleu (PO, 2026-12-14). Le texte passe en `foreground` ;
 * seule l'icône d'un statut garde la couleur du statut. Les tiroirs « Quelle liste ? » et « Que cherches-tu ? »,
 * qui mènent ailleurs, gardent leur ligne active bleue.
 */
export const Selected = {
  backgroundColor: alpha(Tw.color.input, 0.3),
  borderColor: Tw.color.input,
  color: Tw.color.foreground,
} as const;
