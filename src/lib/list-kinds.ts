import type { LogoIconName } from '@/components/nav/logo-icons.data';
import type { MediaKind } from '@/lib/api';

export interface IListKindOption {
  readonly value: MediaKind;
  readonly label: string;
  readonly hint: string;
  readonly icon: LogoIconName;
}

/** Les deux listes de « Ma liste », dans l'ordre du tiroir ouvert par l'onglet de la barre du bas. */
export const LIST_KINDS: readonly IListKindOption[] = [
  { value: 'anime', label: 'Animes', hint: 'Séries et films que je suis', icon: 'anime' },
  { value: 'manga', label: 'Mangas', hint: 'Mangas, manhwas et light novels que je lis', icon: 'manga' },
];

export const isListKind = (value: string | undefined): value is MediaKind => LIST_KINDS.some((kind) => kind.value === value);

/** Route de Ma liste pour un type de liste. */
export const listHref = (kind: MediaKind) => `/list?kind=${kind}`;
