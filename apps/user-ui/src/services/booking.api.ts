/**
 * booking.api.ts — appels réels au deal-service via le gateway (B2, D37)
 * ======================================================================
 * Deux appels dans l'ordre :
 *   1. createPaymentIntent — le serveur recalcule le devis (D34) et pose
 *      l'empreinte (autorisation, débit à l'acceptation — D31).
 *   2. createDeal — même saisie + paymentIntentId : le serveur re-vérifie
 *      tout et crée le deal PENDING dans une transaction.
 *
 * `expectedTotalCents` = ce que l'Expéditeur a VU (devis @packages/pricing).
 * Si le serveur trouve autre chose → 409 QUOTE_DIVERGENCE : on rafraîchit,
 * jamais un débit d'un montant non vu (D17).
 */

import axiosInstance from "@/lib/api-client";
import { lireLeCodeDErreur } from "@/lib/api/refus-de-l-api";
import { computeTotal, parseWeight, recipientPhoneE164 } from "@/components/booking/booking.config";
import type {
  BookingApiErrorCode,
  CreateDealResponse,
  Draft,
  PaymentIntentInfo,
  PriceBreakdown,
  TripContext,
} from "@/components/booking/booking.types";
import type { PricingParams } from "@packages/pricing";
import { fetchPricingParams } from "@/hooks/usePricingParams";
import { versionDuDocument } from "@/lib/legal/documents-legaux"; // R41.6 ③ (D343)

const KIND_TO_API: Record<string, "AIRPORT" | "TRAIN_STATION" | "CITY_AREA"> = {
  AIRPORT: "AIRPORT",
  TRAIN_STATION: "TRAIN_STATION",
  BUS_STATION: "CITY_AREA",
  ADDRESS: "CITY_AREA",
};

