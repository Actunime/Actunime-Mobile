import { describe, expect, it } from 'vitest';

import { ENTITY_SECTIONS, characterRoleIn, staffJobIn, unwrapRelated, entityBadge, entityImage, entityInfoRows, entityName, initialsOf, voiceLine, voicesOfLink } from './entity';

describe('entityName / entityImage', () => {
  it('prend le nom d’origine, ou « Sans nom »', () => {
    expect(entityName(({ name: { original: ' Youngwoo Shin ' } } as never))).toBe('Youngwoo Shin');
    expect(entityName(({} as never))).toBe('Sans nom');
    expect(entityName(null)).toBe('Sans nom');
  });

  it('prend l’avatar, puis la pochette, puis le logo', () => {
    expect(entityImage({ avatarUrl: 'a', coverUrl: 'c', logoUrl: 'l' } as never)).toBe('a');
    expect(entityImage({ avatarUrl: null, coverUrl: 'c', logoUrl: 'l' } as never)).toBe('c');
    expect(entityImage(({ logoUrl: 'l' } as never))).toBe('l');
    expect(entityImage(({} as never))).toBeNull();
  });
});

describe('entityBadge', () => {
  it('rôle d’un personnage, type d’une musique ou d’une société, rien pour une personne', () => {
    expect(entityBadge('character', ({ role: 'PRINCIPAL' } as never))).toBe('Principal');
    expect(entityBadge('track', ({ type: 'ENDING' } as never))).toBe('Ending');
    expect(entityBadge('company', ({ type: 'PRODUCER' } as never))).toBe('Producteur');
    expect(entityBadge('person', ({ role: 'PRINCIPAL' } as never))).toBeUndefined();
    expect(entityBadge('character', ({} as never))).toBeUndefined();
  });
});

describe('entityInfoRows', () => {
  it('personnage : espèce, genre, âge (0 compris)', () => {
    expect(entityInfoRows('character', ({ species: 'ELFE', gender: 'FEMININ', age: 0 } as never))).toEqual([
      { label: 'Espèce', value: 'Elfe' },
      { label: 'Genre', value: 'Féminin' },
      { label: 'Âge', value: '0' },
    ]);
  });

  it('personne : naissance et décès en dates longues', () => {
    const rows = entityInfoRows('person', ({ birthDate: '1980-05-03T00:00:00.000Z' } as never));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.label).toBe('Naissance');
    expect(rows[0]!.value).toMatch(/1980/);
  });

  it('société : année de fondation ; rien sans donnée', () => {
    expect(entityInfoRows('company', ({ createdDate: '1999-04-01T00:00:00.000Z' } as never))).toEqual([{ label: 'Fondée', value: '1999' }]);
    expect(entityInfoRows('track', ({} as never))).toEqual([]);
    expect(entityInfoRows('person', null)).toEqual([]);
  });
});

describe('ENTITY_SECTIONS', () => {
  it('suit les sections du site pour chaque entité', () => {
    expect(ENTITY_SECTIONS.character.map((s) => s.title)).toEqual(['Apparaît dans (animes)', 'Apparaît dans (mangas)', 'Doubleurs']);
    expect(ENTITY_SECTIONS.person.map((s) => s.relation)).toEqual(['animes', 'mangas', 'characters', 'tracks']);
    expect(ENTITY_SECTIONS.track.map((s) => s.title)).toEqual(['Diffusée dans', 'Artistes']);
    expect(ENTITY_SECTIONS.company.map((s) => s.relation)).toEqual(['animes', 'mangas']);
  });
});

describe('doubleurs d’un personnage dans une œuvre (ADR-026)', () => {
  const person = (id: string, name: string) => ({ id, data: { name: { original: name }, avatarUrl: `https://img/${id}.webp` } });

  it('préfère les doubleurs du lien à ceux de la fiche', () => {
    const link = { actors: [person('p1', 'Du lien')], data: { actors: [person('p2', 'De la fiche')] } };
    expect(voicesOfLink(link).map((voice) => voice.name)).toEqual(['Du lien']);
  });

  it('se rabat sur la fiche quand le lien n’en porte pas', () => {
    expect(voicesOfLink({ data: { actors: [person('p2', 'De la fiche')] } }).map((voice) => voice.id)).toEqual(['p2']);
  });

  it('un lien sans doubleur (liste vide) l’emporte sur la fiche', () => {
    expect(voicesOfLink({ actors: [], data: { actors: [person('p2', 'De la fiche')] } })).toEqual([]);
  });

  it('écarte les personnes sans nom chargé et résume sur une ligne', () => {
    const link = { actors: [{ id: 'x' }, person('p1', 'A'), person('p2', 'B'), person('p3', 'C')] };
    expect(voicesOfLink(link)).toHaveLength(3);
    expect(voiceLine(link)).toBe('Voix : A, B…');
    expect(voiceLine({})).toBeUndefined();
  });
});

describe('initialsOf', () => {
  it('prend la première lettre des deux premiers mots', () => {
    expect(initialsOf('Kyoto Animation')).toBe('KA');
    expect(initialsOf('studio pierrot co')).toBe('SP');
  });
  it('ignore la ponctuation et garde un seul mot', () => {
    expect(initialsOf('A-1 Pictures')).toBe('A1');
    expect(initialsOf('MAPPA')).toBe('M');
    expect(initialsOf('')).toBe('');
  });
});

describe('rôle dans une œuvre (E211)', () => {
  it('donne le rôle du personnage', () => {
    const work = { characters: [{ id: 'c1', role: 'PRINCIPAL' }, { id: 'c2', role: 'SECONDAIRE' }] };
    expect(characterRoleIn(work, 'c2')).toBe('Secondaire');
    expect(characterRoleIn(work, 'c3')).toBeUndefined();
  });
  it('donne le poste de la personne', () => {
    const work = { staffs: [{ id: 'p1', job: 10003 }, { id: 'p2', job: '10004' }] };
    expect(staffJobIn(work, 'p1')).toBe(10003);
    expect(staffJobIn(work, 'p2')).toBe(10004);
    expect(staffJobIn(undefined, 'p1')).toBeUndefined();
  });
});

describe('unwrapRelated', () => {
  it('déballe un doubleur enveloppé, sans toucher une œuvre', () => {
    const voice = { id: 'p1', language: 'FRENCH', data: { id: 'p1', name: { original: 'Sophie Pyronnet' }, avatarUrl: 'a.webp' } };
    expect(unwrapRelated(voice as never)).toMatchObject({ id: 'p1', language: 'FRENCH', name: { original: 'Sophie Pyronnet' }, avatarUrl: 'a.webp' });
    const work = { id: 'a1', title: { original: 'Blue Box' } };
    expect(unwrapRelated(work as never)).toBe(work);
  });
});
