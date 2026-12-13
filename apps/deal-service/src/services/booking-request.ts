/**
 * booking-request.ts — logique PURE de la naissance d'un deal (B2, D37)
 * =====================================================================
 * Emplacement : apps/deal-service/src/services/booking-request.ts
 *
 * Tout ce qui peut se tester sans base ni Stripe vit ici :
 *   - `resolveFamilySurcharge`  : la position du Voyageur sur la famille
 *                                 (ACCEPT / SURCHARGE % / REFUSE) → supplément
 *   - `buildQuoteInput`         : saisie Expéditeur + trajet → entrée du
 *                                 moteur unique (@packages/pricing, D34)
 *   - `checkTripBookable`       : le trajet accepte-t-il une demande ?
 *   - `assertQuoteMatches`      : ce que l'Expéditeur a VU = ce que le
 *                                 serveur figera (D17), sinon QUOTE_DIVERGENCE
 *   - `buildBookingSnapshots`   : les 5 snapshots immuables du Booking
 *   - `FAMILY_DEFAULT_CATEGORY` : famille D14 → catégorie legacy (A29)
 *
 * Le service d'écriture (deal-request.service.ts) ne fait qu'orchestrer :
 * charger, appeler ces fonctions, écrire dans UNE transaction.
 */

import { AppError } from "@packages/error-handler";
import { nomMisEnForme } from "@packages/noms";
import {
  quoteShipperPrice,
  PRICING_PARAMS,
  type PricingParams,
  type QuoteInput,
  type ShipperQuote,
} from "@packages/pricing";
import type {
  BookingQuoteInput,
  BookingRequestErrorCode,
  CreateBookingRequest,
  ParcelFamily,
} from "@packages/api-contracts";
import { PROTECTION_TIERS_SOUSCRIPTIBLES, protectionSouscriptible } from "@packages/api-contracts"; // R41.11
import { effectiveAccountStatus, type SanctionState } from "@packages/middleware/account-status";
import type { PaymentAuthorizationStatus } from "@packages/payments";

/* ══ Erreur métier 409 avec code (le front traduit) ═══════════ */

export class BookingRequestError extends AppError {
  readonly code: BookingRequestErrorCode;
  constructor(code: BookingRequestErrorCode, message: string, extra?: Record<string, unknown>) {
    // details.type = "booking" est dans la liste « safe » du middleware :
    // exposé même en production — le front a BESOIN du code pour traduire.
    super(message, 409, true, { type: "booking", code, ...(extra ?? {}) });
    this.code = code;
  }
}

/**
 * A179 (recette 02-ADMIN § 5.22) — clôture du compte de l'Expéditeur dans la transaction de création. L'effacement RGPD
 * écrit ce même document `User` : MongoDB rejette l'une des deux transactions (P2034), le rejeu recompte, et une réservation
 * ne peut plus naître sur un compte en cours d'effacement. Compte déjà effacé → 409 `ACCOUNT_DELETED`.
 */
export type ShipperFenceTx = { user: { updateMany(args: { where: { id: string; isDeleted: boolean }; data: { updatedAt: Date } }): Promise<{ count: number }> } };
export async function fenceShipperAccount(tx: ShipperFenceTx, shipperId: string, now: Date): Promise<void> {
  const fenced = await tx.user.updateMany({ where: { id: shipperId, isDeleted: false }, data: { updatedAt: now } });
  if (fenced.count !== 1) throw new BookingRequestError("ACCOUNT_DELETED", "This account has been erased.");
}

/* ══ Vue minimale du Trip nécessaire ici (pas de dépendance Prisma) ══ */

