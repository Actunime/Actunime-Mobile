import type { IMemberListInsights } from '@actunime/types';

import { formatDay, formatDuration, formatPercent, formatSpan, plural } from './insights';

/**
 * Seuils du « côté ombre » (`SHADOW_THRESHOLDS` du site) : une information n'apparaît que lorsqu'elle est notable.
 * Deux membres n'ont donc pas la même section, et un membre sans mauvaise habitude n'en voit aucune.
 */
export const SHADOW_THRESHOLDS = {
  stalledMin: 3,
  backlogMin: 8,
  backlogShare: 0.15,
  backlogOldestDays: 180,
  onHoldMin: 3,
  onHoldLongestDays: 180,
  paceAverageDays: 45,
  droppedMin: 3,
  droppedRate: 0.1,
  silenceDays: 60,
  gapsLongMin: 3,
  gapsLongShare: 0.15,
  resumesMedianDays: 14,
  resumesNeverMin: 2,
  flopsMin: 3,
  shelfMin: 3,
} as const;

const T = SHADOW_THRESHOLDS;

export interface IShadowCard {
  key: string;
  kicker: string;
  title: string;
  hint: string;
  image?: string | null;
}

export interface IShadow {
  cards: IShadowCard[];
  stalledShelf: boolean;
  backlogShelf: boolean;
  flops: boolean;
}

/** Cartes et rangées du « côté ombre », mêmes textes et mêmes seuils que le site (`ShadowSection`). */
export function shadowOf(data: IMemberListInsights, isAnime: boolean): IShadow {
  const { stalled, backlog, onHold, pace, dropping, silence, flops, habits } = data.shadow;
  const unit = isAnime ? 'ép.' : 'ch.';
  const cards: IShadowCard[] = [];

  const showStalled = stalled.count >= T.stalledMin;
  if (showStalled) {
    cards.push({
      key: 'stalled',
      kicker: 'Assiduité',
      title: `${stalled.count} sur ${stalled.ofInProgress} à l'arrêt`,
      hint: `${plural(stalled.ofInProgress, 'œuvre')} en cours, dont ${stalled.count} pas touchée${stalled.count > 1 ? 's' : ''} depuis un mois ou plus${
        stalled.longestIdleDays ? ` (la pire : ${formatSpan(stalled.longestIdleDays)})` : ''
      }`,
      image: stalled.items[0]?.posterUrl,
    });
  }

  const backlogShare = backlog.planned / Math.max(backlog.ofEntries, 1);
  const showBacklog = backlog.planned >= T.backlogMin && (backlogShare >= T.backlogShare || (backlog.oldestDays ?? 0) >= T.backlogOldestDays);
  if (showBacklog) {
    cards.push({
      key: 'backlog',
      kicker: 'Pile à regarder',
      title: `${plural(backlog.planned, 'œuvre')} en attente`,
      hint: `${formatPercent(backlogShare)} de la liste${backlog.oldestDays ? ` · la plus ancienne attend depuis ${formatSpan(backlog.oldestDays)}` : ''}`,
      image: backlog.items[0]?.posterUrl,
    });
  }

  if (onHold.longestDays && (onHold.count >= T.onHoldMin || onHold.longestDays >= T.onHoldLongestDays)) {
    cards.push({
      key: 'hold',
      kicker: 'En pause',
      title: `Depuis ${formatSpan(onHold.longestDays)}`,
      hint: `${plural(onHold.count, 'œuvre')} en pause${onHold.item?.title ? ` · la plus ancienne : « ${onHold.item.title} »` : ''}`,
      image: onHold.item?.posterUrl,
    });
  }

  if (pace.sample >= 3 && pace.averageDays !== undefined && pace.averageDays >= T.paceAverageDays) {
    cards.push({
      key: 'pace',
      kicker: 'Temps pour finir',
      title: `${formatSpan(pace.averageDays)} en moyenne`,
      hint: pace.slowest ? `Le plus long : « ${pace.slowest.title ?? 'une œuvre'} » en ${formatSpan(pace.slowest.value)}` : `Sur ${pace.sample} œuvres terminées`,
      image: pace.slowest?.posterUrl,
    });
  }

  if (dropping.rate !== undefined && dropping.rate >= T.droppedRate && data.records.dropped.count >= T.droppedMin) {
    const worst = dropping.worstGenre;
    cards.push({
      key: 'dropping',
      kicker: 'Abandons',
      title: `${formatPercent(dropping.rate)} laissées de côté`,
      hint: [
        `${plural(data.records.dropped.count, 'abandon')}${
          data.records.dropped.minutes ? `, environ ${formatDuration(data.records.dropped.minutes)} vues avant d'arrêter` : ''
        }`,
        dropping.typicalUnit ? `en général vers ${unit} ${dropping.typicalUnit}` : null,
        worst ? `genre le plus lâché : ${worst.label ?? worst.key} (${worst.dropped}/${worst.total})` : null,
      ]
        .filter(Boolean)
        .join(' · '),
    });
  }

  if (silence.longestGapDays && silence.longestGapDays >= T.silenceDays && silence.from && silence.to) {
    cards.push({
      key: 'silence',
      kicker: 'Plus long silence',
      title: formatSpan(silence.longestGapDays),
      hint: `Sans terminer ${isAnime ? 'd’anime' : 'de manga'}, du ${formatDay(silence.from)} au ${formatDay(silence.to)}`,
    });
  }

  // Reconstitués depuis les activités : absents d'une liste importée, sans assez d'historique.
  const gaps = habits?.gaps;
  const longGaps = gaps?.longShare ? Math.round(gaps.longShare * gaps.sample) : 0;
  if (gaps?.longShare && longGaps >= T.gapsLongMin && gaps.longShare >= T.gapsLongShare) {
    cards.push({
      key: 'gaps',
      kicker: `Entre deux ${isAnime ? 'épisodes' : 'chapitres'}`,
      title: `${formatPercent(gaps.longShare)} de reprises tardives`,
      hint: [
        'reprises après un mois ou plus d’arrêt',
        gaps.medianDays !== undefined ? `écart typique : ${formatSpan(gaps.medianDays)}` : null,
        gaps.longest?.title ? `la plus longue absence : « ${gaps.longest.title} », ${formatSpan(gaps.longest.value)} sans y toucher` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      image: gaps.longest?.posterUrl,
    });
  }

  const resumes = habits?.resumes;
  if (resumes?.medianDays !== undefined && (resumes.medianDays >= T.resumesMedianDays || resumes.neverResumed >= T.resumesNeverMin)) {
    cards.push({
      key: 'resumes',
      kicker: 'Reprise après une pause',
      title: `${formatSpan(resumes.medianDays)} en général`,
      hint: [
        `sur ${plural(resumes.sample, 'reprise')}`,
        resumes.neverResumed > 0 ? `${plural(resumes.neverResumed, 'pause')} jamais reprise${resumes.neverResumed > 1 ? 's' : ''}` : null,
        resumes.longest?.title ? `la plus longue : « ${resumes.longest.title} », ${formatSpan(resumes.longest.value)}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      image: resumes.longest?.posterUrl,
    });
  }

  return {
    cards,
    stalledShelf: showStalled && stalled.items.length >= T.shelfMin,
    backlogShelf: showBacklog && backlog.items.length >= T.shelfMin,
    flops: flops.length >= T.flopsMin,
  };
}
