/**
 * exchange-radius.ts — LA SOUPLESSE D'UN LIEU D'ÉCHANGE (D230, lot 3a).
 * =======================================================================
 * Ce fichier est **dupliqué à l'octet près** dans `apps/user-ui/src/lib/` et
 * une fiche compare les deux copies. Sixième du dépôt sous ce régime, après
 * `pricing-example.ts`, `search-facets.ts`, `parcel-weight.ts`,
 * `price-gauge.ts` et `bag-products.ts`. Il n'importe RIEN.
 *
 * CE QUI A ÉTÉ MESURÉ, ET C'EST LA RAISON DU LOT.
 * -----------------------------------------------
 * Les deux fronts ne proposaient PAS les mêmes rayons :
 *
 *   site      : 5 · 10 · **15** · 20 · toute la ville
 *   téléphone : 5 · 10 ·      · 20 · toute la ville
 *
 * **Le 15 km n'existait que d'un côté**, et le commentaire de
 * `prisma/schema.prisma` (« 5, 10, 15, 20 ») décrivait le site. C'est la
 * famille D100/D101/D102, pour la troisième fois : *un contrat se vérifie dans
 * les DEUX sens — ce que chaque client sait émettre, et ce qu'il sait lire.*
 *
 * **La cause structurelle était dans les libellés** : le téléphone portait une
 * clé PARAMÉTRÉE (`"{km, number} km"`), le site quatre clés figées
 * (`flexRadius5`, `…10`, `…15`, `…20`). Ajouter un rayon côté téléphone ne
 * coûtait rien ; côté site, il fallait une clé — donc les deux listes ont
 * divergé sans que personne n'ait rien décidé.
 *
 * LES VALEURS, ET LEUR JUSTIFICATION.
 * ------------------------------------
 * Elles changent, et chacune porte sa raison — *un choix qui ne change pas une
 * décision est un choix de trop* :
 *
 *   un POINT (aéroport, gare) : exact · 2 km · 5 km
 *     2 km  = l'emprise d'une gare et de ses sorties ;
 *     5 km  = un aéroport entier, terminaux et parkings compris
 *             (Roissy fait environ 4 km de bout en bout).
 *     Au-delà, ce n'est plus la gare — et le libellé mentirait.
 *
 *   une ZONE de ville : 3 km · 10 km · toute la ville
 *     3 km  = un quartier, ~35 minutes à pied ;
 *     10 km = une ville dense de part en part ;
 *     « toute la ville » pour celles où tout rayon est du bruit.
 *
 * Entre 10 et 20 km, l'Expéditeur ne décide pas autrement : les deux valeurs
 * disaient la même chose.
 *
 * ET CE QUI EST STOCKÉ NE SE PERD PAS.
 * -------------------------------------
 * Des trajets publiés portent 15 ou 20 km. `souplessesPour` reçoit donc la
 * valeur COURANTE et l'ajoute à la liste si elle n'y est plus : *un contrôle
 * qui affiche une valeur qu'il n'applique pas est pire qu'un contrôle vide*
 * (D99 3C). Le Voyageur garde son réglage tant qu'il n'en choisit pas un autre,
 * et il reste lisible à l'écran.
 */

/** Les trois natures de lieu du contrat. */
export type LocationKind = 'AIRPORT' | 'TRAIN_STATION' | 'CITY_AREA';

/** Les trois souplesses du contrat. */
export type LocationFlexibility = 'EXACT' | 'RADIUS' | 'CITY_WIDE';

/** Une option proposée : sa nature, et son rayon quand elle en a un. */
export type Souplesse = { flexibility: LocationFlexibility; radiusKm: number | null };

/** Les rayons d'un POINT — un aéroport, une gare. */
export const RAYONS_DUN_POINT: readonly number[] = [2, 5];

/** Les rayons d'une ZONE de ville. */
export const RAYONS_DUNE_ZONE: readonly number[] = [3, 10];

/** Vrai pour une nature de lieu qui a un point précis sur la carte. */
export function estUnPoint(kind: LocationKind): boolean {
  return kind === 'AIRPORT' || kind === 'TRAIN_STATION';
}