export type TripForBooking = {
  id: string;
  userId: string; // le Voyageur
  status: string;
  isDeleted: boolean;
  /** C-PR4 (D57 3A) — masqué par Yamba : invisible ET non réservable, par lecture (aucune écriture croisée). */
  hiddenByAdminAt?: Date | null;
  /** ANO-ADM-08 — le Voyageur : un compte SUSPENDU (sanction en cours) ne reçoit plus de demande, par lecture. */
  user?: SanctionState | null;
  departureAt: Date | null;
  originCity: string | null;
  originCountryCode: string | null;
  originTimezone: string | null;
  destinationCity: string | null;
  destinationCountryCode: string | null;
  destinationTimezone: string | null;
  transportMode: string | null;
  pricePerKgCents: number | null;
  checkedBag23PriceCents: number | null;
  cabinBag12PriceCents: number | null;
  capacityKg: number | null;
  reservedKg: number;
  familyConditions: Array<{ familyKey: string; mode: string; surchargePct: number | null }>;
};

/** A29 — un snapshot parcel garde une `category` legacy : dérivée de la famille. */
export const FAMILY_DEFAULT_CATEGORY: Record<ParcelFamily, string> = {
  DOCUMENTS_PAPERS: "DOCUMENTS",
  CLOTHES_TEXTILE: "CLOTHES",
  FOOD_DRY_SEALED: "OTHER_ACCESSORIES",
  ELECTRONICS_DEVICES: "OTHER_ELECTRONICS",
  COSMETICS_CARE: "OTHER_ACCESSORIES",
  PARTS_TOOLS: "OTHER_ACCESSORIES",
  TOYS_CHILDCARE: "SMALL_TOYS",
  MISC_ACCESSORIES: "OTHER_ACCESSORIES",
};

/* ══ Règles ════════════════════════════════════════════════════ */

/** CAT-03 — REFUSE ⇒ erreur ; SURCHARGE ⇒ % ; ACCEPT/absent ⇒ 0. */
export function resolveFamilySurcharge(trip: TripForBooking, family: ParcelFamily): number {
  const cond = trip.familyConditions.find((c) => c.familyKey === family);
  if (!cond || cond.mode === "ACCEPT") return 0;
  if (cond.mode === "REFUSE") {
    throw new BookingRequestError("FAMILY_REFUSED", "The carrier does not accept this parcel family.", { family });
  }
  return cond.surchargePct ?? 0;
}

/** RG : PUBLISHED, non supprimé, non masqué par Yamba (D57), départ futur, pas son propre trajet. */
export function checkTripBookable(trip: TripForBooking, shipperId: string, now: Date): void {
  if (trip.userId === shipperId) {
    throw new BookingRequestError("OWN_TRIP", "You cannot book your own trip.");
  }
  if (trip.isDeleted || trip.status !== "PUBLISHED" || trip.hiddenByAdminAt) {
    throw new BookingRequestError("TRIP_NOT_BOOKABLE", "This trip is not open to requests.");
  }
  // ANO-ADM-08 — la suspension retirait le trajet de la recherche, pas de la réservation par lien direct :
  // l'Expéditeur voyait son argent autorisé pour un Voyageur qui ne pouvait même plus se connecter pour accepter.
  // Même refus, même message qu'un trajet fermé : l'état du compte du Voyageur n'est pas révélé.
  if (trip.user && effectiveAccountStatus(trip.user, now) === "SUSPENDED") {
    throw new BookingRequestError("TRIP_NOT_BOOKABLE", "This trip is not open to requests.");
  }
  if (!trip.departureAt || trip.departureAt.getTime() <= now.getTime()) {
    throw new BookingRequestError("TRIP_NOT_BOOKABLE", "This trip has already departed.");
  }
}

/** Saisie Expéditeur + trajet → entrée du moteur unique (D34). */
export function buildQuoteInput(trip: TripForBooking, input: BookingQuoteInput): QuoteInput {
  return {
    product: input.product,
    pricePerKgCents: trip.pricePerKgCents,
    checkedBag23PriceCents: trip.checkedBag23PriceCents,
    cabinBag12PriceCents: trip.cabinBag12PriceCents,
    weightKg: input.product === "PARCEL" ? input.weightKg ?? null : null,
    sizeClass: input.product === "PARCEL" ? input.sizeClass ?? null : null,
    familySurchargePct: resolveFamilySurcharge(trip, input.family),
    protection: input.protection ?? "BASIC",
  };
}

