import { Image } from 'expo-image';
import { quickEntityType } from '@actunime/validations';
import { router, type Href } from 'expo-router';
import { BarChart3, BookOpen, Building2, CircleAlert, ExternalLink, Info, Mic, Music, Pencil, Share2, TriangleAlert, Tv, User, Users, type LucideIcon } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FicheBar, GENERAL_TAB, type IFicheTab } from '@/components/media/fiche-bar';
import { ReportSheet } from '@/components/report/report-sheet';
import { CardCarousel, InfoRow, PRIMARY_PILL, Pill, SectionCard, SectionGrid, type ICarouselItem } from '@/components/media/detail-parts';
import { openMedia } from '@/components/media-row';
import { Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/states';
import { Pressable } from '@/components/tap';
import { Txt } from '@/components/tw';
import { Tw, ScreenGutter, alpha } from '@/constants/theme';
import { RouterBackButton } from '@/components/back-button';
import { mediaId, type EntityKind, type EntityRelation, type IRelated } from '@/lib/api';
import { WEB_URL } from '@/lib/config';
import { missingSentence } from '@/lib/media-missing';
import {
  ADDABLE_RELATION,
  ENTITY_SITE_PATH,
  ENTITY_SECTIONS,
  characterRoleIn,
  entityBadge,
  entityId,
  entityImage,
  entityInfoRows,
  entityName,
  initialsOf,
  missingEntityFields,
  staffJobIn,
  type IEntitySection,
} from '@/lib/entity';
import { formatLabel, linkLabel, mediaTitle } from '@/lib/media';
import { useEntity, useEntityRelation, useIsFavorite, useMetadataNames, useToggleFavorite } from '@/lib/queries';
import { EntityStatsSection } from './entity-stats';
import { openEntity, openEntityComplete, openEntityRelations } from './open-entity';

const ICONS: Record<EntityKind, LucideIcon> = { character: User, person: User, track: Music, company: Building2 };


/** Un lien externe quitte Actunime : il s'ouvre dans le navigateur de lecture de l'app. */
const openExternal = (url: string) => router.navigate({ pathname: '/reading', params: { url, t: String(Date.now()) } });

function itemOf(section: IEntitySection, related: IRelated, overlay?: string): ICarouselItem {
  const id = entityId(related);
  if (section.itemKind === 'anime' || section.itemKind === 'manga') {
    return {
      id,
      title: mediaTitle(related as never),
      imageUrl: related.posterUrl,
      subtitle: formatLabel(related.format) ?? undefined,
      overlay,
      onPress: () => openMedia(section.itemKind as 'anime' | 'manga', mediaId(related)),
    };
  }
  const unnamed = !related.name?.original?.trim();
  if (unnamed && section.relation === 'actors') {
    return { id, title: 'Doubleur à compléter', subtitle: 'Compléter', onPress: () => openEntity('person', id) };
  }
  return {
    id,
    title: entityName(related),
    imageUrl: entityImage(related),
    onPress: () => openEntity(section.itemKind as EntityKind, id),
  };
}

/** Les chiffres de la fiche en tuiles dans l'en-tête (E211) : une par section reliée, avec son total. */
function EntityTiles({ kind, id }: Readonly<{ kind: EntityKind; id: string }>) {
  const sections = ENTITY_SECTIONS[kind];
  const totals = sections.map((section) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- la liste des sections est fixe pour un type donné
    const relation = useEntityRelation(kind, id, section.relation);
    return { title: section.title, total: relation.data?.total ?? relation.data?.results.length ?? null };
  });
  const shown = totals.filter((tile) => tile.total);
  if (shown.length === 0) return null;
  return (
    <View style={styles.tiles}>
      {shown.map((tile) => (
        <View key={tile.title} style={styles.tile}>
          <Txt size="lg" weight="bold">
            {tile.total}
          </Txt>
          <Txt size="xs" color={Tw.color.mutedForeground} numberOfLines={1}>
            {tile.title}
          </Txt>
        </View>
      ))}
    </View>
  );
}

