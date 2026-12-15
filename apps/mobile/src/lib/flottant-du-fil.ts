/**
 * flottant-du-fil.ts — où se pose un bouton flottant, et ce qu'il réserve.
 * ========================================================================
 * **R43.3 / D330.** La demande : *« le bouton “Écrire à XXX” est trop bas et peu
 * visible au premier coup. Remplace-le par un bouton flottant en bas à droite,
 * icône chat, qui reste visible peu importe où je suis dans la page. »*
 *
 * Ce module ne dessine rien : il porte les **trois nombres** de l'ancrage, et il
 * est pur pour que le harnais (`testEnvironment: node`, A223) puisse les éprouver
 * sans monter un écran — *une règle qu'on veut tester sort de l'écran.*
 *
 * **POURQUOI PAS `reserveBasse()` DE `barre-native.ts`.** Cette mesure-là inclut
 * la hauteur de la barre d'onglets (49 pt iOS / 80 dp Android) parce qu'elle sert
 * les écrans qui en ont une. `deal/[id]` est un écran **POUSSÉ** : il n'a pas de
 * barre, et y appliquer la réserve ferait flotter le bouton 80 à 96 pt trop haut.
 * *Une justification de mise en page ne vaut que pour le contexte qui l'a motivée*
 * (D104, la porte d'identité dimensionnée pour une barre absente).
 */

/**
 * **56 pt**, la taille d'un bouton d'action flottant sur les deux systèmes — et
 * au-dessus du plancher tactile du dépôt (`CIBLE_TACTILE_MINIMALE` = 48, le plus
 * exigeant des deux systèmes gagnant).
 */
export const TAILLE_DU_FLOTTANT = 56;

/** La marge au bord, la MÊME que celle du bouton de publication (une seule maison). */
export const MARGE_DU_FLOTTANT = 16;

/**
 * Une encoche **mesurée** peut arriver absente, nulle, négative ou `NaN` — c'est
 * la leçon de D107, payée en haut de l'écran. On la ramène à zéro plutôt que de
 * propager un nombre qui ne veut rien dire.
 *
 * ⚠️ **Et on ne met PAS de plancher** (`Math.max(inset, 34)`) : en haut, une
 * encoche absente fait chevaucher l'horloge, donc la redondance se justifie ; en
 * bas, zéro est la BONNE réponse sur un appareil sans barre d'accueil. *Un
 * plancher fixe est faux sur la moitié de la flotte* (D107 2B).
 */
export function encocheLisible(inset: unknown): number {
  return typeof inset === 'number' && Number.isFinite(inset) && inset > 0 ? inset : 0;
}

/** À quelle hauteur le bouton flotte au-dessus du bas de l'écran. */
export function ancrageBas(inset: unknown): number {
  return encocheLisible(inset) + MARGE_DU_FLOTTANT;
}

/**
 * Ce que le contenu défilant doit réserver en bas.
 *
 * **Sans elle, le flottant masque la dernière carte** — *un bouton flottant qui
 * cache du contenu déplace le défaut, il ne le corrige pas*, et le défaut de
 * départ était précisément un bouton qu'on ne voyait pas. Deux marges : une sous
 * le bouton, une au-dessus du contenu.
 */
export function reserveDuContenu(inset: unknown): number {
  return ancrageBas(inset) + TAILLE_DU_FLOTTANT + MARGE_DU_FLOTTANT;
}
