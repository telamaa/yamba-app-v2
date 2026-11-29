/**
 * ville-et-pays.ts — comment un corridor s'écrit, et en UN seul endroit (D127)
 * ===========================================================================
 * « Paris, France → Brazzaville, Congo ». Deux décisions tiennent dans cette ligne, et
 * elles étaient recopiées dans cinq composants, absentes d'une douzaine d'autres :
 *
 *  ① **le pays est plus petit que la ville.** D99 bis l'a mesuré sur la carte de recherche :
 *    un pays écrit à la taille de la ville ne diffère d'elle que par la COULEUR, et une
 *    différence de couleur n'est pas une hiérarchie — on lit deux noms de même rang au lieu
 *    d'un lieu et de sa précision. 12 px contre 15, et le gris en plus.
 *
 *  ② **le pays se lit dans la langue du LECTEUR**, jamais dans celle du créateur du trajet :
 *    c'est le travail de `countryName` (voir `country-name.ts`), et la raison pour laquelle
 *    on part du CODE ISO et non du texte stocké.
 *
 * Ce module ne tient que les MESURES, pas le rendu : il n'importe rien, donc le harnais de
 * `user-ui` (environnement `node`, aucun rendu de composant — frontière d'A224) peut les lire.
 * Le rendu est dans `components/shared/VilleEtPays.tsx`, qui est le seul à les consommer.
 *
 * **Pourquoi des constantes et pas un commentaire** : D110 l'a payé sur `max-w-7xl`, recopié
 * 51 fois avec cinq gouttières différentes — « une source de vérité que l'on n'importe pas est
 * un commentaire ». Une fiche interdit donc le littéral ailleurs qu'ici.
 */

/** Ce qui sépare la ville de son pays. Une virgule, suivie d'une espace. */
export const SEPARATEUR_VILLE_PAYS = ", ";

/**
 * L'habillage du pays : plus petit, plus clair, poids normal (la ville porte le poids).
 * Les deux tons couvrent le clair et le sombre — un pays illisible en thème sombre est un
 * pays absent.
 */
export const CLASSE_DU_PAYS = "text-[12px] font-normal text-slate-400 dark:text-slate-500";

/**
 * La ligne complète, pour les usages HORS rendu React : un `aria-label`, un titre d'onglet,
 * un libellé de test. Rend la ville seule si le pays manque — jamais « Paris, » (la virgule
 * orpheline est le défaut D100 3B, mesuré sur « Thomas N. · » qui finissait dans le vide).
 */
export function libelleVilleEtPays(ville: string, pays?: string | null): string {
  const v = ville.trim();
  const p = pays?.trim();
  return p ? `${v}${SEPARATEUR_VILLE_PAYS}${p}` : v;
}