function RelationSection({ kind, id, section, onLayout }: Readonly<{ kind: EntityKind; id: string; section: IEntitySection; onLayout: (y: number) => void }>) {
  const relation = useEntityRelation(kind, id, section.relation);
  const results = relation.data?.results ?? [];
  const jobs = useMetadataNames(
    kind === 'person' ? results.map((related) => staffJobIn(related as never, id)).filter((job): job is number => job !== undefined) : [],
  );
  const addable = ADDABLE_RELATION[kind];
  const add = addable?.relation === section.relation ? { label: 'Ajouter', onPress: () => openEntityComplete(kind, id, addable.relation) } : undefined;
  if (results.length === 0) {
    if (!add || !relation.isSuccess) return null;
    return (
      <SectionCard title={section.title} action={add} onLayout={onLayout}>
        <Txt size="sm" color={Tw.color.mutedForeground}>
          {addable?.empty}
        </Txt>
      </SectionCard>
    );
  }
  const total = relation.data?.total ?? results.length;
  const media = section.itemKind === 'anime' || section.itemKind === 'manga';
  const roleOf = (related: IRelated) => {
    if (!media) return undefined;
    if (kind === 'character') return characterRoleIn(related as never, id);
    if (kind !== 'person') return undefined;
    const job = staffJobIn(related as never, id);
    return job === undefined ? undefined : jobs.data?.find((meta) => String(meta.id) === String(job))?.name;
  };
  return (
    <SectionCard
      title={section.title}
      count={total}
      action={total > results.length ? { label: 'Voir tout', onPress: () => openEntityRelations(kind, id, section.relation) } : add}
      onLayout={onLayout}
    >
      <CardCarousel
        items={results.map((related) => itemOf(section, related, roleOf(related)))}
        kind={section.itemKind === 'manga' ? 'manga' : 'anime'}
        width={media ? 112 : 144}
        placeholder={ICONS[section.itemKind === 'anime' || section.itemKind === 'manga' ? 'person' : (section.itemKind as EntityKind)]}
        square={!media}
        initials={section.itemKind === 'person' || section.itemKind === 'character' || section.itemKind === 'company'}
      />
    </SectionCard>
  );
}

const TAB_ICONS: Record<EntityRelation, LucideIcon> = { animes: Tv, mangas: BookOpen, actors: Mic, artists: Users, characters: Users, tracks: Music };
const TAB_LABELS: Record<EntityRelation, string> = { animes: 'Animes', mangas: 'Mangas', actors: 'Doubleurs', artists: 'Artistes', characters: 'Personnages', tracks: 'Musiques' };

/** Sections du menu, avec les noms des onglets du site : seulement celles qui ont du contenu. */
function useEntityTabs(kind: EntityKind, id: string): IFicheTab[] {
  const shown = ENTITY_SECTIONS[kind].filter((section) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- la liste des sections est fixe pour un type donné
    return (useEntityRelation(kind, id, section.relation).data?.results.length ?? 0) > 0;
  });
  return [
    GENERAL_TAB,
    ...shown.map(({ relation }) => ({ id: relation, label: TAB_LABELS[relation], icon: TAB_ICONS[relation] })),
    ...(kind === 'track' ? [] : [{ id: 'stats', label: 'Statistiques', icon: BarChart3 }]),
  ];
}

/**
 * Fiche d'un personnage, d'une personne, d'une musique ou d'une société, transposée des pages du site
 * (`personnages/$id`, `personnes/$id`, `musiques/$id`, `societes/$id`) : visuel, nom, description, informations,
 * liens externes, puis les œuvres et entités reliées.
 */
