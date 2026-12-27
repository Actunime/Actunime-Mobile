import type { IActivity } from '@actunime/types';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActivityCard } from '@/components/activity/activity-card';
import { ManageEntry } from '@/components/list/manage-entry';
import { ErrorState } from '@/components/states';
import type { IListEntry, MediaKind } from '@/lib/api';
import { getActivityMedia } from '@/lib/list-activity';
import { useMedia } from '@/lib/queries';

/** Activités en cartes, avec ma liste sur chaque œuvre : « Ajouter » demande le statut, ma pastille ouvre mon entrée. */
export function ActivityFeed({ activities, entries }: Readonly<{ activities: IActivity[]; /** Toute ma liste, animes et mangas. */ entries: IListEntry[] }>) {
  const [managed, setManaged] = useState<{ kind: MediaKind; id: string } | null>(null);
  const mine = useMemo(() => new Map(entries.map((entry) => [entry.mediaId, entry])), [entries]);
  // Même requête et même cache que la fiche : l'activité ne porte pas tout `IMedia`.
  const media = useMedia(managed?.kind ?? 'anime', managed?.id);
  return (
    <View style={styles.list}>
      {activities.map((activity) => {
        const target = getActivityMedia(activity);
        return (
          <ActivityCard
            key={activity.id}
            activity={activity}
            myEntry={target ? mine.get(target.targetId) : null}
            onMyList={target ? () => setManaged({ kind: target.type === 'Manga' ? 'manga' : 'anime', id: target.targetId }) : undefined}
          />
        );
      })}
      {managed && media.isError ? <ErrorState error={media.error} onRetry={() => void media.refetch()} /> : null}
      <ManageEntry
        kind={managed?.kind ?? 'anime'}
        media={media.data ?? null}
        entry={managed ? (mine.get(managed.id) ?? null) : null}
        open={!!managed && !!media.data}
        onClose={() => setManaged(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: 10 } });
