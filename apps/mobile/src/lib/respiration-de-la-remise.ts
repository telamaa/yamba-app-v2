/**
 * respiration-de-la-remise.ts — rendre la place qu'on a (R43.4 ③ / D334).
 * =======================================================================
 * **La plainte avait deux moitiés, et une seule restait.** *« Les éléments sont
 * trop coincés dans cette page »* et *« il reste un tiers d'écran vide »* : la
 * première moitié passait pour un débordement, et mon propre chiffre le disait
 * — il était **faux** (D334 1A : le modèle avait été nourri avec la forme
 * d'AVANT D258). Les quatre états tiennent, le pire avec 31 pt de marge.
 *
 * Reste donc le vrai défaut, et il est mesurable : l'écart entre les sections
 * vaut **4 pt** (`gap: Spacing.one`) pendant que, sur un iPhone récent, **150 à
 * 300 pt** restent vides sous le contenu. *Le même écran est trop serré en haut
 * et trop vide en bas parce qu'il est dimensionné pour UN SEUL budget — celui du
 * pire appareil* (D107, transposé de la hauteur d'en-tête à la mise en page).
 *
 * ── CE QUE CE MODULE REFUSE DE FAIRE ────────────────────────────────────────
 * · **Il ne replie rien.** D219 a posé un accordéon, D223 l'a retiré le
 *   lendemain sur objection de recette, D242 a refusé de le remettre : *un acte
 *   irréversible ne valide pas ce qu'on ne voit pas.* Ajouter de l'espace ne
 *   touche pas à cette règle — c'est précisément pourquoi c'est la bonne voie.
 * · **Il n'étire pas la page jusqu'à la remplir.** `space-between` consommerait
 *   tout le vide en une ligne de CSS, et des blocs qui flottent loin les uns des
 *   autres ne forment plus un formulaire. L'espace rendu est donc **borné**, et
 *   le vide qui reste est la **fin** de la page, pas un défaut.
 * · **Il ne consomme jamais la dernière marge.** L'en-tête de
 *   `hauteur-de-la-remise.ts` le dit de lui-même : le budget ignore les écarts
 *   du conteneur, les retours à la ligne et le clavier, donc *« ça déborde » est
 *   sûr et « ça tient » est probable*. **Distribuer toute la marge d'une borne
 *   inférieure, c'est transformer un modèle prudent en promesse imprudente.**
 *
 * Zéro import : une hauteur s'additionne sans rien rendre (frontière A223).
 */

/**
 * Ce que la respiration **ne touche pas**, parce que le budget sous-estime.
 * Deux lignes de texte qui passent à la ligne, et la réserve est consommée.
 */
export const RESERVE_DU_MODELE = 48;

/**
 * **L'ÉCART DE BASE, celui qui vaut quand il n'y a aucune marge.**
 *
 * R46.1 — il vivait dans `styles.page` (`gap: Spacing.one`) pendant que l'écran
 * posait un `rowGap` : **deux gouttières sur le même nœud**, et rien ne disait
 * laquelle l'emporte. Il n'a plus qu'un domicile, et c'est celui-ci.
 */
export const ESPACE_DE_BASE = 4;

/**
 * Le plus grand écart supplémentaire par interstice.
 *
 * **R46.1 — 16 ÉTAIT TROP PRUDENT POUR QU'ON LE VOIE.** *« La page n'a toujours
 * pas changé »*, retour du 15/12 après la livraison. Mesuré sur un iPhone récent
 * (852 pt, encoches déduites : **759**), la marge disponible vaut **115 pt** dans
 * l'état le plus chargé et **263** dans le plus léger : le plafond n'en consommait
 * que **64 au maximum**, soit 4 → 20 entre des sections qui portent déjà 32 pt de
 * rembourrage interne. *Un plafond choisi contre la dislocation peut être trop
 * prudent pour qu'on voie la différence.*
 *
 * **28** porte l'écart à **32**, c'est-à-dire la hauteur du rembourrage interne
 * d'une section : au-delà, l'espace ENTRE deux blocs dépasserait l'espace DANS un
 * bloc, et la page cesserait de se lire comme une suite. *La borne vient d'un
 * nombre du dépôt, pas d'un goût.*
 */
export const RESPIRATION_MAXIMALE = 28;

/**
 * Les interstices de l'écran de remise : parcours → photos → code, plus le bas
 * du contenu. **Quatre**, comptés sur l'écran et non supposés — une fiche
 * confronte ce nombre aux enfants réels du conteneur.
 */
export const INTERSTICES_DE_LA_REMISE = 4;

const nombreLisible = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;

/**
 * L'écart **supplémentaire** à ajouter entre les blocs, en points.
 *
 * `0` dans tous les cas douteux — une hauteur de fenêtre absente, nulle ou `NaN`
 * ne doit pas produire un espacement inventé. *Un repli qui remplace une absence
 * par une valeur est un mensonge poli* (R43.2 ①, payé sur l'écran de l'argent).
 *
 * @param hauteurUtile  la hauteur réellement disponible, encoches déduites
 * @param hauteurDuModele  ce que `hauteurDeLEcran(forme)` annonce pour l'état courant
 */
export function respirationDeLaRemise(
  hauteurUtile: unknown,
  hauteurDuModele: unknown,
  interstices: number = INTERSTICES_DE_LA_REMISE
): number {
  const utile = nombreLisible(hauteurUtile);
  const modele = nombreLisible(hauteurDuModele);
  const parts = nombreLisible(interstices);
  if (utile === null || modele === null || parts === null) return 0;

  const marge = utile - modele - RESERVE_DU_MODELE;
  if (marge <= 0) return 0;

  return Math.min(RESPIRATION_MAXIMALE, Math.floor(marge / parts));
}
