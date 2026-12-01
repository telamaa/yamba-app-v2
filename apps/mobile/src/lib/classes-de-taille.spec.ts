/**
 * classes-de-taille.spec.ts — la tablette est servie, et le texte reste lisible.
 * ==============================================================================
 * Les nombres visés sont ceux de vrais appareils, pas des valeurs rondes : un seuil
 * juste sur le papier et faux sur un iPad mini n'aurait rien gardé.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  classeDeTaille,
  colonnesDeCartes,
  gouttiere,
  largeurDeLecture,
  LARGEUR_DE_LECTURE,
  SEUILS_DE_CLASSE,
  supporteDeuxVolets,
} from './classes-de-taille';
import { CIBLE_TACTILE_MINIMALE, TAILLES_DICONE } from './icones';

/** Des largeurs MESURÉES, en points, telles que les systèmes les rapportent. */
const APPAREILS = {
  'iPhone SE': 375,
  'iPhone 15': 393,
  'iPhone 15 Pro Max': 430,
  'iPad mini (portrait)': 744,
  'iPad Air (portrait)': 820,
  'iPad Air (paysage)': 1180,
  'iPad Pro 12,9 (paysage)': 1366,
  'Split View etroit': 320,
} as const;

describe('la classe de taille', () => {
  it('range chaque appareil là où on l’attend', () => {
    expect(classeDeTaille(APPAREILS['iPhone SE'])).toBe('compacte');
    expect(classeDeTaille(APPAREILS['iPhone 15 Pro Max'])).toBe('compacte');
    expect(classeDeTaille(APPAREILS['iPad mini (portrait)'])).toBe('moyenne');
    expect(classeDeTaille(APPAREILS['iPad Air (portrait)'])).toBe('moyenne');
    expect(classeDeTaille(APPAREILS['iPad Air (paysage)'])).toBe('large');
    expect(classeDeTaille(APPAREILS['iPad Pro 12,9 (paysage)'])).toBe('large');
  });

  it('un iPad en Split View étroit redevient COMPACT — c’est la place qui décide, pas l’appareil', () => {
    expect(classeDeTaille(APPAREILS['Split View etroit'])).toBe('compacte');
  });

  it('les bornes appartiennent à la classe du DESSUS, sans trou ni recouvrement', () => {
    expect(classeDeTaille(SEUILS_DE_CLASSE.moyenne - 1)).toBe('compacte');
    expect(classeDeTaille(SEUILS_DE_CLASSE.moyenne)).toBe('moyenne');
    expect(classeDeTaille(SEUILS_DE_CLASSE.large - 1)).toBe('moyenne');
    expect(classeDeTaille(SEUILS_DE_CLASSE.large)).toBe('large');
  });

  it('une largeur impossible ne fait pas tomber la mise en page', () => {
    for (const absurde of [0, -1, Number.NaN, Number.POSITIVE_INFINITY * 0]) {
      expect(classeDeTaille(absurde)).toBe('compacte');
    }
  });
});

describe('la largeur de lecture', () => {
  it('occupe le téléphone moins ses gouttières', () => {
    const l = APPAREILS['iPhone 15'];
    expect(largeurDeLecture(l)).toBe(l - gouttiere(l) * 2);
  });

  it('cesse de grandir dès qu’il y a trop de place — une ligne trop longue perd l’œil', () => {
    expect(largeurDeLecture(APPAREILS['iPad Pro 12,9 (paysage)'])).toBe(LARGEUR_DE_LECTURE);
    expect(largeurDeLecture(APPAREILS['iPad Air (paysage)'])).toBe(LARGEUR_DE_LECTURE);
  });

  it('ne dépasse JAMAIS l’écran, quelle que soit la largeur', () => {
    for (const l of Object.values(APPAREILS)) expect(largeurDeLecture(l)).toBeLessThanOrEqual(l);
  });

  it('croît sans jamais décroître quand l’écran s’élargit', () => {
    let precedente = 0;
    for (let l = 200; l <= 1600; l += 7) {
      const courante = largeurDeLecture(l);
      expect(courante).toBeGreaterThanOrEqual(precedente);
      precedente = courante;
    }
  });
});

describe('les colonnes de cartes', () => {
  it('restent à UNE sur un téléphone et sur un iPad en portrait', () => {
    expect(colonnesDeCartes(APPAREILS['iPhone 15'])).toBe(1);
    expect(colonnesDeCartes(APPAREILS['iPad Air (portrait)'])).toBe(1);
  });

  it('passent à deux en paysage, à trois sur le très grand', () => {
    expect(colonnesDeCartes(APPAREILS['iPad Air (paysage)'])).toBe(2);
    expect(colonnesDeCartes(APPAREILS['iPad Pro 12,9 (paysage)'])).toBe(3);
  });

  it('ne donnent jamais une carte plus étroite qu’un iPhone — sinon on rétrécit en croyant aérer', () => {
    const PLUS_ETROIT_TOLERE = 340;
    for (let l = 320; l <= 1600; l += 13) {
      const parCarte = (l - gouttiere(l) * 2) / colonnesDeCartes(l);
      if (l >= PLUS_ETROIT_TOLERE) expect(parCarte).toBeGreaterThanOrEqual(PLUS_ETROIT_TOLERE - gouttiere(l) * 2);
    }
  });
});

describe('le volet latéral', () => {
  it('n’apparaît que là où il tient', () => {
    expect(supporteDeuxVolets(APPAREILS['iPhone 15'])).toBe(false);
    expect(supporteDeuxVolets(APPAREILS['iPad Air (portrait)'])).toBe(false);
    expect(supporteDeuxVolets(APPAREILS['iPad Air (paysage)'])).toBe(true);
  });
});

describe('la déclaration de l’application', () => {
  const manifeste = JSON.parse(readFileSync(resolve(__dirname, '../../app.json'), 'utf8')) as {
    expo: { orientation?: string; ios?: { supportsTablet?: boolean } };
  };

  it('déclare la prise en charge des tablettes — sans quoi l’iPad sert un iPhone agrandi', () => {
    expect(manifeste.expo.ios?.supportsTablet).toBe(true);
  });

  it('ne verrouille plus le portrait — une tablette se tient en paysage', () => {
    expect(manifeste.expo.orientation).not.toBe('portrait');
  });
});

describe('les cibles tactiles', () => {
  it('retiennent le plus exigeant des deux systèmes (48 dp Material > 44 pt Apple)', () => {
    expect(CIBLE_TACTILE_MINIMALE).toBe(48);
  });

  it('laissent le GLYPHE plus petit que sa cible — c’est la zone qui porte le minimum', () => {
    for (const cote of Object.values(TAILLES_DICONE)) {
      expect(cote).toBeLessThan(CIBLE_TACTILE_MINIMALE);
    }
  });
});
