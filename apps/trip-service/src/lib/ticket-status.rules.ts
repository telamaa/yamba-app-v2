/**
 * ticket-status.rules.ts — le statut « billet » d'un trajet, SYNTHÈSE de ses billets (recette 02-ADMIN § 5.8)
 * =========================================================================================================
 * Le badge public « Billet vérifié » lit `Trip.ticketVerificationStatus`. Ce champ était ÉCRIT par chaque geste, sans
 * regarder les autres billets du trajet :
 *  - ANO-ADM-19 — un second billet rejeté passait le trajet en REJECTED alors que le premier restait vérifié ; supprimer
 *    le billet vérifié laissait le badge tant qu'un autre billet existait ;
 *  - ANO-ADM-21 (A158) — la vérification atteste des FAITS (date, villes) : les changer laissait le badge.
 * Désormais le statut se DÉDUIT des documents, et un changement des faits vérifiés rouvre la vérification.
 */

export type TripTicketStatus = "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED";

/**
 * Un billet vérifié suffit au badge ; sinon un billet en attente (ou expiré, dont le trajet est parti) fait « en
 * attente » ; sinon un rejet fait « rejeté » ; sans billet, « non soumis ». Les autres types de documents ne comptent pas.
 */
export function tripTicketStatusFromDocuments(documents: ReadonlyArray<{ type: string; status: string }>): TripTicketStatus {
  const billets = documents.filter((d) => d.type === "TICKET_PROOF");
  if (billets.some((d) => d.status === "VERIFIED")) return "VERIFIED";
  if (billets.some((d) => d.status === "PENDING" || d.status === "EXPIRED")) return "PENDING";
  if (billets.some((d) => d.status === "REJECTED")) return "REJECTED";
  return "NOT_SUBMITTED";
}

/**
 * D129 1A — LE MOTIF QUI S'AFFICHE EST CELUI DE LA SYNTHÈSE.
 *
 * Afficher `rejectionReason` du dernier document rejeté serait FAUX : un billet
 * redéposé rend le rejet caduc (la synthèse repasse « en attente » juste
 * au-dessus), et seul ce fichier connaît cette règle. Le motif se calcule donc
 * ICI, à côté d'elle, et vaut `null` dès que le trajet n'est pas « rejeté » —
 * sinon les deux fronts recopieraient la synthèse, défaut que ce dépôt paie en
 * boucle (D110, A224 lot 4, D126).
 *
 * Le plus RÉCENT des rejets gagne : `rejectedAt` peut manquer sur un document
 * ancien, donc les sans-date passent en dernier plutôt que de gagner par
 * hasard. Un rejet SANS motif reste possible pour les billets refusés avant
 * C-PR4 (depuis, le motif est exigé deux fois : au contrat Zod et par
 * `ticketReviewOutcome`, qui jette) : on rend alors `null`, et l'écran dit la
 * phrase générique — jamais un identifiant technique (D83).
 */
export const TICKET_REJECTION_REASONS = ["ILLEGIBLE", "DATES_MISMATCH", "NAME_MISMATCH", "SUSPICIOUS"] as const;
export type TicketRejectionReasonValue = (typeof TICKET_REJECTION_REASONS)[number];

export function tripTicketRejectionReason(
  documents: ReadonlyArray<{ type: string; status: string; rejectionReason?: string | null; rejectedAt?: Date | string | null }>,
  trajet: { status: string; isDeleted: boolean; departureAt: Date | null },
  now: Date = new Date()
): TicketRejectionReasonValue | null {
  // D130 1E — UN REFUS NE SE RÉPARE PAS SUR UN TRAJET QUI EST PARTI.
  //
  // Vu à l'écran dans la section « Passés » de « Mes trajets » : le bloc
  // proposait de redéposer un billet sur un trajet terminé. Or le serveur
  // REFUSE de revoir le billet d'un trajet parti, annulé, terminé, archivé ou
  // supprimé — donc la sortie annoncée n'existe plus, et l'écran promettait un
  // geste que l'API rejette. La règle existe déjà juste en dessous : on
  // l'appelle, on ne la réécrit pas.
  if (ticketNotReviewableReason(trajet, now) !== null) return null;
  if (tripTicketStatusFromDocuments(documents) !== "REJECTED") return null;
  const instant = (v: Date | string | null | undefined) => (v == null ? -1 : new Date(v).getTime());
  const rejetes = documents
    .filter((d) => d.type === "TICKET_PROOF" && d.status === "REJECTED")
    .sort((a, b) => instant(b.rejectedAt) - instant(a.rejectedAt));
  for (const document of rejetes) {
    const motif = document.rejectionReason;
    // Une valeur hors de l'énumération ne sort pas : l'écran préfère sa phrase
    // générique à un code qu'il ne sait pas traduire.
    if (typeof motif === "string" && (TICKET_REJECTION_REASONS as readonly string[]).includes(motif)) {
      return motif as TicketRejectionReasonValue;
    }
  }
  return null;
}

/** Ce qu'un administrateur compare en validant un billet (sous-titre de `/tickets`) — le nom se lit sur le compte. */
export const TICKET_FACT_FIELDS = ["departureAt", "originCity", "destinationCity"] as const;
export type TicketFactField = (typeof TICKET_FACT_FIELDS)[number];

const ville = (v: unknown) => (typeof v === "string" ? v.trim().toLocaleLowerCase("fr") : v == null ? null : String(v));
const instant = (v: unknown) => (v == null ? null : new Date(v as string | Date).getTime());

/**
 * Les faits vérifiés que la modification CHANGE réellement (champ absent du patch = inchangé ; casse et espaces des
 * villes ignorés ; même instant = inchangé).
 */
export function changedTicketFacts(
  before: { departureAt: Date | null; originCity: string | null; destinationCity: string | null },
  patch: Record<string, unknown>
): TicketFactField[] {
  const out: TicketFactField[] = [];
  if ("departureAt" in patch && patch.departureAt !== undefined && instant(patch.departureAt) !== instant(before.departureAt)) out.push("departureAt");
  for (const k of ["originCity", "destinationCity"] as const) {
    if (k in patch && patch[k] !== undefined && ville(patch[k]) !== ville(before[k])) out.push(k);
  }
  return out;
}

/** Un billet ne se décide que sur un trajet encore à venir et vivant : parti, annulé, terminé, archivé ou supprimé → non. */
export const REVIEWABLE_TRIP_STATUSES = ["DRAFT", "PUBLISHED", "PAUSED"] as const;
export function ticketNotReviewableReason(trip: { status: string; isDeleted: boolean; departureAt: Date | null }, now: Date): "TICKET_TRIP_DEPARTED" | "TICKET_TRIP_CLOSED" | null {
  if (trip.isDeleted || !(REVIEWABLE_TRIP_STATUSES as readonly string[]).includes(trip.status)) return "TICKET_TRIP_CLOSED";
  if (trip.departureAt && trip.departureAt.getTime() < now.getTime()) return "TICKET_TRIP_DEPARTED";
  return null;
}
