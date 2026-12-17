/**
 * booking-request.schema.ts — contrats d'ÉCRITURE de la demande (B2)
 * ==================================================================
 * Deux appels, dans cet ordre (D37) :
 *   1. POST /deals/payment-intents — le serveur recalcule le devis
 *      (@packages/pricing, D34) et AUTORISE le montant chez le
 *      PaymentProvider (D11). Réponse : clientSecret pour le Payment Element.
 *   2. POST /deals — même saisie + paymentIntentId : le serveur vérifie
 *      l'autorisation, recalcule le devis, refuse toute divergence (D17),
 *      réserve les kg (CAP-01) et crée le Booking PENDING + outbox, dans
 *      UNE transaction Mongo.
 *
 * `expectedTotalCents` = ce que l'Expéditeur a VU. Le serveur compare au
 * devis recalculé : différent ⇒ 409 QUOTE_DIVERGENCE (le front rafraîchit
 * et ré-affiche — jamais un débit d'un montant non vu).
 */

import { z } from "zod";
import { ObjectIdSchema } from "../common";
import { LocationKindSchema } from "../trip/trip.enums";
import { ParcelFamilySchema } from "../trip/trip-pricing.schema";
import { ShipperPricingSchema } from "./booking.schema";
import { BookingStatusSchema } from "./booking.enums";

export const ParcelProductSchema = z
  .enum(["PARCEL", "CHECKED_BAG_23KG", "CABIN_BAG_12KG"])
  .meta({ id: "ParcelProduct", description: "PRC-04 — parcel priced per kg, or a whole bag at a flat rate" });
export type ParcelProduct = z.infer<typeof ParcelProductSchema>;

export const SizeClassSchema = z
  .enum(["S", "M", "L"])
  .meta({ id: "SizeClass", description: "PRC-03 — visual size class (coef 1 / 1.1 / 1.25)" });

export const ProtectionTierSchema = z
  .enum(["BASIC", "EXTENDED_500"])
  .meta({ id: "ProtectionTier", description: "GAR-02 — Yamba Guarantee tier (D22)" });

/**
 * **LES NIVEAUX QU'UNE NOUVELLE RÉSERVATION PEUT SOUSCRIRE — R41.11, D321.**
 *
 * `EXTENDED_500` reste dans l'énumération et **n'en sortira pas** : le snapshot
 * d'une réservation est **immuable** (PRC-08), donc toute réservation passée qui
 * le porte doit continuer à se relire, et **GAR-03 veut précisément que la
 * bascule vers une vraie assurance soit « un changement de `provider` et de
 * contenu, pas de schéma »**. *On retire l'OFFRE, jamais le type.*
 *
 * ── POURQUOI L'OFFRE EST RETIRÉE ────────────────────────────────────────────
 * Le palier payant vendait **500 € de couverture pour 6 €** sans aucun
 * mécanisme de versement : R41.10 a mesuré que `protectionExtendedCapCents`
 * n'avait que des consommateurs d'**AFFICHAGE** et qu'aucun chemin de
 * résolution de litige ne l'appliquait. Et le § 6.1 des CGU exclut la
 * responsabilité pour « perte, vol ou détérioration » — *Yamba excluait par
 * contrat ce qu'elle vendait par ailleurs.*
 *
 * **Jusqu'à contractualisation d'un assureur, Yamba ne couvre pas la valeur du
 * contenu** (GAR-01 révisée). Ce qui est offert est la protection du
 * **PAIEMENT** : séquestre à capture manuelle (D31) et médiation.
 *
 * ── ET C'EST LE SERVEUR QUI REFUSE, PAS SEULEMENT L'ÉCRAN ───────────────────
 * Règle non négociable du dépôt : *toute limite est appliquée côté serveur, le
 * front n'est qu'indicatif.* Deux fronts qui cessent d'afficher une option ne
 * l'empêchent pas d'être demandée par un client d'API.
 */
export const PROTECTION_TIERS_SOUSCRIPTIBLES = ["BASIC"] as const;

/** Une nouvelle réservation peut-elle souscrire ce niveau ? */
export function protectionSouscriptible(tier: string | null | undefined): boolean {
  return (PROTECTION_TIERS_SOUSCRIPTIBLES as readonly string[]).includes(tier ?? "BASIC");
}

/** La partie « colis » qui détermine le prix (commune aux deux appels). */
export const BookingQuoteInputSchema = z
  .object({
    product: ParcelProductSchema,
    family: ParcelFamilySchema,
    sizeClass: SizeClassSchema.nullish().meta({ description: "Required for PARCEL" }),
    weightKg: z
      .number()
      .positive()
      .max(50)
      .nullish()
      .meta({ description: "Declared weight (kg) — required for PARCEL; ignored for bags" }),
    protection: ProtectionTierSchema.default("BASIC"),
  })
  .meta({ id: "BookingQuoteInput" });
