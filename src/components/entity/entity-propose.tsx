import { CharacterGenderObj, CharacterSpeciesObj, CompanyTypeObj, TrackTypeObj } from '@actunime/types';
import { entityDraftOf, type IEntityDraft, type IQuickEntitySource } from '@actunime/validations';
import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { FormChips } from '@/components/form-chips';
import { DateField, Field, NumberField } from '@/components/form-fields';
import { SettingsCard, SettingsPage, StatusNote } from '@/components/settings/settings-ui';
import { ErrorState, Loading, errorMessage } from '@/components/states';
import { Colors, Fonts, Radius, Spacing, Tw } from '@/constants/theme';
import { api, type EntityKind, type IEntity } from '@/lib/api';
import { ADDABLE_RELATION, entityImage, entityName } from '@/lib/entity';
import { pickImage } from '@/lib/image-picker';
import { cleanEntityDraft, entityChanges, entityDraftProblem, isAutoLink } from '@/lib/propose-entity';
import { useEntity } from '@/lib/queries';
import { openEntityComplete } from './open-entity';

const optionsOf = (values: Record<string, string | { label: string }>) =>
  Object.entries(values).map(([value, entry]) => ({ value, label: typeof entry === 'string' ? entry : entry.label }));
const GENDERS = optionsOf(CharacterGenderObj);
const SPECIES = optionsOf(CharacterSpeciesObj);
const TYPES: Partial<Record<EntityKind, { value: string; label: string }[]>> = { company: optionsOf(CompanyTypeObj), track: optionsOf(TrackTypeObj) };

/** Proposer une modification d'un personnage, d'une personne, d'une société ou d'une musique : mêmes champs que sur le site. */
export function EntityPropose({ kind, id }: Readonly<{ kind: EntityKind; id: string }>) {
  const entity = useEntity(kind, id);
  return (
    <SettingsPage title="Proposer une modification" description={entity.data ? entityName(entity.data) : undefined}>
      {entity.isPending ? <Loading /> : entity.isError ? <ErrorState error={entity.error} onRetry={() => void entity.refetch()} /> : <EntityForm kind={kind} id={id} entity={entity.data} />}
    </SettingsPage>
  );
}

