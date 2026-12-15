import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  ETATS_A_TENIR,
  HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN,
  hauteurDeLEtatCourant,
} from '@/lib/hauteur-de-la-remise';
import {
  ESPACE_DE_BASE,
  INTERSTICES_DE_LA_REMISE,
  RESERVE_DU_MODELE,
  RESPIRATION_MAXIMALE,
  respirationDeLaRemise,
} from '@/lib/respiration-de-la-remise';

/**
 * respiration-de-la-remise.spec.ts — R43.4 ③ / D334
 * =================================================
 * *« Les éléments sont trop coincés dans cette page […] faire respirer tous les
 * éléments. »*
 *
 * ⚠️ **Et d'abord : les quatre états TIENNENT.** Mon chiffre contraire venait du
 * modèle nourri avec la forme d'AVANT D258 (D334 1A). Ces fiches rejouent la
 * mesure, parce que *un chiffre de gouvernance se vérifie contre le code, pas
 * contre un document*.
 */

const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const sansCommentaires = (code: string) =>
  code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/^[ \t]*\/\/.*$/gm, ' ');

const ECRAN = 'src/app/deal/[id]/deliver.tsx';

/** Un iPhone récent, encoches déduites — la hauteur que l'écran de la recette a. */
const GRAND_ECRAN = 852 - 59 - 34;

describe('① la mesure REJOUÉE : les quatre états tiennent', () => {
  it.each(ETATS_A_TENIR.map((e) => [JSON.stringify(e), e] as const))(
    '%s tient sous le plafond du plus petit écran',
    (_nom, etat) => {
      expect(hauteurDeLEtatCourant(etat)).toBeLessThanOrEqual(HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN);
    },
  );

  /**
   * **LE CHIFFRE EXACT DU PIRE ÉTAT**, épinglé : c'est lui qui a été rapporté
   * faux (668) trois fois de suite. *Un chiffre qu'une fiche tient ne se recopie
   * plus de mémoire.*
   */
  it('le pire état mesure 514 pour un plafond de 627', () => {
    const pire = Math.max(...ETATS_A_TENIR.map((e) => hauteurDeLEtatCourant(e)));
    /**
     * **596 → 544 → 514**, en trois lots du même jour : le ruban du parcours est
     * parti (R47.1, −52), puis le bouton pleine largeur a cédé la place à la
     * tuile, qui vit DANS la grille (R48.1, −30 dans cet état).
     *
     * Le chiffre est épinglé parce qu'il a déjà été rapporté **faux** une fois
     * (D334 1A) : *un chiffre qu'une fiche tient ne se recopie plus de mémoire.*
     */
    expect(pire).toBe(514);
    expect(HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN).toBe(627);
  });
});

