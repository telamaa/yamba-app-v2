/**
 * booking-lifecycle.schema.ts — contrats d'ÉCRITURE des transitions (B2-PR2)
 * ==========================================================================
 * Trois endpoints, tous adossés à la booking-state-machine (jamais une
 * décision dans un controller) :
 *   - POST /deals/:id/accept  — Voyageur, charte cochée, gate D31 (profil +
 *     Stripe) vérifié ICI (plus à la publication), puis CAPTURE (D39).
 *   - POST /deals/:id/decline — Voyageur, raison optionnelle parmi 5 (É2),
 *     libération de l'empreinte + kg restitués (CAP-02).
 *   - POST /deals/:id/cancel  — Expéditeur : PENDING = libération intégrale ;
 *     ACCEPTED = remboursement ANN-01 (100 % jusqu'à J-2, retenue 50 % — D39).
 *
 * Le webhook Stripe (D40) n'a pas de contrat ici : son payload appartient
 * à Stripe (vérifié par signature), il n'entre pas dans l'OpenAPI métier.
 */

import { z } from "zod";
import { ObjectIdSchema } from "../common";
import { BookingStatusSchema } from "./booking.enums";

/** É2 — les 5 raisons de refus d'une demande PENDING (analytics du refus). */
export const DeclineReasonSchema = z
  .enum(["CATEGORY_NOT_CARRIED", "TOO_HEAVY", "PLACES_INCOMPATIBLE", "TIMING", "OTHER"])
  .meta({
    id: "DeclineReason",
    description: "The 5 optional decline reasons offered to the carrier (spec É2)",
  });
export type DeclineReason = z.infer<typeof DeclineReasonSchema>;

/**
 * Les versions des documents que le Voyageur accepte en acceptant un Deal
 * (R41.6 lot ⑥, D344).
 *
 * **Elles remplacent `charterAccepted: z.literal(true)`**, qui était exigé
 * depuis le 31/08/2026 et conservé nulle part — et que **le mobile n'envoyait
 * pas**, donc une acceptation depuis le téléphone rendait **400** depuis le jour
 * où elle a été écrite. *Un contrat se vérifie dans les DEUX sens : ce que
 * chaque client peut ÉMETTRE et ce qu'il peut LIRE.*
 *
 * ⚠️ **DEUX documents, pas trois, et ce n'est pas une omission** (D344 1G) : le
 * Voyageur accepte **sa charte** et **le contrat de transport**, dont il est
 * partie. Les **CGV** régissent la vente du service de mise en relation **à
 * l'Expéditeur** — les lui faire accepter lui ferait signer un contrat auquel il
 * n'est pas partie.
 *
 * ⚠️ **`strictObject` et non `object`, et c'est une trouvaille du lot** : un
 * `z.object` ordinaire **élague en silence** les champs inconnus, pendant que le
 * contrat OpenAPI généré publie `additionalProperties: false`. Un client qui
 * enverrait `salesTerms` verrait donc son champ disparaître sans un mot, là où
 * le contrat promettait un refus. *Un contrat publié qui promet un refus que
 * l'exécution n'applique pas est un contrat qui ment* — et sur un consentement,
 * le silence est le pire des comportements. Dette nommée : **tous les schémas de
 * requête de ce dépôt sont dans ce cas**, celui-ci excepté.
 */
export const AcceptedCarrierVersionsSchema = z
  .strictObject({
    carrierCharter: z.string().min(1).max(32),
    transportContract: z.string().min(1).max(32),
  })
  .meta({
    id: "AcceptedCarrierVersions",
    description:
      "R41.6 (D344) — the version of each document the client DISPLAYED and the carrier accepted. " +
      "TWO documents, not three: the Terms of Sale bind the shipper, not the carrier. The server " +
      "stores one ConsentLog row per document, in the acceptance transaction.",
  });
export type AcceptedCarrierVersions = z.infer<typeof AcceptedCarrierVersionsSchema>;

export const AcceptDealRequestSchema = z
  .object({
    acceptedLegalVersions: AcceptedCarrierVersionsSchema,
  })
  .meta({ id: "AcceptDealRequest" });
export type AcceptDealRequest = z.infer<typeof AcceptDealRequestSchema>;

export const DeclineDealRequestSchema = z
  .object({
    reason: DeclineReasonSchema.nullish().meta({ description: "Optional — one of 5 (spec É2)" }),
  })
  .meta({ id: "DeclineDealRequest" });
export type DeclineDealRequest = z.infer<typeof DeclineDealRequestSchema>;

export const CancelDealRequestSchema = z
  .object({
    reason: z.string().trim().max(300).nullish(),
  })
  .meta({ id: "CancelDealRequest" });
export type CancelDealRequest = z.infer<typeof CancelDealRequestSchema>;

export const DealTransitionResponseSchema = z
  .object({
    bookingId: ObjectIdSchema,
    status: BookingStatusSchema,
    refundAmountCents: z
      .number()
      .int()
      .nullable()
      .meta({
        description:
          "Amount returned to the shipper (cents). Full total on PENDING closures (authorization released), " +
          "ANN-01 amount on post-acceptance cancellation, null when nothing is returned (accept).",
      }),
    currencyCode: z.string(),
  })
  .meta({ id: "DealTransitionResponse" });
export type DealTransitionResponse = z.infer<typeof DealTransitionResponseSchema>;

/** Codes 409 des transitions — le front traduit (complète BOOKING_REQUEST_ERROR_CODES). */
export const BOOKING_LIFECYCLE_ERROR_CODES = [
  "TRANSITION_NOT_ALLOWED", // la machine a dit non (statut, rôle, guard) — details.reason
  "CARRIER_ONBOARDING_REQUIRED", // gate D31 : profil incomplet ou Stripe non configuré
  "PAYMENT_STATE_CONFLICT", // l'état chez le fournisseur ne permet pas l'opération (capture/cancel/refund)
  // B3 — transport (booking-transport.schema.ts)
  "DELIVERY_CODE_INVALID", // mauvais code — details.attemptsLeft (A38)
  "DELIVERY_LOCKED", // 3 échecs → verrou 15 min — details.lockedUntil (A38)
  "DELIVERY_CODE_UNAVAILABLE", // PICKED_UP sans hash (enregistrement antérieur à B3)
  "TRACKING_STEP_NOT_ALLOWED", // séquence stricte AT_AIRPORT → FLIGHT_DEPARTED → FLIGHT_ARRIVED (A39)
  "CODE_REGENERATION_LIMIT", // plafond MAX_CODE_REGENERATIONS (5) atteint, ou hors PICKED_UP
  // ANO-ADM-22 (A159) — une autre décision d'argent est en cours d'enregistrement sur ce deal (verrou Redis)
  "DECISION_IN_PROGRESS",
  // R41.6 ⑥ (D344) — la version d'un document acceptée par le Voyageur n'est pas
  // celle en vigueur. **Le MÊME nom que côté Expéditeur** : *un même refus porte
  // un même nom, ou le front en traduit deux.* `details.documents` nomme
  // lesquels relire.
  "LEGAL_VERSION_OUTDATED",
] as const;
export type BookingLifecycleErrorCode = (typeof BOOKING_LIFECYCLE_ERROR_CODES)[number];