/** Devis serveur — QuoteError (moteur) remontée telle quelle : le contrôleur la traduit en 400. */
export function quoteForTrip(trip: TripForBooking, input: BookingQuoteInput, params: PricingParams = PRICING_PARAMS): ShipperQuote {
  return quoteShipperPrice(buildQuoteInput(trip, input), params);
}

/** D17 — le total vu par l'Expéditeur DOIT être celui que l'on figera. */
export function assertQuoteMatches(quote: ShipperQuote, expectedTotalCents: number): void {
  if (quote.totalShipperCents !== expectedTotalCents) {
    throw new BookingRequestError(
      "QUOTE_DIVERGENCE",
      "The price changed since you saw it — please review the new total.",
      { expectedTotalCents, actualTotalCents: quote.totalShipperCents }
    );
  }
}

/**
 * CAP-01 (D81) — kg à réserver : le poids FACTURÉ du colis, la franchise d'un
 * bagage. Avant D81 c'était le poids déclaré, et le volume n'était JAMAIS
 * réservé : un Voyageur pouvait accepter dix colis « demi-valise » d'1 kg et se
 * retrouver sans place. On réserve désormais ce qu'on facture.
 */
export function kgToReserve(quote: ShipperQuote): number {
  return quote.capacityKgConsumed;
}

export function remainingKg(trip: TripForBooking): number | null {
  if (trip.capacityKg == null) return null;
  return Math.max(0, trip.capacityKg - trip.reservedKg);
}

/**
 * CAP-01 — le WHERE de la réservation atomique (updateMany conditionnel).
 * ⚠️ Pitfall Prisma+Mongo (A34) : `reservedKg: { lte: X }` NE matche PAS un
 * document où le champ est ABSENT (trajet créé avant l'ajout du champ) →
 * faux CAPACITY_EXCEEDED. Aucune défense runtime possible : `isSet` est
 * refusé sur un champ non-nullable, et `NOT: { gt }` ne matche pas non plus
 * les champs absents (vérifié). Le fix est un état de données garanti :
 * `packages/libs/prisma/scripts/backfill-reserved-kg.ts` (idempotent) doit
 * être rejoué sur tout environnement dont des Trips prédatent B2-PR1.
 */
export function capacityReservationWhere(trip: TripForBooking, kg: number) {
  if (trip.capacityKg == null) return { id: trip.id, status: "PUBLISHED" as const };
  return {
    id: trip.id,
    status: "PUBLISHED" as const,
    reservedKg: { lte: trip.capacityKg - kg },
  };
}

/**
 * **R41.11 / D321 — LE PALIER PAYANT DE GARANTIE N'EST PLUS SOUSCRIPTIBLE.**
 *
 * `EXTENDED_500` reste au contrat et au schéma — le snapshot d'une réservation
 * est **immuable** (PRC-08), donc les réservations passées doivent se relire, et
 * GAR-03 veut que la bascule vers une vraie assurance soit « un changement de
 * `provider`, pas de schéma ». *On retire l'OFFRE, jamais le type.*
 *
 * **ET C'EST ICI QUE ÇA SE REFUSE, PAS SEULEMENT À L'ÉCRAN.** Les deux fronts
 * ont cessé d'afficher l'option ; cela n'empêche personne de la DEMANDER par
 * l'API. *Toute limite est appliquée côté serveur, le front n'est qu'indicatif*
 * — règle non négociable du dépôt.
 *
 * Appelée aux **deux** portes : avant de poser une empreinte, et avant de créer
 * la réservation. La première est celle qui compte — *refuser après avoir
 * pré-autorisé une carte, c'est faire payer un refus.*
 */
