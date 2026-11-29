/**
 * ville-et-pays.ts — « Paris, France » sur le téléphone (D131)
 * =============================================================
 * Le jumeau natif de `apps/user-ui/src/lib/ville-et-pays.ts`. Mêmes deux
 * décisions, mêmes raisons :
 *
 *  ① **le pays est plus petit et plus clair que la ville** — un pays écrit au
 *    rang de la ville ne s'en distingue que par la couleur, ce qui n'est pas
 *    une hiérarchie (D99 bis, mesuré sur la carte de recherche) ;
 *  ② **le pays se lit dans la langue du LECTEUR**, donc on part du CODE ISO et
 *    jamais du texte stocké, figé dans la langue du créateur du trajet.
 *
 * PÉRIMÈTRE, ET C'EST UN ARBITRAGE : ce module sert les listes SECONDAIRES du
 * téléphone (souhaits, Voyageurs suivis), pas la carte de résultat — celle-ci
 * nomme le pays par un DRAPEAU depuis A215 (« validé sur maquette le 28/09 »,
 * confirmé le 17/10), avec les pays dits en toutes lettres dans son nom
 * accessible. On ne renverse pas une décision de maquette en passant.
 *
 * ZÉRO IMPORT, comme son jumeau : le harnais du mobile (`testEnvironment:
 * node`, aucun rendu — frontière A223) doit pouvoir le lire.
 */

/** Ce qui sépare la ville de son pays. Une virgule, suivie d'une espace. */
export const SEPARATEUR_VILLE_PAYS = ', ';

/** Le pays, deux points de moins que la ville qui le précède. */
export const TAILLE_DU_PAYS = 12;

/**
 * La ligne complète, pour les usages qui n'ont qu'UN rang typographique : un
 * gabarit i18n, un nom accessible, un libellé de test.
 *
 * Rend la ville seule si le pays manque — jamais « Paris, ». **Un séparateur
 * ne s'affiche pas sans la valeur qu'il introduit** : défaut payé trois fois
 * dans ce dépôt (D100 3B, D127, D130).
 */
export function libelleVilleEtPays(ville: string | null | undefined, pays?: string | null): string {
  const v = (ville ?? '').trim();
  const p = (pays ?? '').trim();
  if (v.length === 0) return p;
  return p.length > 0 ? `${v}${SEPARATEUR_VILLE_PAYS}${p}` : v;
}

/** Le corridor complet, des deux côtés de la flèche. */
export function libelleDuCorridor(
  depart: { ville: string | null | undefined; pays?: string | null },
  arrivee: { ville: string | null | undefined; pays?: string | null }
): string {
  return `${libelleVilleEtPays(depart.ville, depart.pays)} → ${libelleVilleEtPays(arrivee.ville, arrivee.pays)}`;
}