export type BookingQuoteInput = z.infer<typeof BookingQuoteInputSchema>;

export const CreatePaymentIntentRequestSchema = BookingQuoteInputSchema.extend({
  tripId: ObjectIdSchema,
  expectedTotalCents: z.number().int().positive().meta({ description: "Total the shipper saw (D17 check)" }),
  /**
   * ANO-API-12 (recette API 08/09/2026) — la valeur déclarée est FACULTATIVE ici, mais si le
   * client l'envoie elle est confrontée aux plafonds CNF-06 **avant** d'autoriser l'argent.
   * Sans elle, le plafond `DECLARED_VALUE` n'était vérifié qu'à la création du deal : la carte
   * de l'Expéditeur était déjà pré-autorisée quand le refus tombait — précisément ce que le
   * code cherchait à éviter. L'assistant connaît cette valeur avant de payer : il l'envoie.
   */
  declaredValueCents: z
    .number()
    .int()
    .nonnegative()
    .max(50_000_00)
    .optional()
    .meta({ description: "Declared value, checked against progressive caps before authorising (D71)" }),
}).meta({ id: "CreatePaymentIntentRequest" });
export type CreatePaymentIntentRequest = z.infer<typeof CreatePaymentIntentRequestSchema>;

export const PaymentProviderNameSchema = z
  .enum(["STRIPE", "FAKE"])
  .meta({ id: "PaymentProviderName", description: "FAKE only outside production (D11/D30)" });

export const CreatePaymentIntentResponseSchema = z
  .object({
    provider: PaymentProviderNameSchema,
    paymentIntentId: z.string(),
    clientSecret: z.string().nullable().meta({ description: "null for the FAKE provider" }),
    amountCents: z.number().int(),
    currencyCode: z.string(),
    quote: ShipperPricingSchema.meta({ description: "Server-side quote — what will be frozen (D17/D34)" }),
    paymentMethodTypes: z
      .array(z.string())
      .default([])
      .meta({
        description:
          "D83 — payment methods this authorization accepts, as the provider resolved them: the account " +
          "configuration MINUS whatever manual capture (D31) rules out. A client shows only the intersection " +
          "of this list and what it can actually drive; showing a method absent from it manufactures a refusal. " +
          "Empty for the FAKE provider — there is no sheet to open.",
      }),
  })
  .meta({ id: "CreatePaymentIntentResponse" });
export type CreatePaymentIntentResponse = z.infer<typeof CreatePaymentIntentResponseSchema>;

export const BookingPlaceInputSchema = z
  .object({
    kind: LocationKindSchema,
    /** D232 (3c) — le NOM du lieu choisi, figé avec lui (PRC-08). */
    label: z.string().max(80).nullish(),
    details: z.string().max(200).nullish(),
  })
  .meta({ id: "BookingPlaceInput", description: "Chosen among the trip's pickup/delivery points" });

/**
 * Les versions des trois documents que la case du tunnel fait accepter
 * (R41.6 lot ③, D343).
 *
 * **Elles REMPLACENT `charterAccepted` / `termsAccepted`, et ce n'est pas un
 * ajout de champ.** Ces deux booléens étaient des `z.literal(true)` : le serveur
 * les exigeait et n'en écrivait rien. *Un booléen qui ne peut valoir que `true`
 * ne prouve pas un consentement, il prouve qu'un client sait lire un schéma.* Et
 * ils étaient DEUX pour TROIS documents, remplis par un seul geste.
 *
 * **Pourquoi la version vient du CLIENT, à l'inverse du réflexe de ce dépôt.**
 * La règle maison est que toute limite métier est appliquée côté serveur. Ici le
 * mobile tranche contre : une app installée peut avoir des mois, et un serveur
 * qui écrirait la version qu'IL connaît signerait un texte que le membre n'a pas
 * vu. *Une preuve de consentement qui nomme un texte que le membre n'a pas vu
 * est pire qu'une absence de preuve : elle est fausse, et elle est signée.*
 *
 * Le serveur REFUSE en revanche toute version qu'il ne connaît pas
 * (`LEGAL_VERSION_OUTDATED`), faute d'historique des versions : *on ne valide
 * pas ce qu'on ne conserve pas.*
 */