describe('② la respiration est bornée des DEUX côtés', () => {
  /**
   * **R47.1 — LA RÈGLE, PLUS L'INSTANCE.** Cette fiche épinglait un CAS (« le pire
   * état sur un SE ne respire pas »), vrai tant que le ruban occupait 52 pt. Il
   * est parti, le cas a disparu, et la fiche aurait pu être supprimée — *ce qui
   * aurait emporté la règle avec lui*. Elle énonce donc la règle : **en dessous de
   * la réserve, on ne distribue rien**, quel que soit l'écran.
   */
  it('zéro dès que la marge n’excède pas la réserve', () => {
    const pire = Math.max(...ETATS_A_TENIR.map((e) => hauteurDeLEtatCourant(e)));
    expect(respirationDeLaRemise(pire + RESERVE_DU_MODELE, pire)).toBe(0);
    expect(respirationDeLaRemise(pire + 1, pire)).toBe(0);
  });

  it('plafonnée quand la marge abonde — une page ne se disloque pas', () => {
    expect(respirationDeLaRemise(4000, 400)).toBe(RESPIRATION_MAXIMALE);
  });

  /**
   * **LA RÉSERVE N'EST JAMAIS CONSOMMÉE.** Le budget est une borne INFÉRIEURE —
   * son propre en-tête le dit : *« ça déborde » est sûr, « ça tient » est
   * probable.* Distribuer toute la marge d'une borne inférieure transformerait un
   * modèle prudent en promesse imprudente.
   */
  it('une marge inférieure à la réserve ne donne rien', () => {
    for (const marge of [0, 1, RESERVE_DU_MODELE - 1, RESERVE_DU_MODELE]) {
      expect(respirationDeLaRemise(600 + marge, 600)).toBe(0);
    }
    expect(respirationDeLaRemise(600 + RESERVE_DU_MODELE + INTERSTICES_DE_LA_REMISE, 600)).toBe(1);
  });

  /** Une hauteur illisible ne produit pas un espacement inventé. */
  it.each([undefined, null, NaN, 0, -100, '800', {}])('%p ne produit aucune respiration', (v) => {
    expect(respirationDeLaRemise(v, 400)).toBe(0);
    expect(respirationDeLaRemise(800, v)).toBe(0);
  });

  /**
   * **R46.1 — LE PLAFOND A ÉTÉ RELEVÉ, et la borne vient d'un nombre du dépôt.**
   * 16 était trop prudent pour qu'on voie la différence (*« la page remise du
   * colis n'a toujours pas changé »*). 28 porte l'écart à **32**, la hauteur du
   * rembourrage interne d'une section : au-delà, l'espace ENTRE deux blocs
   * dépasserait l'espace DANS un bloc, et la page cesserait de se lire comme une
   * suite.
   */
  it('l’écart maximal vaut le rembourrage interne d’une section', () => {
    expect(ESPACE_DE_BASE + RESPIRATION_MAXIMALE).toBe(32);
  });

  it('elle ne dépasse jamais son plafond, quelle que soit la hauteur', () => {
    for (let h = 300; h <= 2000; h += 7) {
      const r = respirationDeLaRemise(h, 450);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(RESPIRATION_MAXIMALE);
    }
  });
});

describe('③ ce que ça donne sur de vrais appareils', () => {
  /**
   * Le tableau que la demande réclamait : *« trop serré en haut, un tiers vide en
   * bas »*. Sur un grand écran, les quatre états respirent ; sur un SE, seul le
   * plus léger le fait — et c'est la définition d'une mise en page adaptative.
   */
  it('le grand écran respire dans les quatre états', () => {
    for (const etat of ETATS_A_TENIR) {
      expect(respirationDeLaRemise(GRAND_ECRAN, hauteurDeLEtatCourant(etat))).toBeGreaterThan(0);
    }
  });

  /**
   * **R47.1 — LE PETIT ÉCRAN RESPIRE MOINS, et c'est tout ce qu'il faut dire.**
   * Depuis le départ du ruban, même l'état le plus lourd y gagne 8 pt : la fiche
   * n'épingle donc plus « le plus lourd ne respire pas » (un cas) mais **la
   * décroissance** (la règle). *Une fiche calée sur un cas meurt avec le cas.*
   */
  it('plus l’écran est chargé, moins il respire', () => {
    const valeurs = ETATS_A_TENIR.map((etat) =>
      respirationDeLaRemise(HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN, hauteurDeLEtatCourant(etat)),
    );
    // La liste est ordonnée du plus léger au plus lourd.
    for (let i = 1; i < valeurs.length; i += 1) {
      expect(valeurs[i]).toBeLessThanOrEqual(valeurs[i - 1]);
    }
    expect(valeurs[0]).toBeGreaterThan(valeurs[valeurs.length - 1]);
  });
});

