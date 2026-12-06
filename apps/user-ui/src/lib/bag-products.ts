/**
 * bag-products.ts — LE MOT JUSTE POUR UNE FRANCHISE DE BAGAGE (D228).
 * =====================================================================
 * Ce fichier est **dupliqué à l'octet près** dans `apps/user-ui/src/lib/` et
 * une fiche compare les deux copies. Cinquième du dépôt sous ce régime, après
 * `pricing-example.ts`, `search-facets.ts`, `parcel-weight.ts` et
 * `price-gauge.ts`, et pour la même raison : *deux fronts ne peuvent pas
 * s'accorder sur des mots qu'aucun des deux ne nomme.* Il n'importe RIEN — un
 * import est un chemin, et deux fronts n'ont pas les mêmes.
 *
 * CE QUI A ÉTÉ MESURÉ.
 * -------------------
 * « Soute » et « cabine » sont le vocabulaire de l'AVION. Ils étaient écrits
 * dans **dix fichiers de dictionnaire** des deux fronts, pour un produit que
 * le Voyageur vend aussi en TRAIN et en VOITURE : un trajet Toulouse → Lyon en
 * voiture proposait « Soute 23 kg ».
 *
 * CE QUE CE MODULE NE FAIT PAS, ET C'EST LE CŒUR DE LA DÉCISION.
 * --------------------------------------------------------------
 * **Il ne crée AUCUN produit.** `CHECKED_BAG_23KG` et `CABIN_BAG_12KG` sont des
 * franchises VENDUES (PRC-04) : elles sont figées dans le contrat public, dans
 * le moteur de prix (`BAG_KG`), dans le snapshot immuable d'un Booking (PRC-08)
 * et dans la recherche. Ce qui se vend est **une franchise de 23 kg ou de
 * 12 kg** — une grande valise, ou un bagage à main —, et cela existe sur les
 * trois modes. Seul le MOT change.
 *
 * *Avant de créer une donnée, on vérifie si ce qui manque n'est pas un mot.*
 *
 * IL REND UNE CLÉ, JAMAIS UNE PHRASE. *Un libellé s'écrit dans la langue de
 * celui qui le lit* (D108), et cette règle n'a qu'un domicile par front.
 */

/** Les deux produits forfaitaires de PRC-04. L'énumération ne bouge pas. */
export type BagProduct = 'CHECKED_BAG_23KG' | 'CABIN_BAG_12KG';

/** Les trois modes de transport du contrat. */
export type TransportModeKey = 'PLANE' | 'TRAIN' | 'CAR';

/** La franchise vendue, en kilos — la même sur les trois modes. */
export const BAG_FRANCHISE_KG: Record<BagProduct, number> = {
  CHECKED_BAG_23KG: 23,
  CABIN_BAG_12KG: 12,
};

/**
 * Le suffixe de clé i18n pour un produit sur un mode donné.
 *
 * `null` veut dire « on ne sait pas de quel trajet il s'agit » — une liste de
 * réservations, un courriel générique. On rend alors le libellé **NEUTRE**,
 * qui n'est jamais faux, plutôt que le vocabulaire de l'avion, qui l'est deux
 * fois sur trois. *Dans le doute, le mot qui reste juste quelle que soit la
 * réponse.*
 */
export function bagLabelKey(
  product: BagProduct,
  mode: TransportModeKey | null | undefined
): string {
  const famille = product === 'CHECKED_BAG_23KG' ? 'checked' : 'cabin';
  if (mode !== 'PLANE' && mode !== 'TRAIN' && mode !== 'CAR') return `${famille}.neutral`;
  return `${famille}.${mode}`;
}

/**
 * Les suffixes QUE LE DICTIONNAIRE DOIT CONTENIR — huit, pas plus, pas moins.
 *
 * Exporté pour qu'une fiche les confronte aux deux dictionnaires : une clé
 * CALCULÉE (`bags.${bagLabelKey(...)}`) est l'angle mort parfait — ni `tsc`
 * (un gabarit se type toujours), ni le contrôle i18n de la CI (il compare FR et
 * EN entre EUX, donc une clé absente des DEUX passe), ni un rendu ne la voient.
 * C'est le défaut de D83, et il avait coûté 58 fiches pour être fermé une fois.
 */
export const BAG_LABEL_KEYS: readonly string[] = [
  'checked.neutral',
  'checked.PLANE',
  'checked.TRAIN',
  'checked.CAR',
  'cabin.neutral',
  'cabin.PLANE',
  'cabin.TRAIN',
  'cabin.CAR',
];

/**
 * RG-B-29 — un forfait n'est ACTIF que si son prix est posé ET que la capacité
 * du trajet peut contenir la franchise. Sinon il est SUSPENDU : ni envoyé, ni
 * effacé, et l'écran le dit avec les deux nombres plutôt que de griser un champ
 * sans raison.
 *
 * La règle vivait en double (`forfaitActif` côté téléphone, `isBagActive` côté
 * site) ; elle vit ici, et les deux l'appellent.
 */
export function bagActive(
  price: number | null,
  franchiseKg: number,
  capacityKg: number | null
): boolean {
  return (
    typeof price === 'number' &&
    price > 0 &&
    typeof capacityKg === 'number' &&
    capacityKg >= franchiseKg
  );
}

/**
 * Un forfait lu EN €/kg — pour que le Voyageur voie s'il brade sa franchise.
 * `null` quand le forfait n'est pas posé : on n'affiche pas « 0 €/kg ».
 */
export function bagPerKg(price: number | null, franchiseKg: number): number | null {
  if (typeof price !== 'number' || price <= 0 || !(franchiseKg > 0)) return null;
  return Math.round((price / franchiseKg) * 100) / 100;
}