export function EntityScreen({ kind, id }: Readonly<{ kind: EntityKind; id: string }>) {
  const entity = useEntity(kind, id);
  const Icon = ICONS[kind];
  // Musique sans visuel : l'affiche de la première œuvre où elle passe (même requête que la section « Diffusée dans »).
  const animes = useEntityRelation(kind, id, 'animes', kind === 'track');
  const [width, setWidth] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});
  const at = (key: string) => (y: number) => {
    offsets.current[key] = y;
  };
  const targetType = quickEntityType(kind);
  const favorite = useIsFavorite(id, targetType);
  const toggleFavorite = useToggleFavorite(id, targetType);
  const [reportOpen, setReportOpen] = useState(false);
  const tabs = useEntityTabs(kind, id);
  const wide = width >= 600;
  const visualWidth = Math.min(200, Math.max(96, Math.round((width - 2 * ScreenGutter) / 3)));

  const back = <RouterBackButton fallback="/" />;

  if (entity.isPending || entity.isError || !entity.data) {
    return (
      <Screen wide>
        <View style={styles.topBack}>{back}</View>
        {entity.isPending ? <Loading /> : <ErrorState error={entity.error ?? new Error('Introuvable')} onRetry={() => void entity.refetch()} />}
      </Screen>
    );
  }

  const data = entity.data;
  const image = entityImage(data) ?? (kind === 'track' ? (animes.data?.results[0]?.posterUrl ?? null) : null);
  const initials = kind === 'company' ? initialsOf(entityName(data)) : '';
  const badge = entityBadge(kind, data);
  const rows = entityInfoRows(kind, data);
  const links = (data.links ?? []).filter((link) => /^https?:\/\//.test(link.url));
  const alias = data.name?.alias?.filter(Boolean) ?? [];
  const system = !!(data as { system?: boolean }).system;
  const missing = system ? [] : missingEntityFields(kind, data);
  const propose = () => router.push(`/propose/${kind}/${id}` as Href);
  const goTab = (tabId: string) => {
    const y = tabId === GENERAL_TAB.id ? 0 : offsets.current[tabId];
    if (y === undefined) return;
    scroll.current?.scrollTo({ y: tabId === GENERAL_TAB.id ? 0 : Math.max(0, (offsets.current.grid ?? 0) + y - 8), animated: true });
  };

  return (
    <Screen wide>
      <ScrollView ref={scroll} contentContainerStyle={styles.content} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={styles.topBack}>{back}</View>

        {data.verified === false ? (
          <View style={styles.warning}>
            <Txt size="sm" color={Tw.color.amber400}>
              Les informations de cette page n’ont pas encore été vérifiées.
            </Txt>
          </View>
        ) : null}

        <View style={styles.hero}>
          <View style={[styles.visual, { width: visualWidth, height: kind === 'company' || kind === 'track' ? visualWidth : visualWidth * 1.4 }]}>
            {image ? (
              <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit={kind === 'company' ? 'contain' : 'cover'} transition={150} />
            ) : initials ? (
              <Txt size="2xl" weight="bold" color={Tw.color.mutedForeground} style={styles.initials}>
                {initials}
              </Txt>
            ) : (
              <Icon size={48} color={Tw.color.mutedForeground} />
            )}
          </View>
          <View style={styles.titleBlock}>
            <Txt size="xl" weight="bold" leading={1.25}>
              {entityName(data)}
            </Txt>
            {alias.length > 0 ? (
              <Txt size="sm" color={Tw.color.mutedForeground} numberOfLines={3}>
                {alias.join(', ')}
              </Txt>
            ) : null}
            {badge ? <Pill label={badge} {...PRIMARY_PILL} /> : null}
            <EntityTiles kind={kind} id={id} />
          </View>
        </View>

        {missing.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={propose} style={styles.missing}>
            <CircleAlert size={16} color={Tw.color.amber500} />
            <Txt size="sm" color={Tw.color.mutedForeground} style={styles.flex}>
              {missingSentence(missing)} ·{' '}
              <Txt size="sm" weight="semibold" color={Tw.color.amber500}>
                Compléter
              </Txt>
            </Txt>
          </Pressable>
        ) : null}

        <FicheBar
          leading={
            system ? null : (
              <Button
                label={favorite.data ? 'Dans tes favoris' : 'Ajouter aux favoris'}
                variant={favorite.data ? 'outline' : 'primary'}
                accessibilityState={{ selected: !!favorite.data }}
                onPress={() => toggleFavorite.mutate()}
                style={styles.favorite}
              />
            )
          }
          tabs={tabs}
          onTab={goTab}
          actions={[
            {
              id: 'partager',
              label: 'Partager',
              icon: Share2,
              onPress: () => void Share.share({ message: `${entityName(data)} — ${WEB_URL}/${ENTITY_SITE_PATH[kind]}/${id}` }).catch(() => undefined),
            },
          ]}
          more={
            system
              ? []
              : [
                  { id: 'proposer', label: 'Proposer une modification', icon: Pencil, onPress: propose },
                  { id: 'signaler', label: 'Signaler', icon: TriangleAlert, onPress: () => setReportOpen(true) },
                ]
          }
        />

        {data.description ? (
          <Txt size="sm" color={Tw.color.mutedForeground} style={[styles.description, wide && styles.gutterWide]}>
            {data.description}
          </Txt>
        ) : null}

        <SectionGrid columns={width >= 900 ? 2 : 1} onTop={at('grid')} style={[styles.sections, wide && styles.gutterWide]}>
          {rows.length > 0 ? (
            <SectionCard title="Informations" icon={Info}>
              {rows.map((row, index) => (
                <InfoRow key={row.label} label={row.label} value={row.value} first={index === 0} />
              ))}
            </SectionCard>
          ) : null}

          {links.length > 0 ? (
            <SectionCard title="Liens externes">
              <View style={styles.wrap}>
                {links.map((link) => (
                  <Pressable key={link.url} onPress={() => openExternal(link.url)} style={styles.linkPill}>
                    <Txt size="xs" weight="medium">
                      {linkLabel(link)}
                    </Txt>
                    <ExternalLink size={12} color={Tw.color.foreground} />
                  </Pressable>
                ))}
              </View>
            </SectionCard>
          ) : null}

          {ENTITY_SECTIONS[kind].map((section) => (
            <RelationSection key={section.relation} kind={kind} id={id} section={section} onLayout={at(section.relation)} />
          ))}

          {kind === 'track' ? null : <EntityStatsSection kind={kind} id={id} onLayout={at('stats')} />}
        </SectionGrid>
      </ScrollView>
      <ReportSheet open={reportOpen} onClose={() => setReportOpen(false)} targetId={id} targetType={targetType} targetName={entityName(data)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 120 },
  topBack: { paddingHorizontal: ScreenGutter, paddingTop: 8, paddingBottom: 8 },
  warning: {
    marginHorizontal: ScreenGutter,
    marginBottom: 12,
    padding: 12,
    borderRadius: Tw.radius.lg,
    borderWidth: 1,
    borderColor: alpha(Tw.color.amber500, 0.4),
    backgroundColor: alpha(Tw.color.amber500, 0.1),
  },
  // Visuel à gauche (un tiers de la largeur), nom, alias, pastille et chiffres à droite, à toutes les largeurs (règle L10).
  flex: { flex: 1 },
  favorite: { width: '100%' },
  missing: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, marginHorizontal: ScreenGutter, minHeight: 44 },
  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, paddingHorizontal: ScreenGutter },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  tile: { minWidth: 72, paddingHorizontal: 10, paddingVertical: 6, borderRadius: Tw.radius.md, backgroundColor: alpha(Tw.color.foreground, 0.05) },
  gutterWide: { paddingHorizontal: 24 },
  initials: { fontSize: 48, lineHeight: 56 },
  visual: {
    borderRadius: Tw.radius.xl,
    overflow: 'hidden',
    backgroundColor: Tw.color.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 6 },
  centered: { textAlign: 'center' },
  description: { paddingHorizontal: ScreenGutter, paddingTop: 16 },
  sections: { paddingHorizontal: ScreenGutter, paddingTop: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Tw.color.border,
  },
});
