import { describe, expect, it } from 'vitest';

import { buildMediaUpdate, buildRelationAdd, buildRelationCreate, mediaChanges, newTempId, type IMediaDraft } from './propose';

const base: IMediaDraft = { synopsis: 'Un synopsis.', total: 12, status: 'AIRING', start: '2026-01-05T12:00:00.000Z', end: null };

describe('buildMediaUpdate', () => {
  it('ne renvoie rien sans changement', () => {
    expect(buildMediaUpdate('anime', base, { ...base })).toEqual({});
  });
  it('ne garde que les champs modifiés', () => {
    expect(buildMediaUpdate('anime', base, { ...base, synopsis: ' Nouveau. ', total: 24 })).toEqual({ synopsis: 'Nouveau.', episodesInfo: { total: 24 } });
  });
  it('un manga change ses chapitres', () => {
    expect(buildMediaUpdate('manga', base, { ...base, total: 100 })).toEqual({ chaptersInfo: { total: 100 } });
  });
  it('compare les dates au jour près', () => {
    expect(buildMediaUpdate('anime', base, { ...base, start: '2026-01-05T00:00:00.000Z' })).toEqual({});
    expect(buildMediaUpdate('anime', base, { ...base, end: '2026-03-30T12:00:00.000Z' })).toEqual({ date: { end: '2026-03-30' } });
  });
  it('le statut change seul', () => {
    expect(buildMediaUpdate('anime', base, { ...base, status: 'ENDED' })).toEqual({ status: 'ENDED' });
  });
  it('un champ vidé est proposé comme effacé (B145)', () => {
    expect(buildMediaUpdate('anime', base, { ...base, total: undefined, status: undefined, start: null, synopsis: '' })).toEqual({
      synopsis: '',
      episodesInfo: { total: null },
      status: null,
      date: { start: null },
    });
  });
});

describe('buildRelationAdd', () => {
  it('ajoute une société par son identifiant', () => {
    expect(buildRelationAdd('companies', { id: 'c1' })).toEqual({ companies: [{ id: 'c1' }] });
  });
  it('ajoute une musique avec ses épisodes quand ils sont donnés', () => {
    expect(buildRelationAdd('tracks', { id: 't1', startEpisode: 1, endEpisode: 12 })).toEqual({ tracks: [{ id: 't1', startEpisode: 1, endEpisode: 12 }] });
    expect(buildRelationAdd('tracks', { id: 't1' })).toEqual({ tracks: [{ id: 't1' }] });
    expect(buildRelationAdd('tracks', { id: 't1', startEpisode: 0, endEpisode: 0 })).toEqual({ tracks: [{ id: 't1' }] });
  });
});

describe('personnages', () => {
  it('ajoute un personnage existant avec son rôle', () => {
    expect(buildRelationAdd('characters', { id: 'p1', role: 'PRINCIPAL' })).toEqual({ characters: [{ id: 'p1', role: 'PRINCIPAL' }] });
  });
  it('crée un personnage (nom, genre facultatif) avec son rôle sur la relation, sans artistes', () => {
    expect(buildRelationCreate('characters', { name: ' Maya ', role: 'SECONDAIRE', gender: 'FEMININ' }, 'temp_z')).toEqual({
      characters: [{ id: 'temp_z', role: 'SECONDAIRE' }],
      dependencies: [{ tempId: 'temp_z', entityType: 'Character', mainDependency: { name: { original: 'Maya' }, gender: 'FEMININ' } }],
    });
  });
});

describe('staff', () => {
  it('ajoute une personne avec son poste', () => {
    expect(buildRelationAdd('staffs', { id: 'p1', job: 12 })).toEqual({ staffs: [{ id: 'p1', job: 12 }] });
  });
  it('crée la personne (nom seulement) et la rattache avec son poste', () => {
    expect(buildRelationCreate('staffs', { name: 'Yuki Test', job: 7 }, 'temp_s')).toEqual({
      staffs: [{ id: 'temp_s', job: 7 }],
      dependencies: [{ tempId: 'temp_s', entityType: 'Person', mainDependency: { name: { original: 'Yuki Test' } } }],
    });
  });
});

describe('buildRelationCreate', () => {
  it('crée une musique avec son nom et son type, rattachée par un identifiant provisoire', () => {
    expect(buildRelationCreate('tracks', { name: '  Mon opening ', type: 'OPENING', startEpisode: 1 }, 'temp_x')).toEqual({
      tracks: [{ id: 'temp_x', startEpisode: 1 }],
      dependencies: [{ tempId: 'temp_x', entityType: 'Track', mainDependency: { name: { original: 'Mon opening' }, type: 'OPENING' } }],
    });
  });
  it('crée une société', () => {
    expect(buildRelationCreate('companies', { name: 'Studio Test', type: 'STUDIO' }, 'temp_y')).toEqual({
      companies: [{ id: 'temp_y' }],
      dependencies: [{ tempId: 'temp_y', entityType: 'Company', mainDependency: { name: { original: 'Studio Test' }, type: 'STUDIO' } }],
    });
  });
  it("l'identifiant provisoire commence par temp_", () => {
    expect(newTempId()).toMatch(/^temp_[a-z0-9]+$/);
  });
});

describe('mediaChanges', () => {
  it('rien à envoyer sans changement', () => {
    expect(mediaChanges('anime', base, { ...base }, { poster: null, banner: null })).toEqual([]);
  });
  it('réunit les champs, l’affiche et la bannière', () => {
    const changes = mediaChanges('anime', base, { ...base, total: 24 }, { poster: 'data:image/jpeg;base64,AAAA', banner: 'data:image/jpeg;base64,BBBB' });
    expect(changes.map((change) => change.key)).toEqual(['fields', 'poster', 'banner']);
    expect(changes[1]?.relation?.images).toEqual([{ id: 'temp_image_poster', label: 'POSTER' }]);
  });
});