/** Erreur métier du deal-service (409 + details.code) — le composant traduit `code`. */
export class BookingApiError extends Error {
  readonly code: BookingApiErrorCode;
  readonly status: number;
  readonly details: Record<string, unknown>;
  constructor(code: BookingApiErrorCode, status: number, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/**
 * **R30.6 (D297) — LE CODE SE LIT PAR LE LECTEUR PARTAGÉ.**
 *
 * Cette fonction déballait `response.data.details.code` elle-même, donc elle ne
 * voyait que l'UNE des deux places où le serveur écrit le code : la dette D-5
 * recopie le même code au premier niveau pour les clients historiques, et *lire
 * une seule des deux, c'est dépendre d'un détail d'implémentation du serveur.*
 * `lireLeCodeDErreur` est un **surensemble** de ce qui était lu ici.
 *
 * Le reste du `details` continue de passer au composant en bloc, parce que
 * `BookingApiError` l'expose depuis toujours.
 */
function toBookingError(e: unknown): BookingApiError {
  const err = e as { response?: { status?: number; data?: { message?: string; details?: Record<string, unknown> } } };
  const status = err.response?.status ?? 0;
  const details = err.response?.data?.details ?? {};
  const duServeur = lireLeCodeDErreur(e);
  const code = (duServeur ?? (status === 401 ? "UNAUTHENTICATED" : "GENERIC")) as BookingApiErrorCode;
  return new BookingApiError(code, status, err.response?.data?.message ?? "Booking request failed", details);
}

function quoteFields(draft: Draft, trip: TripContext, price: PriceBreakdown) {
  if (!price.quote) throw new BookingApiError("QUOTE_UNAVAILABLE", 0, price.quoteError ?? "Quote unavailable");
  return {
    tripId: trip.tripId,
    product: draft.product,
    family: draft.family,
    sizeClass: draft.product === "PARCEL" ? draft.sizeClass : null,
    weightKg: draft.product === "PARCEL" ? parseWeight(draft.weightKg) : null,
    protection: draft.insurance,
    expectedTotalCents: price.quote.totalShipperCents,
  };
}

/** « 450 » ou « 450,50 » → 45050 ; vide ou illisible → 0. */
function declaredValueCents(draft: Draft): number {
  return Math.round((parseFloat(draft.declaredValueEur.replace(",", ".")) || 0) * 100);
}

function placeOf(options: TripContext["pickupOptions"], id: string | null) {
  const p = options.find((o) => o.id === id);
  return p ? { kind: KIND_TO_API[p.kind] ?? "CITY_AREA", details: p.subLabel ?? null } : null;
}

export async function createPaymentIntent(draft: Draft, trip: TripContext, params?: PricingParams): Promise<PaymentIntentInfo> {
  const price = computeTotal(draft, trip, params ?? (await fetchPricingParams().catch(() => undefined))); // D62 7A — le total attendu suit les paramètres du serveur
  try {
    // ANO-WEB-08 (recette WEB-E2E-4) : la valeur déclarée part AVEC l'intention, pour que le plafond
    // CNF-06 « valeur déclarée » tombe avant toute autorisation bancaire — ce que le contrat
    // demande depuis ANO-API-12 et que l'assistant n'envoyait pas.
    const res = await axiosInstance.post<PaymentIntentInfo>("/deals/payment-intents", {
      ...quoteFields(draft, trip, price),
      declaredValueCents: declaredValueCents(draft),
    });
    return res.data;
  } catch (e) {
    throw e instanceof BookingApiError ? e : toBookingError(e);
  }
}

export async function createDeal(
  draft: Draft,
  trip: TripContext,
  paymentIntentId: string,
  photoUrls: string[] = [],
  params?: PricingParams
): Promise<CreateDealResponse> {
  const price = computeTotal(draft, trip, params ?? (await fetchPricingParams().catch(() => undefined)));
  const phoneE164 = recipientPhoneE164(draft);
  if (!phoneE164) throw new BookingApiError("GENERIC", 0, "Invalid recipient phone");
  const body = {
    ...quoteFields(draft, trip, price),
    paymentIntentId,
    description: draft.description.trim(),
    declaredValueCents: declaredValueCents(draft),
    // A45 : URLs ImageKit téléversées par useBookingCheckout AVANT la confirmation
    // carte (D42) — le serveur les fige dans parcel.photoUrls (max 5).
    photoUrls,
    recipient: {
      firstName: draft.recipient.firstName.trim(),
      lastName: draft.recipient.lastName.trim(),
      phoneE164,
      // Optionnel (spec É1) : le contrat attend null, jamais une chaîne vide.
      email: draft.recipient.email.trim() || null,
    },
    pickupPlace: placeOf(trip.pickupOptions, draft.pickupLocationId),
    deliveryPlace: placeOf(trip.deliveryOptions, draft.deliveryLocationId),
    // R41.6 ③ (D343) — on envoie LES VERSIONS AFFICHÉES, plus deux booléens.
    // Elles viennent de la même table que les pages et la case : *un document a
    // un nom, et un seul.* Le serveur refuse une version qu'il ne connaît pas
    // (`LEGAL_VERSION_OUTDATED`), parce qu'il n'en garde aucun historique.
    acceptedLegalVersions: versionsAcceptees(),
  };
  try {
    const res = await axiosInstance.post<CreateDealResponse>("/deals", body);
    return res.data;
  } catch (e) {
    throw e instanceof BookingApiError ? e : toBookingError(e);
  }
}

/**
 * La forme envoyée au serveur, **recopiée et non importée**.
 *
 * `@packages/api-contracts` n'est PAS aliasé pour ce front, délibérément : il
 * embarquerait zod dans le bundle du navigateur (même doctrine que le mobile).
 * Une fiche confronte donc ce type au contrat Zod **lu avec `readFileSync`** —
 * jamais par un `import`, qui ferait de ce front une dépendance de build (D93).
 */
type AcceptedLegalVersions = {
  salesTerms: string;
  transportContract: string;
  shipperCharter: string;
};

/**
 * Les versions des trois documents que la case du tunnel fait accepter.
 *
 * **Lues dans la table, jamais recopiées** : si une version bouge sans que cette
 * fonction suive, le serveur refuse la réservation — ce qui est la bonne
 * conséquence, mais au mauvais moment. *Une valeur recopiée est une valeur qui
 * dérive* (D110).
 */
function versionsAcceptees(): AcceptedLegalVersions {
  return {
    shipperCharter: versionDuDocument("shipper-charter"),
    salesTerms: versionDuDocument("sales-terms"),
    transportContract: versionDuDocument("transport-contract"),
  };
}

/** Devis pour le récap — pur, même moteur que le serveur (D34). */
export function computePrice(draft: Draft, trip: TripContext, params?: PricingParams): PriceBreakdown {
  return computeTotal(draft, trip, params);
}
