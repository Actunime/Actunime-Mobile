import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ActIcon } from '@/components/act-icon';
import { StatusLine } from '@/components/cards/poster-badges';
import { Pressable } from '@/components/tap';
import { Poster } from '@/components/poster';
import { ThemedText } from '@/components/themed-text';
import { usePalette } from '@/components/theme-context';
import { cardOverride } from '@/lib/palette';
import { Floating, Spacing } from '@/constants/theme';
import { mediaId, type IMedia, type MediaKind } from '@/lib/api';
import { formatDisplay } from '@/lib/list-status';
import { formatLongDate, mediaTitle } from '@/lib/media';

export function openMedia(kind: MediaKind, id: string) {
  router.push({ pathname: '/media/[kind]/[id]', params: { kind, id } });
}

interface IMediaRowProps {
  kind: MediaKind;
  media: IMedia;
  /** Ligne secondaire sous le titre (par défaut : année et statut de l'œuvre). */
  subtitle?: string | null;
  right?: React.ReactNode;
}

/** Ligne de résultat : affiche, titre et un résumé ; appui = fiche de l'œuvre. */
export function MediaRow({ kind, media, subtitle, right }: Readonly<IMediaRowProps>) {
  const palette = usePalette();
  const format = formatDisplay(kind, media.format);
  const date = formatLongDate(media.date?.start);
  return (
    <Pressable style={({ pressed }) => [styles.row, cardOverride(palette), pressed && styles.pressed]} onPress={() => openMedia(kind, mediaId(media))}>
      <Poster uri={media.posterUrl} width={72} />
      <View style={styles.body}>
        <ThemedText type="smallBold" numberOfLines={2}>
          {mediaTitle(media)}
        </ThemedText>
        {subtitle ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {subtitle}
          </ThemedText>
        ) : null}
        {subtitle === undefined ? (
          <>
            <View style={styles.format}>
              <ActIcon name={format.icon} color={format.color} />
              <ThemedText type="small">{format.label}</ThemedText>
            </View>
            <StatusLine media={media} extra={date} />
          </>
        ) : null}
      </View>
      {right}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two,
    ...Floating,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.8 },
  body: { flex: 1, gap: Spacing.one },
  format: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
});