function EntityForm({ kind, id, entity }: Readonly<{ kind: EntityKind; id: string; entity: IEntity }>) {
  // La fiche telle qu'à l'ouverture : un rechargement en arrière-plan ne doit pas changer ce qui est comparé.
  const [original] = useState<IEntityDraft>(() => entityDraftOf(entity as IQuickEntitySource, kind));
  const [draft, setDraft] = useState<IEntityDraft>(original);
  const [image, setImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const set = (patch: Partial<IEntityDraft>) => setDraft((current) => ({ ...current, ...patch }));

  const changes = useMemo(() => entityChanges(kind, original, draft, image), [kind, original, draft, image]);
  const problem = entityDraftProblem(cleanEntityDraft(draft));
  const send = useMutation({ mutationFn: () => api.proposeEntity(kind, id, changes) });
  const shownImage = image ?? entityImage(entity);
  const types = TYPES[kind];
  const addable = ADDABLE_RELATION[kind];
  const toggle = (current: string | undefined, value: string) => (current === value ? undefined : value);

  const choose = () => {
    setImageError(null);
    pickImage('AVATAR')
      .then((file) => file && setImage(file))
      .catch((error: unknown) => setImageError(errorMessage(error)));
  };

  if (send.isSuccess) {
    return (
      <SettingsCard>
        <StatusNote tone="success">Proposition envoyée. La modération la vérifie ; tu peux suivre son avancement dans « Propositions ».</StatusNote>
      </SettingsCard>
    );
  }

  return (
    <>
      {addable ? (
        <SettingsCard>
          <Button label={addable.label} variant="outline" onPress={() => openEntityComplete(kind, id, addable.relation)} />
        </SettingsCard>
      ) : null}
      <SettingsCard>
        <Field label="Description">
          <TextInput value={draft.description} onChangeText={(description) => set({ description })} multiline accessibilityLabel="Description" style={[styles.input, styles.multiline]} />
        </Field>
        <Field label="Nom original">
          <TextInput value={draft.name} onChangeText={(name) => set({ name })} accessibilityLabel="Nom original" style={styles.input} />
        </Field>
        <Field label="Autres noms">
          {draft.aliases.map((alias, index) => (
            <View key={index} style={styles.row}>
              <TextInput
                value={alias}
                onChangeText={(text) => set({ aliases: draft.aliases.map((other, i) => (i === index ? text : other)) })}
                accessibilityLabel={`Autre nom ${index + 1}`}
                style={[styles.input, styles.flex]}
              />
              <Chip label="Retirer" onPress={() => set({ aliases: draft.aliases.filter((_, i) => i !== index) })} />
            </View>
          ))}
          <View style={styles.start}>
            <Chip label="Ajouter un nom" onPress={() => set({ aliases: [...draft.aliases, ''] })} />
          </View>
        </Field>

        {kind === 'character' ? (
          <>
            <FormChips label="Genre" options={GENDERS} value={draft.gender} onChange={(value) => set({ gender: toggle(draft.gender, value) })} />
            <FormChips label="Espèce" options={SPECIES} value={draft.species} onChange={(value) => set({ species: toggle(draft.species, value) })} />
            <Field label="Âge">
              <NumberField value={draft.age} onChange={(age) => set({ age })} />
            </Field>
          </>
        ) : null}
        {kind === 'person' ? (
          <>
            <Field label="Date de naissance">
              <DateField value={draft.birthDate} onChange={(value) => set({ birthDate: value?.slice(0, 10) ?? null })} />
            </Field>
            <Field label="Date de décès">
              <DateField value={draft.deathDate} onChange={(value) => set({ deathDate: value?.slice(0, 10) ?? null })} />
            </Field>
          </>
        ) : null}
        {types ? (
          <>
            <FormChips label="Type" options={types} value={draft.type} onChange={(type) => set({ type })} />
            <Field label={kind === 'track' ? 'Date de sortie' : 'Date de création'}>
              <DateField allowFuture={kind === 'track'} value={draft.date} onChange={(value) => set({ date: value?.slice(0, 10) ?? null })} />
            </Field>
          </>
        ) : null}

        <Field label="Image">
          <View style={styles.row}>
            {shownImage ? <Image source={{ uri: shownImage }} style={styles.image} contentFit={kind === 'company' ? 'contain' : 'cover'} /> : null}
            <Chip label={shownImage ? 'Remplacer l’image' : 'Choisir une image'} onPress={choose} />
            {image ? <Chip label="Annuler" onPress={() => setImage(null)} /> : null}
          </View>
          {imageError ? <StatusNote tone="error">{imageError}</StatusNote> : null}
        </Field>

        {kind === 'character' ? null : (
          <Field label="Liens">
            {draft.links.map((link, index) =>
              isAutoLink(link.url) ? null : (
                <View key={index} style={styles.link}>
                  <TextInput
                    value={link.name}
                    onChangeText={(name) => set({ links: draft.links.map((other, i) => (i === index ? { ...other, name } : other)) })}
                    placeholder="Nom (Site officiel…)"
                    placeholderTextColor={Colors.textSecondary}
                    accessibilityLabel="Nom du lien"
                    style={styles.input}
                  />
                  <View style={styles.row}>
                    <TextInput
                      value={link.url}
                      onChangeText={(url) => set({ links: draft.links.map((other, i) => (i === index ? { ...other, url } : other)) })}
                      placeholder="https://…"
                      placeholderTextColor={Colors.textSecondary}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                      accessibilityLabel="Adresse du lien"
                      style={[styles.input, styles.flex]}
                    />
                    <Chip label="Retirer" onPress={() => set({ links: draft.links.filter((_, i) => i !== index) })} />
                  </View>
                </View>
              ),
            )}
            <View style={styles.start}>
              <Chip label="Ajouter un lien" onPress={() => set({ links: [...draft.links, { name: '', url: '' }] })} />
            </View>
          </Field>
        )}

        {send.isError ? <StatusNote tone="error">{errorMessage(send.error)}</StatusNote> : null}
        <Button
          label={send.isPending ? 'Envoi…' : 'Envoyer la proposition'}
          disabled={changes.length === 0 || !!problem || send.isPending}
          reason={problem ?? (changes.length === 0 ? 'Modifie au moins un champ pour pouvoir envoyer.' : undefined)}
          onPress={() => send.mutate()}
        />
      </SettingsCard>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  start: { flexDirection: 'row' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  link: { gap: 8 },
  input: { minHeight: 48, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Radius.medium, backgroundColor: Tw.color.input, color: Colors.text, fontFamily: Fonts.medium, fontSize: 14 },
  multiline: { minHeight: 140, textAlignVertical: 'top' },
  image: { width: 72, height: 72, borderRadius: Tw.radius.lg, backgroundColor: Tw.color.muted },
});