export function checkProtectionOfferte(tier: string | null | undefined): void {
  if (protectionSouscriptible(tier)) return;
  throw new BookingRequestError(
    "PROTECTION_TIER_NOT_OFFERED",
    "This protection tier is no longer offered.",
    { tier: tier ?? null, offered: [...PROTECTION_TIERS_SOUSCRIPTIBLES] }
  );
}

/** Vérification en mémoire (la garantie atomique est l'updateMany conditionnel de la transaction). */
export function checkCapacity(trip: TripForBooking, kg: number): void {
  const left = remainingKg(trip);
  if (left != null && kg > left + 1e-9) {
    throw new BookingRequestError("CAPACITY_EXCEEDED", "Not enough remaining capacity on this trip.", {
      requestedKg: kg,
      remainingKg: left,
    });
  }
}

export const ACCEPTANCE_WINDOW_HOURS = 24; // DEA-01

/**
 * D82 7A — délai proposé au client avant de rejouer `POST /deals` quand l'empreinte est
 * encore en cours de pose. Les moyens à redirection (Klarna, PayPal) reviennent souvent en
 * `processing` : trois secondes suffisent dans l'immense majorité des cas, et un réessai
 * trop prompt ne coûte qu'une lecture chez le fournisseur.
 */
export const PAYMENT_PROCESSING_RETRY_SECONDS = 3;

/**
 * D82 7A/8A — cette autorisation permet-elle de créer la réservation ?
 *
 * L'invariant ne bouge pas : **pas de réservation sans empreinte posée** (A45, D31). Ce qui
 * change avec les moyens à REDIRECTION, c'est qu'un « non » cesse d'être un seul « non » :
 *
 *   • `AUTHORIZED` → l'empreinte est là, on continue ;
 *   • `PROCESSING` → le membre revient de Klarna ou de PayPal avant que l'empreinte n'ait
 *     fini de se poser. Rien n'est perdu, rien n'est à ressaisir : refus **RÉESSAYABLE**,
 *     avec le délai à attendre. Confondre ce cas avec le suivant, c'est annoncer un échec à
 *     quelqu'un qui a payé ;
 *   • tout le reste (`REQUIRES_PAYMENT_METHOD`, `CANCELED`, `CAPTURED`, `UNKNOWN`) → refus
 *     terminal : il faut repasser par le paiement.
 *
 * Fonction pure : elle ne lit ni la base ni le fournisseur, elle juge un statut déjà lu
 * chez lui — jamais un statut annoncé par le client.
 */
export function assertAuthorizationUsable(status: PaymentAuthorizationStatus): void {
  if (status === "AUTHORIZED") return;
  if (status === "PROCESSING") {
    throw new BookingRequestError("PAYMENT_PROCESSING", "The payment is still being processed.", {
      paymentStatus: status,
      retryAfterSeconds: PAYMENT_PROCESSING_RETRY_SECONDS,
    });
  }
  throw new BookingRequestError("PAYMENT_NOT_AUTHORIZED", "The payment has not been authorized yet.", {
    paymentStatus: status,
  });
}

/* ══ Snapshots (D17 : immuables, jamais recalculés) ═══════════ */

