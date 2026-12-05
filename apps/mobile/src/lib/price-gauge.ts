/**
 * price-gauge.ts — OÙ SE SITUE LE PRIX DU VOYAGEUR (D227).
 * ==========================================================
 * Ce fichier est **dupliqué à l'octet près** dans `apps/user-ui/src/lib/` et
 * une fiche compare les deux copies. C'est le quatrième du dépôt à suivre ce
 * régime, après `pricing-example.ts`, `search-facets.ts` et `parcel-weight.ts`,
 * et pour la même raison : *deux fronts ne peuvent pas s'accorder sur des
 * nombres qu'aucun des deux ne nomme* (D101). Il n'importe RIEN — ni le moteur
 * de corridors, ni les bornes de saisie, ni une couleur — parce qu'un import
 * est un chemin, et que deux fronts n'ont pas les mêmes chemins.
 *
 * CE QUE D227 A MESURÉ, ET QUI JUSTIFIE TOUT LE RESTE.
 * ----------------------------------------------------
 * Sur la capture du 05/12 : « Marché : 3,16 €/kg » et « Au-dessus du marché ».
 * Or le prix le plus BAS que le Voyageur pouvait poser valait **5 €/kg**,
 * c'est-à-dire au-dessus du HAUT de la fourchette (3,67). Sur tout corridor
 * domestique européen, le verdict ne pouvait donc valoir qu'« au-dessus » :
 * *un signal toujours présent n'est pas un signal* — quatrième fois ici.
 *
 * D'où `fourchetteAtteignable`, qui n'est pas un détail d'affichage mais **la
 * garde de cohérence du lot** : une fiche la balaie sur toute la table des
 * corridors. Une borne de saisie qui exclut la fourchette conseillée rend la
 * jauge muette, et personne ne s'en aperçoit à la relecture.
 *
 * TROIS CHOSES QUE CE MODULE NE FAIT PAS.
 * ① Il ne met RIEN en forme : *un nombre s'écrit dans la langue de celui qui
 *    le lit* (D108), et cette règle n'a qu'un domicile par front. Il rend des
 *    nombres et des clés, jamais des phrases.
 * ② Il ne BLOQUE rien : la jauge conseille. Aucune fonction d'ici ne rend un
 *    refus, et le prix hors fourchette est un prix valable.
 * ③ Il ne connaît pas la couleur. La zone est rendue par son NOM — une jauge
 *    qui n'informe que par sa teinte n'informe pas la moitié de ses lecteurs.
 */

/** La fourchette du marché pour un corridor, en €/kg. */
export type Fourchette = {
  bas: number;
  mediane: number;
  haut: number;
  /**
   * Faux quand aucun code pays n'était connu : le chiffre vient de la base de
   * repli, pas d'un corridor. L'écran le DIT (« Estimation ») au lieu de se
   * taire — voir `estimation` plus bas, et D227 (1D).
   */
  precis: boolean;
};

/** Ce que le pas-à-pas de l'écran autorise : min, max, et la taille d'un cran. */
export type BornesDeSaisie = { min: number; max: number; pas: number };

/** Les trois zones. Le mot, pas la couleur. */
export type ZoneDePrix = 'bas' | 'juste' | 'haut';

/** Tout ce dont la jauge a besoin, en UN appel — l'écran ne recalcule rien. */
export type Positionnement = {
  zone: ZoneDePrix;
  /** Le repère, entre 0 et 1. Toujours DANS l'intervalle, jamais hors piste. */
  position: number;
  /** Le début et la fin de la zone « dans le marché », entre 0 et 1. */
  debutZoneJuste: number;
  finZoneJuste: number;
  /** Le prix à appliquer d'un geste — déjà ramené à un cran saisissable. */
  conseille: number;
  /** Vrai quand le prix courant EST le conseillé : le bouton n'a plus d'objet. */
  dejaConseille: boolean;
  /** Vrai quand le chiffre vient de la base de repli — l'écran écrit « Estimation ». */
  estimation: boolean;
};

/* ── Arithmétique de cran ──────────────────────────────────────────────── */

/**
 * Ramène une valeur sur un cran saisissable, dans les bornes.
 *
 * Le produit flottant rouvre des `3.5000000000000004` : on referme à deux
 * décimales, ce qui suffit à un pas de 0,50 € comme à un pas de 0,10 €.
 */
export function rameneAuCran(valeur: number, bornes: BornesDeSaisie): number {
  if (!(bornes.pas > 0)) return Math.min(Math.max(valeur, bornes.min), bornes.max);
  const borne = Math.min(Math.max(valeur, bornes.min), bornes.max);
  const crans = Math.round((borne - bornes.min) / bornes.pas) * bornes.pas + bornes.min;
  return Math.round(Math.min(Math.max(crans, bornes.min), bornes.max) * 100) / 100;
}

/** Arrondi commercial au demi-euro : les Voyageurs affichent 11,50 — pas 11,47. */
export function arrondiCommercial(valeur: number): number {
  return Math.round(valeur * 2) / 2;
}

/* ── Les zones ─────────────────────────────────────────────────────────── */

/**
 * Où tombe le tarif choisi. Les bornes sont INCLUSES dans « juste » : un prix
 * exactement égal au haut de la fourchette est encore dans le marché, et un
 * verdict qui bascule sur une égalité se lit comme un bug depuis l'écran.
 */
export function zoneDuPrix(prix: number, fourchette: Fourchette): ZoneDePrix {
  if (prix < fourchette.bas) return 'bas';
  if (prix > fourchette.haut) return 'haut';
  return 'juste';
}

