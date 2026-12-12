import { describe, expect, it } from 'vitest';

import { parseDescribe, plainDescribe } from './activity-describe';

describe('parseDescribe', () => {
  it('relie les objets qui ont un écran dans l’app', () => {
    expect(parseDescribe('Ajout de [Naruto](Anime:12) par [Kana](Character:7)')).toEqual([
      { text: 'Ajout de ' },
      { text: 'Naruto', route: '/media/anime/12' },
      { text: ' par ' },
      { text: 'Kana', route: '/character/7' },
    ]);
  });
  it('garde le nom des objets sans écran, propositions comprises', () => {
    expect(parseDescribe('Approbation de la [Proposition #485134](Proposal:0891485134) — Création')).toEqual([
      { text: 'Approbation de la ' },
      { text: 'Proposition #485134' },
      { text: ' — Création' },
    ]);
  });
});

describe('plainDescribe', () => {
  it('garde le texte des liens internes, tous types', () => {
    expect(plainDescribe("Ajout de l'anime [ai wo taberu](Anime:8212073982) à la liste (Terminé)")).toBe("Ajout de l'anime ai wo taberu à la liste (Terminé)");
    expect(plainDescribe('[Proposition #1](Proposal:1) validée')).toBe('Proposition #1 validée');
  });
  it('laisse le reste intact', () => {
    expect(plainDescribe('Mise à jour (note, date de fin)')).toBe('Mise à jour (note, date de fin)');
  });
});