export const AcceptedLegalVersionsSchema = z
  // `strictObject` : un `z.object` ordinaire élague en silence un champ inconnu,
  // pendant que l'OpenAPI généré publie `additionalProperties: false`. Sur un
  // consentement, le silence est le pire des comportements (D344).
  .strictObject({
    salesTerms: z.string().min(1).max(32),
    transportContract: z.string().min(1).max(32),
    shipperCharter: z.string().min(1).max(32),
  })
  .meta({
    id: "AcceptedLegalVersions",
    description:
      "R41.6 (D343) — the version of each document the client DISPLAYED and the shipper accepted. " +
      "The server stores one ConsentLog row per document, in the same transaction as the booking, " +
      "and refuses any version it does not know.",
  });
export type AcceptedLegalVersions = z.infer<typeof AcceptedLegalVersionsSchema>;

export const CreateBookingRequestSchema = BookingQuoteInputSchema.extend({
  tripId: ObjectIdSchema,
  paymentIntentId: z.string().min(1),
  expectedTotalCents: z.number().int().positive(),
  description: z.string().trim().min(5).max(500).meta({ description: "Min 5 — same floor as the wizard (spec: recommended, low friction)" }),
  declaredValueCents: z.number().int().nonnegative().max(50_000_00),
  photoUrls: z.array(z.string().url()).max(5).default([]),
  recipient: z.object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    phoneE164: z.string().regex(/^\+[1-9]\d{6,14}$/, "E.164 expected"),
    email: z.string().trim().email().nullish().meta({ description: "Optional — recipient notifications only when provided" }),
  }),
  pickupPlace: BookingPlaceInputSchema.nullish(),
  deliveryPlace: BookingPlaceInputSchema.nullish(),
  acceptedLegalVersions: AcceptedLegalVersionsSchema,
}).meta({ id: "CreateBookingRequest" });
export type CreateBookingRequest = z.infer<typeof CreateBookingRequestSchema>;

export const CreateBookingResponseSchema = z
  .object({
    bookingId: ObjectIdSchema,
    status: BookingStatusSchema,
    expiresAt: z.iso.datetime().meta({ description: "24h acceptance deadline (DEA-01)" }),
    totalShipperCents: z.number().int(),
    currencyCode: z.string(),
  })
  .meta({ id: "CreateBookingResponse" });
export type CreateBookingResponse = z.infer<typeof CreateBookingResponseSchema>;

/** Codes d'erreur métier renvoyés en 409 (ConflictError) — le front traduit. */
export const BOOKING_REQUEST_ERROR_CODES = [
  "QUOTE_DIVERGENCE",
  "CAPACITY_EXCEEDED",
  "FAMILY_REFUSED",
  // R41.11 / D321 — le palier payant de garantie n'est plus souscriptible.
  // Le code atteint le client (details.type = "booking") pour qu'il TRADUISE au
  // lieu d'afficher un identifiant technique (D83).
  "PROTECTION_TIER_NOT_OFFERED",
  "TRIP_NOT_BOOKABLE",
  "OWN_TRIP",
  "PAYMENT_NOT_AUTHORIZED",
  // D82 7A/8A — l'empreinte n'est pas ENCORE posée mais rien n'est perdu : les moyens à
  // redirection (Klarna, PayPal) repassent par `processing` au retour. Refus RÉESSAYABLE,
  // distinct de PAYMENT_NOT_AUTHORIZED qui, lui, est terminal. `details.retryAfterSeconds`.
  "PAYMENT_PROCESSING",
  "PAYMENT_MISMATCH",
  "PAYMENT_ALREADY_USED",
  "NEW_ACCOUNT_CAP", // D71 — plafond progressif CNF-06 (details.cap, limit, value)
  "ACCOUNT_DELETED", // A179 — le compte de l'Expéditeur a été effacé pendant la création
  // D244 / BLO-02 — l'un des deux membres a bloqué l'autre. Le code est le MÊME
  // dans les deux sens et ne nomme personne : *dire à quelqu'un qu'il a été
  // bloqué transforme une mise à distance en motif de représailles* (SIG-04).
  // Il ne porte donc aucun `details` supplémentaire, délibérément.
  "BLOCKED",
  // R41.6 ③ (D343) — la version d'un document acceptée par le client n'est pas
  // celle en vigueur. `details.documents` nomme lesquels, pour que le front
  // RÉAFFICHE ce qui a changé au lieu d'annoncer « erreur ». Refus plutôt que
  // tolérance parce que `LEGAL_VERSIONS` ne garde AUCUN historique : *on ne
  // valide pas ce qu'on ne conserve pas.*
  "LEGAL_VERSION_OUTDATED",
] as const;
export type BookingRequestErrorCode = (typeof BOOKING_REQUEST_ERROR_CODES)[number];