/**
 * Les bornes VISIBLES de la piste.
 *
 * Pas la fourchette elle-même : si la piste commençait à « bas » et finissait
 * à « haut », un tarif hors fourchette serait collé à un bord sans qu'on voie
 * DE COMBIEN il dépasse. On laisse une demi-fourchette de marge de chaque
 * côté — assez pour distinguer « un peu au-dessus » de « très au-dessus ».
 *
 * Et surtout PAS les bornes de saisie : de 3 à 20 €/kg, une fourchette large
 * de 0,80 € occuperait 4 % de la piste, c'est-à-dire rien de lisible.
 */
export function bornesDeLaJauge(fourchette: Fourchette): { min: number; max: number } {
  const marge = Math.max((fourchette.haut - fourchette.bas) / 2, 0.5);
  return { min: Math.max(fourchette.bas - marge, 0), max: fourchette.haut + marge };
}

/**
 * Où poser le repère, entre 0 et 1.
 *
 * Toujours DANS [0, 1] : un tarif très au-delà des bornes se pose SUR le bord,
 * il ne sort pas de la piste — et il ne rend pas `NaN` quand la fourchette est
 * plate (le cas d'une base de repli sans distance).
 */
export function positionSurLaJauge(prix: number, fourchette: Fourchette): number {
  const { min, max } = bornesDeLaJauge(fourchette);
  if (!(max > min)) return 0.5;
  return Math.min(Math.max((prix - min) / (max - min), 0), 1);
}

/* ── Le conseil ────────────────────────────────────────────────────────── */

/**
 * Le prix conseillé : la médiane du corridor, arrondie au demi-euro puis
 * RAMENÉE DANS LES BORNES DE SAISIE.
 *
 * Ce dernier mot est le sujet. Un bouton « appliquer le prix conseillé » qui
 * pose une valeur que le pas-à-pas refuse ensuite de reproduire est pire
 * qu'absent : il met l'écran dans un état que l'utilisateur ne peut plus
 * atteindre lui-même, et qu'un cran de plus ou de moins détruit sans retour.
 */
export function prixConseille(fourchette: Fourchette, bornes: BornesDeSaisie): number {
  return rameneAuCran(arrondiCommercial(fourchette.mediane), bornes);
}

/**
 * Les trois repères à proposer sous le pas-à-pas : le bas de la fourchette, le
 * conseillé, le haut. Ramenés aux crans, DÉDOUBLONNÉS, triés.
 *
 * Pourquoi ils remplacent les quatre valeurs fixes (8, 10, 12, 15 €/kg) :
 * mesurées contre la médiane d'un corridor domestique (3,2 €/kg), elles
 * valaient entre 2,5 et 4,7 fois le marché. *Une valeur d'usage qui ne tient
 * compte d'aucun corridor est un raccourci vers le hors-marché.* Elles restent
 * la liste de repli quand le corridor est inconnu — c'est l'appelant qui
 * tranche, parce que c'est lui qui connaît sa liste de repli.
 *
 * Le dédoublonnage n'est pas cosmétique : sur une fourchette étroite ramenée
 * à un pas de 0,50 €, bas, médiane et haut peuvent tomber sur le MÊME cran, et
 * trois pastilles identiques se lisent comme trois choix différents.
 */
export function valeursConseillees(
  fourchette: Fourchette,
  bornes: BornesDeSaisie
): readonly number[] {
  const crans = [fourchette.bas, fourchette.mediane, fourchette.haut].map((valeur) =>
    rameneAuCran(arrondiCommercial(valeur), bornes)
  );
  return [...new Set(crans)].sort((a, b) => a - b);
}

/**
 * LA GARDE DE COHÉRENCE DU LOT — pas un détail d'affichage.
 *
 * Vrai quand AU MOINS UN prix saisissable tombe dans la fourchette conseillée.
 * Faux, la jauge ne peut plus rendre qu'un seul verdict : c'est exactement
 * l'état mesuré avant D227 (plancher 5 €/kg contre un haut de fourchette à
 * 3,67). Une fiche la balaie sur toute la table des corridors, parce que
 * personne ne voit cette contradiction en relisant l'un des deux nombres.
 */
export function fourchetteAtteignable(
  fourchette: Fourchette,
  bornes: BornesDeSaisie
): boolean {
  // Le plus petit cran ≥ bas : s'il dépasse le haut, aucun cran ne tombe dedans.
  if (!(bornes.pas > 0)) return bornes.min <= fourchette.haut && bornes.max >= fourchette.bas;
  if (fourchette.bas > bornes.max || fourchette.haut < bornes.min) return false;
  const depart = Math.max(fourchette.bas, bornes.min);
  const crans = Math.ceil((depart - bornes.min) / bornes.pas - 1e-9) * bornes.pas + bornes.min;
  const premier = Math.round(crans * 100) / 100;
  return premier <= fourchette.haut + 1e-9 && premier <= bornes.max + 1e-9;
}

/* ── L'appel unique de l'écran ─────────────────────────────────────────── */

export function positionnementDuPrix(
  prix: number,
  fourchette: Fourchette,
  bornes: BornesDeSaisie
): Positionnement {
  const conseille = prixConseille(fourchette, bornes);
  return {
    zone: zoneDuPrix(prix, fourchette),
    position: positionSurLaJauge(prix, fourchette),
    debutZoneJuste: positionSurLaJauge(fourchette.bas, fourchette),
    finZoneJuste: positionSurLaJauge(fourchette.haut, fourchette),
    conseille,
    // Comparaison au centime : deux flottants issus de deux chemins de calcul
    // ne sont jamais égaux au bit près, et un bouton qui reste proposé alors
    // qu'il ne ferait rien est un bouton qui ment.
    dejaConseille: Math.abs(prix - conseille) < 0.005,
    estimation: !fourchette.precis,
  };
}