export function buildBookingSnapshots(args: {
  trip: TripForBooking;
  input: CreateBookingRequest;
  quote: ShipperQuote;
  now: Date;
}) {
  const { trip, input, quote, now } = args;
  const weightKg =
    quote.weightKg ?? (quote.pricingModel === "FLAT_BAG" ? quote.capacityKgConsumed : 0);

  return {
    trip: {
      originCity: trip.originCity ?? "",
      originCountryCode: trip.originCountryCode,
      originTimezone: trip.originTimezone,
      destinationCity: trip.destinationCity ?? "",
      destinationCountryCode: trip.destinationCountryCode,
      destinationTimezone: trip.destinationTimezone,
      departureAt: trip.departureAt as Date,
      transportMode: trip.transportMode,
    },
    pricing: {
      pricingModel: "PER_KG" as const, // enum Prisma : le bagage forfaitaire est un sous-cas (product)
      weightKg,
      categoryPriceCents: null,
      pricePerKgCents: quote.pricePerKgCents,
      sizeClass: quote.sizeClass,
      transportCents: quote.transportCents,
      commissionPct: quote.commissionPct / 100, // snapshot historique en fraction (seed : 0.12)
      commissionCents: quote.commissionCents,
      protectionProvider: quote.protectionTier === "EXTENDED_500" ? "YAMBA_GUARANTEE" : null,
      protectionTier: quote.protectionTier,
      premiumCents: quote.premiumCents,
      totalShipperCents: quote.totalShipperCents,
      currencyCode: quote.currencyCode,
      product: quote.product,
      billableWeightKg: quote.billableWeightKg,
      familySurchargePct: quote.familySurchargePct,
      rawTransportCents: quote.rawTransportCents,
      serviceCents: quote.serviceCents,
      // D81 — ce qui a fixé le poids facturé, plutôt qu'un booléen qui ne le
      // disait pas. `sizeCoef` et `minimumApplied` ne sont plus écrits.
      billingFloorKg: quote.billingFloorKg,
      sizeMinKg: quote.sizeMinKg,
      billableReason: quote.billableReason,
    },
    parcel: {
      category:
        input.product === "CHECKED_BAG_23KG"
          ? "CHECKED_BAG_23KG"
          : input.product === "CABIN_BAG_12KG"
            ? "CABIN_BAG_12KG"
            : FAMILY_DEFAULT_CATEGORY[input.family],
      categoryFamily: input.family,
      description: input.description,
      declaredValueCents: input.declaredValueCents,
      photoUrls: input.photoUrls ?? [],
    },
    recipient: {
      /**
       * D172 — **le destinataire est mis en forme comme le membre**, et il le
       * faut d'autant plus : son nom part dans les e-mails de suivi et sur
       * l'étiquette que le Voyageur lit au moment de la remise. *Un nom saisi
       * vite par un Expéditeur est lu par deux autres personnes.*
       *
       * C'est un INSTANTANÉ figé à la création (spec É1) : le mettre en forme
       * ici est donc la seule occasion — il ne sera jamais réécrit.
       */
      firstName: nomMisEnForme(input.recipient.firstName),
      lastName: nomMisEnForme(input.recipient.lastName),
      phoneE164: input.recipient.phoneE164,
      email: input.recipient.email?.trim() || null, // optionnel — jamais de chaîne vide figée
    },
    // D232 (3c) — le NOM est figé avec le lieu : c'est lui que les deux
    // parties lisent avant l'acceptation, et il ne doit pas dépendre d'une
    // relecture du trajet (qui peut changer — PRC-08).
    pickupPlace: input.pickupPlace
      ? {
          kind: input.pickupPlace.kind,
          label: input.pickupPlace.label ?? null,
          details: input.pickupPlace.details ?? null,
        }
      : null,
    deliveryPlace: input.deliveryPlace
      ? {
          kind: input.deliveryPlace.kind,
          label: input.deliveryPlace.label ?? null,
          details: input.deliveryPlace.details ?? null,
        }
      : null,
    requestedAt: now,
    expiresAt: new Date(now.getTime() + ACCEPTANCE_WINDOW_HOURS * 3600 * 1000),
    // Pitfall Prisma+Mongo (4e occurrence, A85) : une liste composite ABSENTE
    // n'est matchée par AUCUN filtre (`none`, `isEmpty`, `equals: []`…). Le
    // seed la posait, le vrai writer non → le suivi du voyage cassait en
    // recette réelle. Les listes existent dès la création.
    trackingEvents: [],
    deliveryPhotoUrls: [],
    refunds: [], // A166
  };
}
