/**
 * owner-trip.dto.ts — ce qui sort d'un trajet vers son PROPRIÉTAIRE (D128)
 * =========================================================================
 * Les six réponses du Voyageur propriétaire — création, modification, dépôt
 * de documents (ses deux sorties), détail et liste — renvoyaient l'objet
 * Prisma ENTIER (`{ ...trip }`), là où la règle non négociable du dépôt exige
 * une liste blanche stricte. Mesure du 29/11 : **81 champs au modèle, 73 clés
 * au contrat**, donc sept champs servis sans être déclarés, dont les cinq de
 * la délibération de modération de D57 (`hideProposed*`, `hiddenReason`,
 * `hiddenByAdminId`). Le Voyageur lisait dans son propre onglet réseau que
 * Yamba délibérait sur son trajet, avec le motif et l'auteur.
 *
 * LA LISTE N'EST PAS RECOPIÉE ICI, ELLE EST LUE DANS LE CONTRAT.
 * `TripSchema` énumère déjà la vue propriétaire champ par champ et génère les
 * cinq `openapi.json` (D3). Une liste blanche écrite à la main en serait une
 * deuxième copie — et « une source de vérité que l'on n'importe pas est un
 * commentaire » (D110). On projette donc sur `Object.keys(TripSchema.shape)` :
 * ajouter un champ au contrat l'ajoute à la réponse, ajouter un champ à Prisma
 * ne l'ajoute NULLE PART. L'écart devient impossible, pas interdit (D105).
 *
 * ZÉRO IMPORT D'INFRASTRUCTURE : ni Prisma, ni Express, ni réseau — une règle
 * qu'on veut éprouver sort de l'écran et du contrôleur (A223).
 */
import {
  TripSchema,
  TripDocumentSchema,
  TripUserSummarySchema,
  TripCarrierSummarySchema,
} from "@packages/api-contracts";

/** Les trois sous-objets ont leur propre contrat : ils sont projetés à part. */
const CLES_IMBRIQUEES = ["documents", "user", "carrierPage"] as const;

/**
 * Les clés du contrat, dans l'ordre où il les déclare.
 *
 * GELÉES : elles sont exportées, donc partagées par tout le service. Un
 * appelant qui les trierait « pour voir » changerait l'ordre des clés de
 * toutes les réponses du dépôt — un gel coûte un mot et supprime la question.
 */
export const CLES_TRAJET_PROPRIETAIRE: readonly string[] = Object.freeze(
  Object.keys(TripSchema.shape).filter(
    (cle) => !(CLES_IMBRIQUEES as readonly string[]).includes(cle)
  )
);

export const CLES_DOCUMENT_PROPRIETAIRE: readonly string[] = Object.freeze(
  Object.keys(TripDocumentSchema.shape)
);

const CLES_USER = Object.keys(TripUserSummarySchema.shape);
const CLES_CARRIER_PAGE = Object.keys(TripCarrierSummarySchema.shape);

type Objet = Record<string, unknown>;

/**
 * Copie les clés DÉCLARÉES, et seulement celles qui sont PRÉSENTES.
 *
 * Le test est `in` et non `!== undefined` : sur Mongo un champ ABSENT et un
 * champ `null` ne sont pas la même chose, et ce dépôt a payé six fois cette
 * confusion (readAt, reservedKg, outbox, trackingEvents, Dispute.resolvedAt,
 * profilePublic). Matérialiser `undefined` ferait apparaître dans le corps
 * JSON des clés que la base n'a pas.
 */
function projeter(source: Objet, cles: readonly string[]): Objet {
  const sortie: Objet = {};
  for (const cle of cles) {
    if (cle in source) sortie[cle] = source[cle];
  }
  return sortie;
}

/** Un document de trajet, réduit à ce que le contrat déclare. */
export function toOwnerTripDocument(document: Objet): Objet {
  return projeter(document, CLES_DOCUMENT_PROPRIETAIRE);
}

/**
 * Un trajet vers son propriétaire.
 *
 * `allowedActions` est passé par l'appelant plutôt que lu dans le trajet :
 * c'est la machine à états qui le calcule (`getAllowedActions`), et deux des
 * six réponses n'en servent pas (création et modification — le contrat
 * `TripMutationResponse` le dit depuis toujours).
 */
export function toOwnerTrip(
  trip: Objet,
  options: { allowedActions?: readonly string[] } = {}
): Objet {
  const sortie = projeter(trip, CLES_TRAJET_PROPRIETAIRE);

  const documents = trip.documents;
  if (Array.isArray(documents)) {
    sortie.documents = documents.map((document) =>
      toOwnerTripDocument((document ?? {}) as Objet)
    );
  }

  // Les deux relations ne sont chargées que par la vue détail. Elles sont
  // déjà restreintes par un `select` Prisma — on ne s'en remet pas à lui.
  if (trip.user && typeof trip.user === "object") {
    sortie.user = projeter(trip.user as Objet, CLES_USER);
  }
  if (trip.carrierPage && typeof trip.carrierPage === "object") {
    sortie.carrierPage = projeter(trip.carrierPage as Objet, CLES_CARRIER_PAGE);
  }

  if (options.allowedActions !== undefined) {
    sortie.allowedActions = options.allowedActions;
  }

  return sortie;
}
