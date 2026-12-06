/**
 * bag-products.spec.ts — le mot juste pour une franchise de bagage (D228).
 * ===========================================================================
 * **La fiche qui compte est la ③**, et elle vise l'angle mort de D83 : une clé
 * i18n CALCULÉE (`families.bagNames.${bagLabelKey(...)}`). Personne ne la voit —
 * ni `tsc` (un gabarit se type toujours), ni le contrôle i18n de la CI (il
 * compare FR et EN entre EUX, donc une clé absente des DEUX passe), ni un
 * rendu, puisque ce harnais n'en fait aucun. Une clé manquante ferait LIRE LE
 * CHEMIN DE LA CLÉ au Voyageur.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  BAG_FRANCHISE_KG,
  BAG_LABEL_KEYS,
  bagActive,
  bagLabelKey,
  bagPerKg,
} from '@/lib/bag-products';
import { FRANCHISE_CABINE_KG, FRANCHISE_SOUTE_KG, forfaitActif, forfaitParKilo } from '@/lib/publish-pricing';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

/**
 * L'espace de noms du mobile est le NOM DU FICHIER : `messages/fr/publish.json`
 * commence directement à `back`, sans enveloppe `publish`. Le premier jet de
 * cette fiche lisait `.publish.families` et rougissait sur cinq fiches à la
 * fois — *quand une fiche rougit en bloc, on doute de la fiche avant de douter
 * du code.*
 */
const dictionnaire = (locale: 'fr' | 'en') =>
  JSON.parse(readFileSync(join(MOBILE, `messages/${locale}/publish.json`), 'utf8')).families;

/* ─────────────────────────────────────────────────────────────────────── */

