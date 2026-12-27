import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActIcon } from '@/components/act-icon';
import { Txt } from '@/components/tw';
import { Tw } from '@/constants/theme';
import type { IListEntry, IMedia, ListStatus, MediaKind } from '@/lib/api';
import { LIST_STATUS_META, MEDIA_STATUS_COLOR, badgesFold, formatDisplay, pillText } from '@/lib/list-status';
import { MEDIA_STATUS_LABELS, STATUS_LABELS } from '@/lib/list-form';
import { STATE_COLOR, type IStateDisplay } from '@/lib/state-tone';

const DARK = 'rgba(0,0,0,0.82)';

/**
 * Badges du haut d'une affiche, comme le site (E240) : à gauche le format puis le public, à droite un seul signal.
 * Icône colorée et mot blanc sur fond sombre ; quand la place manque, la gauche devient un seul badge d'icônes.
 */
export function PosterBadges({ kind, media, relation }: Readonly<{ kind: MediaKind; media: IMedia; /** Œuvre liée : son lien (« Suite ») remplace le mot du format, seul badge de l'affiche. */ relation?: string }>) {
  const [width, setWidth] = useState(0);
  const type = formatDisplay(kind, media.format);
  const format = relation ? { ...type, label: relation } : type;
  const red = media.audience === 'RED_ZONE';
  const audience = relation ? null : red ? 'Zone rouge' : media.audience === 'MATURE' ? 'Public averti' : null;
  const signal = !relation && media.verified === false ? 'À vérifier' : null;
  const labels = audience ? [format.label, audience] : [format.label];
  // Pas de survol sur téléphone : le lien d'une œuvre liée garde toujours son mot, quitte à le raccourcir.
  const fold = !relation && (!width || badgesFold(labels, signal, width));
  const word = (label: string) =>
    fold ? null : (
      <Txt size="10" weight="semibold" color="#fff" numberOfLines={1} style={styles.shrink}>
        {label}
      </Txt>
    );
  return (
    <View
      style={styles.zone}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={[...labels, signal].filter(Boolean).join(', ')}
    >
      <View style={[styles.left, fold && styles.group]}>
        <View style={[styles.badge, fold && styles.folded]}>
          <ActIcon name={format.icon} color={format.color} />
          {word(format.label)}
        </View>
        {audience ? (
          <View style={[styles.badge, fold && styles.folded, red && styles.red]}>
            <ActIcon name={red ? 'block' : 'averti'} color={red ? '#fff' : STATE_COLOR.stopped} />
            {word(audience)}
          </View>
        ) : null}
      </View>
      {signal ? (
        <View style={[styles.badge, styles.signal]}>
          <ActIcon name="alerte" color={STATE_COLOR.waiting} />
          {width >= 140 ? (
            <Txt size="10" weight="semibold" color="#fff" numberOfLines={1}>
              {signal}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Pastille de ma progression, en bas à gauche de l'affiche ou dans une ligne. */
export function ListPill({ entry, kind, total, onPoster, foldWord, markMine }: Readonly<{ entry: IListEntry; kind: MediaKind; total?: number; onPoster?: boolean; /** Place comptée : un statut sans chiffre se replie en icône. */ foldWord?: boolean; /** À côté de la progression d'un autre membre : « Toi » devant la mienne. */ markMine?: boolean }>) {
  const meta = LIST_STATUS_META[entry.status];
  const text = pillText(entry, kind, total);
  return (
    <View style={[styles.pill, onPoster && styles.pillOnPoster]} accessible accessibilityLabel={`Ma liste : ${meta.short}, ${text}`}>
      {markMine ? (
        <Txt size="11" weight="semibold" color="#fff">
          Toi
        </Txt>
      ) : null}
      <ActIcon name={meta.icon} size={15} color={meta.color} />
      {foldWord && text === meta.short ? null : (
        <Txt size="11" weight="semibold" tabular color="#fff" numberOfLines={1}>
          {text}
        </Txt>
      )}
    </View>
  );
}

/** Statut de diffusion en texte : un point de couleur, puis « Terminé · 2023 ». */
export function StatusLine({ media, extra, small }: Readonly<{ media: IMedia; extra?: string | null; small?: boolean }>) {
  const label = media.status ? MEDIA_STATUS_LABELS[media.status] : undefined;
  const text = [label, extra].filter(Boolean).join(' · ');
  if (!text) return null;
  return (
    <View style={[styles.line, small && { gap: 4 }]}>
      {label ? <View style={[styles.dot, { backgroundColor: MEDIA_STATUS_COLOR[media.status!] ?? STATE_COLOR.idle }]} /> : null}
      <Txt size={small ? '10' : 'xs'} color={Tw.color.mutedForeground} numberOfLines={1} style={styles.flex}>
        {text}
      </Txt>
    </View>
  );
}

/** Badge d'état dans un texte ou une rangée : icône colorée, mot à la couleur du texte, fond neutre. */
export function StateBadge({ state }: Readonly<{ state: IStateDisplay }>) {
  return (
    <View style={styles.state}>
      <ActIcon name={state.icon} color={STATE_COLOR[state.tone]} />
      <Txt size="11" weight="semibold">
        {state.label}
      </Txt>
    </View>
  );
}

/** Statut de liste d'un membre, à côté de son nom. */
export function ListStatusBadge({ status }: Readonly<{ status: ListStatus }>) {
  const { tone, icon } = LIST_STATUS_META[status];
  return <StateBadge state={{ tone, icon, label: STATUS_LABELS[status] }} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  zone: { position: 'absolute', top: 4, left: 4, right: 4, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 3 },
  shrink: { flexShrink: 1 },
  left: { flexDirection: 'row', gap: 3, flexShrink: 1 },
  group: { gap: 0, borderRadius: 4, backgroundColor: DARK, overflow: 'hidden' },
  badge: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4, height: 20, paddingHorizontal: 6, borderRadius: 4, backgroundColor: DARK },
  folded: { paddingHorizontal: 4, borderRadius: 0, backgroundColor: 'transparent' },
  red: { backgroundColor: '#d3000a' },
  signal: { marginLeft: 'auto', paddingHorizontal: 5 },
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: DARK },
  pillOnPoster: { position: 'absolute', left: 4, bottom: 4, maxWidth: '92%' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  state: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, height: 22, paddingHorizontal: 8, borderRadius: Tw.radius.sm, backgroundColor: 'rgba(255,255,255,0.1)' },
});
