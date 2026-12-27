import { useEffect, useRef, useState } from 'react';

import { airedFor } from '@/components/cards/media-cards';
import { ListEntrySheet } from '@/components/list/list-entry-sheet';
import { openMedia } from '@/components/media-row';
import { mediaId, type IListEntry, type IMedia, type ListStatus, type MediaKind } from '@/lib/api';
import { MEDIA_STATUS_LABELS } from '@/lib/list-form';
import { formatDisplay } from '@/lib/list-status';
import { mediaTitle, totalOf } from '@/lib/media';
import { isAlreadyInList } from '@/lib/recommendations';
import { useIsFavorite, usePatchEntry, useRemoveEntry, useSaveEntry, useToggleFavorite } from '@/lib/queries';

interface IManageEntryProps {
  kind: MediaKind;
  media: IMedia | null;
  /** Mon entrée pour l'œuvre (cache de ma liste), `null` si elle n'y est pas encore. */
  entry: IListEntry | null;
  open: boolean;
  onClose: () => void;
  /** Noms des genres de l'œuvre, pour les petites pastilles du haut. */
  genres?: string[];
  /** Le bouton « Voir la fiche » n'a pas de sens depuis la fiche elle-même. */
  hideViewEntity?: boolean;
  /** Appelé une fois l'œuvre ajoutée à ma liste depuis le tiroir. */
  onSaved?: () => void;
}

/**
 * Gestion d'une œuvre dans ma liste sur téléphone (`ManageListEntry` du site). Hors de ma liste, le tiroir demande
 * d'abord le statut : rien n'est enregistré avant ce choix (PO, 2026-12-14) ; ensuite il montre tous les réglages.
 */
export function ManageEntry({ kind, media, entry, open, onClose, genres, hideViewEntity, onSaved }: Readonly<IManageEntryProps>) {
  const save = useSaveEntry();
  const patch = usePatchEntry();
  const remove = useRemoveEntry();
  const creating = useRef(false);
  const mediaType = kind === 'anime' ? 'Anime' : 'Manga';
  const id = media ? mediaId(media) : undefined;
  const favorite = useIsFavorite(open ? id : undefined, mediaType);
  const toggleFavorite = useToggleFavorite(id, mediaType);

  const [addError, setAddError] = useState(false);
  const create = async (status: ListStatus) => {
    if (!id || creating.current) return;
    creating.current = true;
    setAddError(false);
    try {
      await save.mutateAsync({ mediaId: id, mediaType, fields: { status }, update: {} });
      onSaved?.();
    } catch (error) {
      creating.current = false;
      if (isAlreadyInList(error)) onSaved?.();
      else setAddError(true);
    }
  };

  useEffect(() => {
    if (open) return;
    creating.current = false;
    setAddError(false);
  }, [open]);

  const total = totalOf(kind, media);
  return (
    <ListEntrySheet
      open={open && !!id}
      onClose={onClose}
      entry={entry}
      addError={addError}
      kind={kind}
      title={mediaTitle(media)}
      posterUrl={media?.posterUrl}
      subtitle={total ? `${total} ${kind === 'anime' ? 'épisodes' : 'chapitres'}` : undefined}
      infoBadges={[
        media ? formatDisplay(kind, media.format).label : undefined,
        media?.status ? MEDIA_STATUS_LABELS[media.status] : undefined,
        media?.episodesInfo?.durationMinutes ? `${media.episodesInfo.durationMinutes} min` : undefined,
        ...(genres ?? []).slice(0, 3),
      ].filter((label): label is string => !!label)}
      total={total}
      available={airedFor(kind, media)}
      onViewEntity={
        id && !hideViewEntity
          ? () => {
              onClose();
              openMedia(kind, id);
            }
          : undefined
      }
      onChange={(p) => {
        if (entry) patch.mutate({ entry, patch: p });
        else if (p.status) void create(p.status);
      }}
      isFavorite={!!favorite.data}
      onToggleFavorite={id ? () => toggleFavorite.mutate() : undefined}
      onRemove={entry ? () => remove.mutate({ entry, mediaId: id ?? '' }) : undefined}
    />
  );
}