describe('① le module est la MÊME copie des deux côtés', () => {
  it('octet pour octet', () => {
    const ici = readFileSync(join(MOBILE, 'src/lib/bag-products.ts'));
    const laBas = readFileSync(join(WEB, 'src/lib/bag-products.ts'));
    expect(laBas.equals(ici)).toBe(true);
  });

  it('et il n’importe RIEN', () => {
    // On vise l'USAGE, jamais l'orthographe : le mot « import » vit dans
    // l'en-tête qui explique pourquoi il n'y en a pas.
    const source = readFileSync(join(MOBILE, 'src/lib/bag-products.ts'), 'utf8');
    expect(source).not.toMatch(/^\s*import\s/m);
    expect(source).not.toMatch(/\brequire\(/);
  });
});

describe('② le mode choisit le MOT, jamais le produit', () => {
  it('les trois modes ont chacun leur clé, pour les deux produits', () => {
    expect(bagLabelKey('CHECKED_BAG_23KG', 'PLANE')).toBe('checked.PLANE');
    expect(bagLabelKey('CHECKED_BAG_23KG', 'TRAIN')).toBe('checked.TRAIN');
    expect(bagLabelKey('CHECKED_BAG_23KG', 'CAR')).toBe('checked.CAR');
    expect(bagLabelKey('CABIN_BAG_12KG', 'PLANE')).toBe('cabin.PLANE');
    expect(bagLabelKey('CABIN_BAG_12KG', 'TRAIN')).toBe('cabin.TRAIN');
    expect(bagLabelKey('CABIN_BAG_12KG', 'CAR')).toBe('cabin.CAR');
  });

  it('mode INCONNU : le libellé NEUTRE, jamais le vocabulaire de l’avion', () => {
    // *Dans le doute, le mot qui reste juste quelle que soit la réponse.*
    // « Soute » serait faux deux fois sur trois.
    for (const absent of [null, undefined, '', 'BOAT', 'plane'] as never[]) {
      expect(bagLabelKey('CHECKED_BAG_23KG', absent)).toBe('checked.neutral');
      expect(bagLabelKey('CABIN_BAG_12KG', absent)).toBe('cabin.neutral');
    }
  });

  it('les kilos, eux, ne dépendent PAS du mode — ce sont des produits vendus', () => {
    // PRC-04 : figés dans le contrat public, le moteur de prix et le snapshot
    // immuable d'un Booking. D228 ne change que des mots.
    expect(BAG_FRANCHISE_KG.CHECKED_BAG_23KG).toBe(23);
    expect(BAG_FRANCHISE_KG.CABIN_BAG_12KG).toBe(12);
    expect(BAG_FRANCHISE_KG.CHECKED_BAG_23KG).toBe(FRANCHISE_SOUTE_KG);
    expect(BAG_FRANCHISE_KG.CABIN_BAG_12KG).toBe(FRANCHISE_CABINE_KG);
  });

  it('`bagLabelKey` ne rend JAMAIS une clé hors du catalogue', () => {
    const produits = ['CHECKED_BAG_23KG', 'CABIN_BAG_12KG'] as const;
    const modes = ['PLANE', 'TRAIN', 'CAR', null, undefined, 'INCONNU'] as never[];
    for (const p of produits) {
      for (const m of modes) {
        expect(BAG_LABEL_KEYS).toContain(bagLabelKey(p, m));
      }
    }
  });
});

describe('③ LA GARDE — les huit clés CALCULÉES existent dans les deux dictionnaires', () => {
  it('le catalogue en compte bien huit, et il se garde lui-même', () => {
    // Une liste qui se vide rendrait la fiche suivante verte sans rien vérifier.
    expect(BAG_LABEL_KEYS).toHaveLength(8);
    expect(new Set(BAG_LABEL_KEYS).size).toBe(8);
  });

  for (const locale of ['fr', 'en'] as const) {
    it(`aucune clé manquante en ${locale} — sinon le Voyageur lit le CHEMIN de la clé`, () => {
      const bags = dictionnaire(locale).bagNames;
      const manquantes = BAG_LABEL_KEYS.filter((cle) => {
        const [famille, variante] = cle.split('.');
        const valeur = bags?.[famille]?.[variante];
        return typeof valeur !== 'string' || valeur.trim() === '';
      });
      expect(manquantes).toEqual([]);
    });
  }

  it('et les deux locales disent des mots DIFFÉRENTS pour des modes différents', () => {
    // Un dictionnaire qui recopierait le même libellé partout passerait la
    // fiche précédente en étant exactement le défaut qu'on corrige.
    const fr = dictionnaire('fr').bagNames;
    expect(new Set([fr.checked.PLANE, fr.checked.TRAIN, fr.checked.CAR]).size).toBe(3);
    expect(new Set([fr.cabin.PLANE, fr.cabin.TRAIN, fr.cabin.CAR]).size).toBe(3);
  });

  it('le libellé NEUTRE ne contient ni « soute » ni « cabine »', () => {
    const fr = dictionnaire('fr').bagNames;
    for (const neutre of [fr.checked.neutral, fr.cabin.neutral]) {
      expect(neutre.toLowerCase()).not.toContain('soute');
      expect(neutre.toLowerCase()).not.toContain('cabine');
    }
  });

  it('et le mot de l’AVION ne sort pas du mode avion', () => {
    const fr = dictionnaire('fr').bagNames;
    expect(fr.checked.TRAIN.toLowerCase()).not.toContain('soute');
    expect(fr.checked.CAR.toLowerCase()).not.toContain('soute');
    expect(fr.cabin.TRAIN.toLowerCase()).not.toContain('cabine');
    expect(fr.cabin.CAR.toLowerCase()).not.toContain('cabine');
  });
});

describe('④ RG-B-29 — le forfait suspendu, et il n’a plus qu’une implémentation', () => {
  it('actif seulement si le prix est posé ET que la capacité contient la franchise', () => {
    expect(bagActive(40, 23, 30)).toBe(true);
    expect(bagActive(40, 23, 23)).toBe(true);
    expect(bagActive(40, 23, 22)).toBe(false);
    expect(bagActive(0, 23, 30)).toBe(false);
    expect(bagActive(null, 23, 30)).toBe(false);
    expect(bagActive(40, 23, null)).toBe(false);
  });

  it('le nom français du téléphone DÉLÈGUE — il ne recopie pas la règle', () => {
    // *Une règle en deux exemplaires n'est pas une règle, c'est un pari sur le
    // fait qu'on les modifiera ensemble.* On compare les deux sorties sur le
    // domaine entier, bornes comprises.
    for (const prix of [null, 0, 1, 40]) {
      for (const capacite of [null, 0, 11, 12, 22, 23, 30]) {
        expect(forfaitActif(prix, 23, capacite)).toBe(bagActive(prix, 23, capacite));
        expect(forfaitActif(prix, 12, capacite)).toBe(bagActive(prix, 12, capacite));
      }
    }
  });

  it('la lecture en €/kg : null quand il n’y a rien à lire, jamais « 0 €/kg »', () => {
    expect(bagPerKg(46, 23)).toBe(2);
    expect(bagPerKg(45, 23)).toBe(1.96);
    expect(bagPerKg(0, 23)).toBeNull();
    expect(bagPerKg(null, 23)).toBeNull();
    // Une franchise à zéro diviserait par zéro et rendrait `Infinity`, qui
    // traverse toutes les comparaisons et s'affiche « ∞ €/kg ».
    expect(bagPerKg(46, 0)).toBeNull();
    expect(forfaitParKilo(46, 23)).toBe(bagPerKg(46, 23));
  });
});
