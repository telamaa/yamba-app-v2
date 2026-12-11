/**
 * pastilles-en-lignes.ts — « les trois premières lignes », mesurées (R29, D286)
 * ================================================================================
 * **Zéro import** : frontière A223.
 *
 * Demande de recette du 11/12 : *« bloc Ce que tu peux envoyer, laisser afficher
 * les 3 premières lignes et mettre les autres dans l'accordéon »*.
 *
 * ── POURQUOI ON MESURE AU LIEU DE COMPTER ───────────────────────────────────
 * Les familles ne sont pas des lignes : ce sont des **pastilles en flux**
 * (`flexWrap`), de largeurs différentes (« Documents & papiers » contre
 * « Accessoires & divers »), et le nombre qui tient sur une ligne dépend de la
 * largeur de l'écran, de la taille de police choisie par le membre (Dynamic
 * Type) et de la langue.
 *
 * *« Trois lignes » n'est donc pas « six pastilles »* : ce serait juste sur un
 * iPhone 15 en français, faux sur un SE, faux en anglais, et faux pour qui
 * grossit ses textes. On laisse donc la mise en page répondre — chaque pastille
 * dit où elle s'est posée — et **on regroupe par ordonnée**.
 *
 * C'est la démarche de D103 (les encarts mesurés plutôt que devinés) et de D110
 * (les gouttières comptées plutôt que relues) : *un nombre qui dépend de l'écran
 * se demande à l'écran.*
 */

/** Ce qu'une pastille rapporte d'elle-même : sa clé et son ordonnée. */
export type MesureDePastille = { cle: string; y: number };

/**
 * Deux pastilles sont sur la **même ligne** si leurs ordonnées diffèrent de
 * moins que cela.
 *
 * **Ce n'est pas une marge de confort, c'est une nécessité** : `onLayout` rend
 * des flottants, et deux pastilles d'une même ligne peuvent différer de
 * quelques centièmes de point — voire de plus si l'une porte un libellé plus
 * haut (une majuscule accentuée, un chiffre de surcharge). 4 points séparent
 * sûrement deux lignes (la plus petite pastille fait 22 pt de haut) sans jamais
 * scinder une ligne réelle.
 */
export const TOLERANCE_DE_LIGNE = 4;

/** Combien de lignes restent visibles avant l'accordéon. */
export const LIGNES_VISIBLES = 3;

/**
 * **Répartir des pastilles entre « visibles » et « repliées », par LIGNES.**
 *
 * L'ordre rendu est conservé : on ne retrie pas les familles, on les regroupe.
 * *Re-trier une liste que le serveur a ordonnée donnerait deux vérités sur une
 * seule question* (D150 1A).
 *
 * ── TANT QU'ON N'A PAS MESURÉ, RIEN N'EST REPLIÉ ────────────────────────────
 * Une liste vide de mesures ne replie rien, et c'est l'état du premier rendu :
 * *montrer moins avant de savoir ferait sauter le bloc à la mesure.* Le pli
 * arrive donc après la première passe de mise en page — une image, jamais un
 * écran blanc.
 *
 * **Et ce cas N'A PAS DE GARDE DÉDIÉE, parce qu'un contre-essai a montré qu'elle
 * était morte.** Le premier jet commençait par `if (mesures.length === 0)
 * return …` ; le retirer n'a rien changé, et aucune fiche n'a rougi. En lisant :
 * sans mesure il n'y a aucune ligne, la boucle ne tourne pas, et le résultat est
 * déjà `{ visibles: [], repliees: [] }`. *Un garde qui répète ce que
 * l'algorithme fait déjà n'est pas une précaution, c'est une ligne de plus à
 * lire* — et la fiche qui éprouve ce cas vaut mieux qu'elle, puisqu'elle prouve
 * que le comportement SORT de l'algorithme.
 */
export function repartirParLignes(
  mesures: readonly MesureDePastille[],
  lignesVisibles: number = LIGNES_VISIBLES
): { visibles: string[]; repliees: string[] } {
  // Les ordonnées DISTINCTES, dans l'ordre du haut vers le bas.
  const lignes: number[] = [];
  for (const { y } of [...mesures].sort((a, b) => a.y - b.y)) {
    const derniere = lignes[lignes.length - 1];
    if (derniere === undefined || Math.abs(y - derniere) >= TOLERANCE_DE_LIGNE) lignes.push(y);
  }

  const plancher = lignes[Math.min(lignesVisibles, lignes.length) - 1];
  const visibles: string[] = [];
  const repliees: string[] = [];
  // On parcourt dans l'ordre REÇU, pas dans l'ordre trié : l'affichage garde
  // la suite des familles telle que l'écran l'a construite.
  for (const { cle, y } of mesures) {
    (y <= plancher + TOLERANCE_DE_LIGNE ? visibles : repliees).push(cle);
  }
  return { visibles, repliees };
}

/**
 * **Y a-t-il quelque chose à replier ?**
 *
 * *Un accordéon vide est un bouton qui ne mène à rien* — et un accordéon qui
 * cacherait UNE pastille coûterait plus de place qu'il n'en économise. On ne
 * replie donc qu'à partir de deux, et l'écran affiche tout sinon.
 */
export const REPLI_MINIMAL = 2;

export function vautLaPeineDeReplier(repliees: readonly string[]): boolean {
  return repliees.length >= REPLI_MINIMAL;
}
