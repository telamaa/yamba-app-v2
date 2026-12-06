/**
 * place-minimisation.ts — ce que les PARTIES voient du lieu, et quand (D232).
 * =============================================================================
 * Décalque de `recipient-minimisation.ts`, et pour la même raison : *la
 * minimisation n'est pas une précaution de principe, c'est la limite de l'usage
 * pour lequel la donnée a été donnée.*
 *
 * ── CE QUI A ÉTÉ MESURÉ ─────────────────────────────────────────────────────
 * Le lieu d'échange porte deux informations de nature différente :
 *
 *   `label`   « Gare de Lyon », « Terminal 2E »      → le NOM du lieu
 *   `details` « devant le Relay », « porte 3 »        → la PRÉCISION
 *
 * Le premier doit être lu le plus largement possible : c'est lui qui permet de
 * choisir. Le second ne sert qu'à **se retrouver le jour J**, donc il ne sert
 * qu'une fois la réservation **acceptée**.
 *
 * Avant D232, la fiche publique du trajet servait `details` à n'importe quel
 * visiteur, et la vue de réservation le servait dès `PENDING` — c'est-à-dire
 * avant que le Voyageur ait dit oui.
 *
 * ── LA RÈGLE RETENUE ────────────────────────────────────────────────────────
 *
 * | Étape | Ce que les deux parties voient |
 * |---|---|
 * | Annonce publique | le **nom**, la nature, la souplesse, le rayon |
 * | `PENDING` (demande envoyée) | la même chose — **le Voyageur n'a pas encore dit oui** |
 * | À partir d'`ACCEPTED` | **et la précision** |
 *
 * **Pourquoi `ACCEPTED` et pas `PICKED_UP`** (le seuil du téléphone du
 * destinataire) : la précision sert à **organiser** le rendez-vous, pas à
 * l'exécuter. L'imposer plus tard obligerait à la demander dans la messagerie,
 * c'est-à-dire à la ressaisir — *une donnée que le produit force à redire est
 * une donnée qu'il a mal servie.*
 *
 * Pur, sans dépendance : une règle de confidentialité qui ne se teste pas est
 * une intention.
 */

/** Un lieu tel que le Booking l'a figé au moment du choix. */
export type PlaceSnapshot = {
  kind: string;
  label?: string | null;
  details?: string | null;
} | null;

/**
 * Ce qui est servi aux parties.
 *
 * **La forme est TOUJOURS la même** : un lieu absent donne des champs `null`,
 * jamais un objet absent — *un client n'a pas à gérer deux formes pour le même
 * champ* (règle reprise de `recipient-minimisation.ts`).
 */
export type PartyPlaceView = {
  kind: string;
  label: string | null;
  details: string | null;
} | null;

/** Les statuts à partir desquels le Voyageur a dit oui. */
const A_PARTIR_DE_LACCEPTATION = new Set([
  "ACCEPTED",
  "PICKED_UP",
  "DELIVERED",
  "COMPLETED",
  "DISPUTED",
]);

/**
 * Le lieu tel qu'une partie le reçoit : le nom toujours, la précision à partir
 * de l'acceptation.
 *
 * Construit par **liste blanche**, jamais par `delete` sur une copie : *un DTO
 * à portée restreinte se construit par ce qu'il contient, jamais par ce qu'on
 * lui retire* — une soustraction oublie le champ ajouté demain.
 */
export function placeForParty(place: PlaceSnapshot, status: string): PartyPlaceView {
  if (!place) return null;
  const accepte = A_PARTIR_DE_LACCEPTATION.has(status);
  return {
    kind: place.kind,
    label: place.label ?? null,
    details: accepte ? (place.details ?? null) : null,
  };
}

/** Vrai quand la précision du lieu d'échange est servie — pour une fiche. */
export function precisionRevelee(status: string): boolean {
  return A_PARTIR_DE_LACCEPTATION.has(status);
}
