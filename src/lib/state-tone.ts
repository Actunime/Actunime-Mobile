import type { LogoIconName } from '@/components/nav/logo-icons.data';

/**
 * Code couleur unique des états, celui du site (`--state-*`) : bleu en cours, vert c'est bon, orange ça attend, rouge
 * arrêté ou refusé, violet prévu, gris rien à faire. C'est l'icône qui prend la couleur, jamais le fond d'un badge.
 */
export type StateTone = 'progress' | 'done' | 'waiting' | 'stopped' | 'planned' | 'idle';

export const STATE_COLOR: Record<StateTone, string> = {
  progress: '#0099ff',
  done: '#41a867',
  waiting: '#d39045',
  stopped: '#ff6467',
  planned: '#b57bff',
  idle: '#9aa5bd',
};

/** Familles d'œuvres : anime turquoise, manga rose, romans sable (`--c-*` du site). */
export const KIND_COLOR = { anime: '#35c9cf', manga: '#f072b3', roman: '#e6d3a3' } as const;

export interface IStateDisplay {
  tone: StateTone;
  icon: LogoIconName;
  label: string;
}

/** États d'une proposition, mêmes mots que le site. */
export const PROPOSAL_STATES: Record<string, IStateDisplay> = {
  PENDING: { tone: 'waiting', icon: 'attente', label: 'En attente' },
  IN_REVIEW: { tone: 'progress', icon: 'search', label: 'En relecture' },
  APPROVED: { tone: 'done', icon: 'check', label: 'Approuvée' },
  REJECTED: { tone: 'stopped', icon: 'abandon', label: 'Refusée' },
  CORRECTION_REQUESTED: { tone: 'waiting', icon: 'pencil', label: 'Correction demandée' },
  LINKED: { tone: 'idle', icon: 'transfer', label: 'Liée à une fiche existante' },
};
