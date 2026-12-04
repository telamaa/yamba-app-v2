import {
  deriveCarrierActions,
  type CarrierAction,
  type CarrierTripItem,
} from "@/components/dashboard/trips/trips.types";
import {
  getShipmentPresentation,
  type ShipmentListItem,
} from "@/components/dashboard/shipments/shipments.types";
import { classerLesChoses, type TypeDeChose } from "@packages/carrefour/ordre";

/**
 * Home inbox — fusion des actions des deux rôles en un seul feed.
 * Réutilise les dérivations existantes : deriveCarrierActions (Voyageur)
 * et getShipmentPresentation (Expéditeur). Aucune logique métier nouvelle.
 *
 * ── D195 — L'ORDRE NE VIT PLUS ICI ──────────────────────────────────────────
 * Ce fichier classait par une ÉCHELLE NUMÉROTÉE :
 *
 *     { RESPOND: 0, PICKUP: 1, DELIVER: 1, RATE: 3 }
 *     + { code à transmettre: 1, vérification J+4: 1, non noté: 3 }
 *
 * **Le rang 1 portait quatre choses différentes et le rang 2 n'existait pas.**
 * Ce que le téléphone range 3ᵉ, 4ᵉ et 5ᵉ — avec une raison écrite pour chacun —
 * y était indistinct, et leur ordre relatif tombait sur l'échéance, ou sur
 * l'ordre du tableau quand aucune n'en avait. *Une échelle à trous n'est pas un
 * classement, c'est un classement abandonné en route.*
 *
 * L'ordre vit désormais dans `@packages/carrefour/ordre`, lu par les DEUX
 * fronts : *une projection peut différer d'un front à l'autre ; un classement
 * non* (D180). Ce fichier ne fait plus que TRADUIRE ses éléments vers les types
 * partagés — la projection, elle, reste chez lui.
 */

export type HomeAction =
  | { role: "CARRIER"; key: string; type: TypeDeChose; echeance: string | null; carrier: CarrierAction }
  | { role: "SHIPPER"; key: string; type: TypeDeChose; echeance: string | null; shipment: ShipmentListItem };

/** Les gestes du Voyageur, traduits vers le vocabulaire partagé. */
const TYPE_DU_VOYAGEUR = {
  RESPOND: "repondre",
  PICKUP: "prendre",
  DELIVER: "remettre",
  RATE: "noter",
} as const satisfies Record<CarrierAction["kind"], TypeDeChose>;

/**
 * Les gestes de l'Expéditeur, traduits de même.
 *
 * `transmettre` n'a pas d'équivalent sur le téléphone — son carrefour ne le
 * produit pas. L'écart est RECENSÉ par la fiche plutôt qu'aligné en silence :
 * ajouter une ligne sur l'écran d'un membre est une décision de produit.
 */
function typeDeLEnvoi(item: ShipmentListItem): TypeDeChose {
  if (item.status === "PICKED_UP" && !item.hasTrackingEvents) return "transmettre";
  if (item.status === "DELIVERED") return "confirmer";
  return "noter";
}

function echeanceDeLEnvoi(item: ShipmentListItem): string | null {
  return item.status === "DELIVERED" ? item.payoutAt ?? null : null;
}

/**
 * Fusionne et trie les actions des deux rôles — par l'ordre PARTAGÉ.
 */
export function deriveHomeActions(
  shipments: ShipmentListItem[],
  carrierTrips: CarrierTripItem[]
): HomeAction[] {
  const actions: HomeAction[] = [];

  for (const shipment of shipments) {
    if (getShipmentPresentation(shipment).group !== "action") continue;
    actions.push({
      role: "SHIPPER",
      key: "shipper_" + shipment.id,
      type: typeDeLEnvoi(shipment),
      echeance: echeanceDeLEnvoi(shipment),
      shipment,
    });
  }

  for (const carrier of deriveCarrierActions(carrierTrips)) {
    actions.push({
      role: "CARRIER",
      key: "carrier_" + carrier.kind + "_" + carrier.dealId,
      type: TYPE_DU_VOYAGEUR[carrier.kind],
      echeance: carrier.deadlineAt ?? null,
      carrier,
    });
  }

  return classerLesChoses(actions);
}
