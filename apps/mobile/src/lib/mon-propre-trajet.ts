/**
 * mon-propre-trajet.ts — on ne réserve pas son propre trajet (D148 1C)
 * ====================================================================
 * **PUR** (frontière A223) : aucun import, donc chargeable par le harnais.
 *
 * ── LE DÉFAUT, SIGNALÉ SUR APPAREIL RÉEL ────────────────────────────────────
 * Sur le détail d'un trajet dont on est propriétaire, « Réserver » lançait le
 * tunnel. Le serveur refuse — `booking-request.ts` lève `OWN_TRIP`, documenté
 * dans l'OpenAPI — **mais à la toute fin**, une fois le colis décrit, le
 * destinataire saisi et le paiement atteint.
 *
 * *Un parcours qui s'ouvre pour être refusé au bout est pire qu'un parcours
 * fermé : il fait travailler avant de dire non.*
 *
 * ── POURQUOI UNE COMPARAISON D'IDENTIFIANTS, ET PAS `allowedActions` ────────
 * Mon premier diagnostic disait « le front doit lire `allowedActions` ». Il
 * était excessif : `allowedActions` sont les actions de la machine à états du
 * PROPRIÉTAIRE (publier, mettre en pause, annuler), pas une réponse à « puis-je
 * réserver ». Et le site tranche déjà ainsi depuis des mois
 * (`TripDetailView.tsx` : `const isOwner = !!user && user.id === trip.tripper.id`).
 *
 * Les deux identifiants viennent du serveur — `/trips/:id/public` est
 * `isOptionallyAuthenticated` et sert `tripper.id`, la session sert le nôtre.
 * **Le client LIT, il ne décide pas d'un droit** : le serveur reste seul juge, et
 * il refuse toujours. Ce que ce fichier évite, c'est de faire découvrir le refus
 * au bout du tunnel.
 *
 * ── CE QU'IL NE COUVRE PAS, ET C'EST DIT ────────────────────────────────────
 * `OWN_TRIP` n'est qu'un des refus possibles : `TRIP_NOT_BOOKABLE` couvre aussi
 * le trajet en pause, masqué par un admin, parti, ou complet. **Ceux-là restent
 * du ressort du serveur** et continuent d'arriver pendant le tunnel. Les traiter
 * demanderait que le DTO public dise ce que le lecteur peut faire — un lot à
 * part, et un vrai changement de contrat.
 */

/** Ce dont la règle a besoin : deux identifiants, rien de plus. */
export type LecteurEtTrajet = {
  /** L'identifiant du membre connecté, ou `null`/`undefined` pour un visiteur. */
  lecteur: string | null | undefined;
  /** `trip.tripper.id` — servi par `/trips/:id/public`. */
  proprietaire: string | null | undefined;
};

/**
 * Suis-je le Voyageur de ce trajet ?
 *
 * **Deux absences ne font pas une égalité.** Un visiteur (`lecteur` absent) face
 * à un trajet dont le propriétaire serait inconnu rendrait `true` avec un `===`
 * naïf sur deux `undefined` — et masquerait le bouton « Réserver » à tout le
 * monde. C'est la forme « null vaut null » du piège que ce dépôt a payé six fois
 * sur Mongo, transposée à une comparaison d'écran.
 */
export function estMonPropreTrajet({ lecteur, proprietaire }: LecteurEtTrajet): boolean {
  if (!lecteur || !proprietaire) return false;
  return lecteur === proprietaire;
}

/**
 * Le trajet est-il OFFRABLE à ce lecteur ? C'est la question que l'écran pose,
 * et elle se lit mieux que son inverse : `{!estMonPropreTrajet(…) && <CTA/>}`
 * oblige à raisonner par la négative à chaque site d'appel.
 */
export function peutEtreReserve(sources: LecteurEtTrajet): boolean {
  return !estMonPropreTrajet(sources);
}
