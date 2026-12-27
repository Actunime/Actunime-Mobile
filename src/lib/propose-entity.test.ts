import { ProposalBaseBody, buildEntityRelation, buildQuickProposal, entityDraftOf } from '@actunime/validations';
import { describe, expect, it } from 'vitest';

import { ADDABLE_RELATION, entityInfoRows, isEntityKind, missingEntityFields } from './entity';
import { entityChanges, entityDraftProblem } from './propose-entity';

const person = entityDraftOf({ name: { original: 'Haruka' }, birthDate: '1992-03-26T23:00:00.000Z', links: [{ name: 'Site', url: 'https://a.fr' }] }, 'person');

describe('entityChanges', () => {
  it('ne propose rien sans changement, ni pour une ligne laissée vide', () => {
    expect(entityChanges('person', person, person, null)).toEqual([]);
    expect(entityChanges('person', person, { ...person, aliases: [' '], links: [...person.links, { name: '', url: '' }] }, null)).toEqual([]);
  });

  it('groupe les champs et l’image dans une proposition que l’API accepte', () => {
    const changes = entityChanges('person', person, { ...person, description: 'Doubleuse' }, 'data:image/png;base64,AAAA');
    const body = buildQuickProposal('person', '7', changes);
    expect(ProposalBaseBody.safeParse(body).error).toBeUndefined();
    expect(body).toMatchObject({ entityType: 'Person', targetEntityId: '7', mainDependency: { description: 'Doubleuse' }, images: [{ label: 'AVATAR' }] });
  });

  it('ajoute un doubleur à un personnage', () => {
    const relation = buildEntityRelation('actors', { name: 'Voix', job: 44, language: 'FRENCH' }, 'temp_1');
    const body = buildQuickProposal('character', '7', [{ key: 'actors', label: 'Doubleur', relation }]);
    expect(ProposalBaseBody.safeParse(body).error).toBeUndefined();
    expect(body).toMatchObject({ entityType: 'Character', characterActors: [{ id: 'temp_1', job: 44, language: 'FRENCH' }] });
  });
});

describe('entityDraftProblem', () => {
  it('refuse un nom vide, des dates inversées et un lien incomplet', () => {
    expect(entityDraftProblem(person)).toBeNull();
    expect(entityDraftProblem({ ...person, name: ' ' })).toMatch(/nom/);
    expect(entityDraftProblem({ ...person, deathDate: '1990-01-01' })).toMatch(/décès/);
    expect(entityDraftProblem({ ...person, links: [{ name: 'Site', url: 'a.fr' }] })).toMatch(/lien/);
  });
});

describe('fiches des personnages, personnes, sociétés et musiques (E249)', () => {
  it('affiche le jour de naissance français, pas la veille', () => {
    expect(entityInfoRows('person', { birthDate: '1992-03-26T23:00:00.000Z' } as never)).toEqual([{ label: 'Naissance', value: '27 mars 1992' }]);
  });

  it('dit ce qui manque', () => {
    expect(missingEntityFields('character', { id: '1', name: { original: 'A' } } as never)).toEqual(['la description', "l'image", 'des informations']);
    expect(missingEntityFields('company', { description: 'x', logoUrl: 'l', createdDate: '1999-04-01' } as never)).toEqual([]);
  });

  it('distingue les œuvres des autres fiches', () => {
    expect(['anime', 'manga', 'character', 'track'].map(isEntityKind)).toEqual([false, false, true, true]);
    expect(Object.keys(ADDABLE_RELATION)).toEqual(['character', 'track']);
  });
});