/**
 * Le catalogue d'une nature de lieu — sans tenir compte de ce qui est stocké.
 *
 * Une zone de ville n'a pas de point : lui proposer « exact » serait proposer
 * un choix qui ne veut rien dire. Un aéroport, lui, en a un, et « toute la
 * ville » autour d'un aéroport ne nomme plus un aéroport.
 */
export function catalogueDeSouplesses(kind: LocationKind): readonly Souplesse[] {
  if (estUnPoint(kind)) {
    return [
      { flexibility: 'EXACT', radiusKm: null },
      ...RAYONS_DUN_POINT.map((radiusKm) => ({ flexibility: 'RADIUS' as const, radiusKm })),
    ];
  }
  return [
    ...RAYONS_DUNE_ZONE.map((radiusKm) => ({ flexibility: 'RADIUS' as const, radiusKm })),
    { flexibility: 'CITY_WIDE', radiusKm: null },
  ];
}

/** Deux souplesses sont la même quand leur nature ET leur rayon coïncident. */
export function memeSouplesse(a: Souplesse, b: Souplesse): boolean {
  return a.flexibility === b.flexibility && (a.radiusKm ?? null) === (b.radiusKm ?? null);
}

/** Vrai quand la souplesse figure au catalogue de cette nature de lieu. */
export function souplesseAuCatalogue(kind: LocationKind, souplesse: Souplesse): boolean {
  return catalogueDeSouplesses(kind).some((option) => memeSouplesse(option, souplesse));
}

/**
 * CE QUE L'ÉCRAN PROPOSE : le catalogue, **plus la valeur courante** quand elle
 * n'y figure pas.
 *
 * Sans ce second terme, un trajet publié avec « 20 km » rouvert dans le
 * formulaire afficherait une liste où AUCUNE option n'est sélectionnée, et le
 * premier cran poserait silencieusement une autre valeur. *Le Voyageur n'a rien
 * demandé : on ne change pas son réglage parce qu'on a changé d'avis sur la
 * liste.*
 *
 * La valeur rescapée est posée EN FIN de liste : elle n'est plus recommandée,
 * elle reste atteignable.
 */
export function souplessesPour(
  kind: LocationKind,
  courante?: Souplesse | null
): readonly Souplesse[] {
  const catalogue = catalogueDeSouplesses(kind);
  if (courante == null) return catalogue;
  if (souplesseAuCatalogue(kind, courante)) return catalogue;
  // Une souplesse incohérente avec la nature du lieu (« exact » sur une zone)
  // n'est pas rescapée : elle ne veut rien dire, et la rescaper la rendrait
  // choisissable. On ne garde que ce qui a un SENS pour ce lieu.
  if (courante.flexibility === 'RADIUS' && typeof courante.radiusKm === 'number' && courante.radiusKm > 0) {
    return [...catalogue, { flexibility: 'RADIUS', radiusKm: courante.radiusKm }];
  }
  return catalogue;
}

/**
 * La souplesse d'OUVERTURE d'un lieu neuf.
 *
 * Un point s'ouvre sur « exact » — c'est ce qu'on connaît de mieux quand on dit
 * « rendez-vous à la gare ». Une zone s'ouvre sur son rayon le PLUS SERRÉ :
 * *ouvrir sur le plus large ferait publier une approximation que personne n'a
 * choisie*, et élargir est un geste, alors que resserrer après coup suppose
 * qu'on ait remarqué le réglage.
 */
export function souplesseDOuverture(kind: LocationKind): Souplesse {
  if (estUnPoint(kind)) return { flexibility: 'EXACT', radiusKm: null };
  return { flexibility: 'RADIUS', radiusKm: RAYONS_DUNE_ZONE[0] };
}

/**
 * Tous les rayons que le produit peut POSER, toutes natures confondues.
 *
 * Exporté pour une fiche : elle confronte cette liste aux bornes du serveur
 * (`radiusKm` entier, 1..100) — *une valeur que l'écran propose et que le
 * serveur refuse est un refus qui arrive après le geste.*
 */
export const RAYONS_OFFERTS: readonly number[] = [...RAYONS_DUN_POINT, ...RAYONS_DUNE_ZONE];