describe('④ l’écran mesure l’état COURANT, et n’a pas réintroduit d’accordéon', () => {
  it('il passe la forme d’AUJOURD’HUI au budget', () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toContain('hauteurDeLEtatCourant({');
    expect(src).toContain('photoPosee: photos.length > 0');
    expect(src).toContain('appelPossible: telephone !== null');
    /**
     * **ET IL NE NOMME PAS LE CHAMP D'HIER.** `resumeDuVoyage` est historique :
     * trois fiches interdisent le mot ici depuis D242, et elles ont **forcé le
     * bon dessin** — l'écran n'a pas à citer un champ que le produit n'a plus.
     */
    expect(src).not.toContain('resumeDuVoyage');
  });

  it('la respiration va sur le CONTENU défilant, pas sur la fenêtre', () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toContain('contentContainerStyle={[styles.page, { gap:');
  });

  /**
   * **R46.1 — UNE SEULE GOUTTIÈRE SUR LE NŒUD, et c'est le défaut qui rendait le
   * lot INVISIBLE.** `styles.page` portait `gap: 4` pendant que le point de
   * montage posait `rowGap: 20` : deux propriétés **distinctes** côté Yoga, et
   * l'ordre du tableau de styles ne décide pas laquelle l'emporte. *Deux
   * déclarations du même espacement sur le même nœud, et c'est l'implémentation
   * qui tranche.*
   */
  it('la feuille de styles ne déclare plus de gouttière pour cette page', () => {
    const src = sansCommentaires(lire(ECRAN));
    const debut = src.indexOf('page: {');
    /**
     * ⚠️ **LA TRANCHE SE BORNE SUR L'ACCOLADE, PAS SUR UN NOMBRE DE CARACTÈRES.**
     * Un `slice(debut, debut + 260)` débordait sur le style suivant (`ruban`, qui
     * a légitimement sa propre gouttière) et rougissait pour rien. *Une tranche
     * dont la fin est un nombre lit la fin d'autre chose* — c'est la leçon de
     * D98 et de D334, payée une fois de plus.
     */
    expect(debut).toBeGreaterThan(0);
    const fin = src.indexOf('\n  },', debut);
    expect(fin).toBeGreaterThan(debut);
    const bloc = src.slice(debut, fin);
    for (const gouttiere of ['gap:', 'rowGap:', 'columnGap:']) {
      expect(bloc).not.toContain(gouttiere);
    }
  });

  /** Et l'écart de base n'a qu'un domicile, lui aussi. */
  it('l’écart de base vient du module, pas d’un littéral au point d’appel', () => {
    expect(sansCommentaires(lire(ECRAN))).toContain('gap: ESPACE_DE_BASE + respiration');
  });

  /**
   * **AUCUN ACCORDÉON.** D219 en a posé un, D223 l'a retiré le lendemain sur
   * objection de recette, D242 a refusé de le remettre : *un acte irréversible ne
   * valide pas ce qu'on ne voit pas.* Ajouter de l'espace n'y touche pas.
   */
  it('rien n’est replié', () => {
    const src = sansCommentaires(lire(ECRAN));
    for (const repli of ['Collapsible', 'collapse', 'Accordion', 'replie']) {
      expect(src).not.toContain(repli);
    }
  });

  it('la hauteur vient de l’appareil, pas d’un palier supposé', () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toContain('useWindowDimensions()');
    // Pas de hauteur en dur : un palier est faux sur la moitié de la flotte (D107).
    expect(src).not.toMatch(/height\s*[><=]=?\s*\d{3}/);
  });
});

describe('⑤ le contre-essai : la fiche sait rougir', () => {
  /**
   * Sans lui, une borne cassée rendrait tout vert. On rejoue donc la règle à la
   * main sur un cas où la réponse est connue d'avance.
   */
  it('reconnaît une respiration non bornée', () => {
    const sansPlafond = (utile: number, modele: number) =>
      Math.floor((utile - modele - RESERVE_DU_MODELE) / INTERSTICES_DE_LA_REMISE);
    expect(sansPlafond(4000, 400)).toBeGreaterThan(RESPIRATION_MAXIMALE);
    expect(respirationDeLaRemise(4000, 400)).toBe(RESPIRATION_MAXIMALE);
  });
});
