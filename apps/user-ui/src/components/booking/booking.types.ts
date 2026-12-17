/**
 * booking.types.ts
 * ================
 * Source of truth for the shipper booking wizard.
 */

// ============================================================
// PARCEL
// ============================================================

export type ParcelCategory =
  | "CLOTHES"
  | "SHOES"
  | "FASHION_ACCESSORIES"
  | "OTHER_ACCESSORIES"
  | "BOOKS"
  | "DOCUMENTS"
  | "SMALL_TOYS"
  | "PHONE"
  | "COMPUTER"
  | "OTHER_ELECTRONICS"
  | "CHECKED_BAG_23KG"
  | "CABIN_BAG_12KG";

export const PARCEL_CATEGORIES: readonly ParcelCategory[] = [
  "CLOTHES",
  "SHOES",
  "FASHION_ACCESSORIES",
  "OTHER_ACCESSORIES",
  "BOOKS",
  "DOCUMENTS",
  "SMALL_TOYS",
  "PHONE",
  "COMPUTER",
  "OTHER_ELECTRONICS",
  "CHECKED_BAG_23KG",
  "CABIN_BAG_12KG",
] as const;

export type InsuranceTier = "BASIC" | "EXTENDED_500";

/** D14 — familles de risque (mêmes clés que l'API) */
export type ParcelFamily =
  | "DOCUMENTS_PAPERS" | "CLOTHES_TEXTILE" | "FOOD_DRY_SEALED" | "ELECTRONICS_DEVICES"
  | "COSMETICS_CARE" | "PARTS_TOOLS" | "TOYS_CHILDCARE" | "MISC_ACCESSORIES";
export const PARCEL_FAMILIES: readonly ParcelFamily[] = [
  "DOCUMENTS_PAPERS", "CLOTHES_TEXTILE", "FOOD_DRY_SEALED", "ELECTRONICS_DEVICES",
  "COSMETICS_CARE", "PARTS_TOOLS", "TOYS_CHILDCARE", "MISC_ACCESSORIES",
] as const;
export type FamilyStance = { mode: "ACCEPT" | "SURCHARGE" | "REFUSE"; surchargePct: number };
/** PRC-03 — classes de taille visuelles */
export type SizeClass = "S" | "M" | "L";
/** PRC-04 — ce qu'on envoie : un colis au kilo, ou un bagage entier forfaitaire */
export type ParcelProduct = "PARCEL" | "CHECKED_BAG_23KG" | "CABIN_BAG_12KG";
export type PhotoContext = "DECLARED_CONTENT" | "DECLARED_PACKAGED" | "CUSTOM";

export type ParcelPhoto = {
  id: string;
  file: File | null;
  previewUrl: string | null;
  context: PhotoContext;
  label?: string;
};

// ============================================================
// LOCATIONS
// ============================================================

export type LocationKind =
  | "AIRPORT"
  | "TRAIN_STATION"
  | "BUS_STATION"
  | "PARCEL_POINT"
  | "ADDRESS"
  | "OTHER";

export type LocationPoint = {
  id: string;
  kind: LocationKind;
  label: string;
  subLabel?: string;
  addressShort?: string;
  city?: string;
  countryCode?: string;
};

// ============================================================
// TRIP CONTEXT
// ============================================================

export type TripCarrier = {
  id: string;
  firstName: string;
  lastInitial: string;
  avatarUrl?: string;
  rating: number;
  dealCount: number;
};

export type TripContext = {
  tripId: string;
  carrier: TripCarrier;
  originCity: string;
  destinationCity: string;
  /** Code ISO 3166-1 alpha-2 — JAMAIS le texte `country` du trajet, qui est figé
   *  dans la locale du createur et absent du jeu d'essai (cf. lib/country-name). */
  originCountryCode: string | null;
  destinationCountryCode: string | null;
  departureDate: string; // ISO
  /** `null` = le trajet ne declare pas son mode. On ne le DEVINE pas : l'ancien
   *  `?? "PLANE"` du mapper affichait un avion sur un trajet en train. */
  travelMode: "PLANE" | "TRAIN" | "CAR" | "BUS" | null;
  isDirect: boolean;
  durationHours?: number;
  pickupOptions: LocationPoint[];
  deliveryOptions: LocationPoint[];

  /** @deprecated legacy PER_CATEGORY — vide pour un trajet au kilo */
  acceptedCategories: ParcelCategory[];
  /** @deprecated legacy PER_CATEGORY */
  categoryPrices: Partial<Record<ParcelCategory, number>>;
  /** @deprecated remplacé par PRICING_PARAMS (@packages/pricing) */
  serviceFeePercent: number;

  // ⭐ Moteur PER_KG (D13/D14/D19) — cents, comme l'API
  pricePerKgCents: number | null;
  remainingKg: number | null;
  familyStances: Record<ParcelFamily, FamilyStance>;
  checkedBag23PriceCents: number | null;
  cabinBag12PriceCents: number | null;
};

// ============================================================
// RECIPIENT
// ============================================================

export type RecipientInfo = {
  firstName: string;
  lastName: string;
  /** indicatif pays (E.164), ex. "+33" — défaut France, pays de lancement */
  phonePrefix: string;
  /** numéro national tel que saisi ("06 42 18 81 2") — normalisé en E.164 à la validation/soumission */
  phoneE164: string;
  email: string;
};

// ============================================================
// DRAFT
// ============================================================

export type Step = 1 | 2 | 3 | 4;

export type Draft = {
  pickupLocationId: string | null;
  deliveryLocationId: string | null;
  /** @deprecated legacy — conservé pour les anciens trajets */
  category: ParcelCategory;
  /** PRC-04 : colis au kilo ou bagage entier */
  product: ParcelProduct;
  /** D14 */
  family: ParcelFamily;
  /** PRC-03 */
  sizeClass: SizeClass;
  weightKg: string;
  declaredValueEur: string;
  description: string;
  photos: ParcelPhoto[];
  insurance: InsuranceTier;

  recipient: RecipientInfo;

  charterAccepted: boolean;
  termsAccepted: boolean;
};

// ============================================================
// PRICING
// ============================================================

export type PriceBreakdown = {
  transport: number;
  serviceFee: number;
  insurance: number;
  total: number;
  currency: "EUR";
  /** D34 — le devis complet (cents) tel qu'il sera figé (D17) ; null si le devis est impossible */
  quote: import("@packages/pricing").ShipperQuote | null;
  /** motif d'indisponibilité du devis (trajet legacy, poids manquant…) */
  quoteError: string | null;
};

// ============================================================
// VALIDATION
// ============================================================

export type ValidationErrors = Partial<{
  pickupLocationId: string;
  deliveryLocationId: string;
  category: string;
  family: string;
  product: string;
  sizeClass: string;
  weightKg: string;
  declaredValueEur: string;
  description: string;
  photos: string;
  recipientFirstName: string;
  recipientLastName: string;
  recipientPhoneE164: string;
  recipientEmail: string;
  charterAccepted: string;
  termsAccepted: string;
}>;

// ============================================================
// API (deal-service via gateway — B2, D37)
// ============================================================

/** Réponse de POST /deals/payment-intents */
export type PaymentIntentInfo = {
  provider: "STRIPE" | "FAKE";
  paymentIntentId: string;
  clientSecret: string | null;
  amountCents: number;
  currencyCode: string;
  /**
   * D83 4A — les moyens que CETTE empreinte accepte, tels que le fournisseur
   * les a résolus : la configuration du compte MOINS ce que la capture
   * manuelle (D31) écarte. Miroir de `CreatePaymentIntentResponse`
   * (@packages/api-contracts, `booking-request.schema.ts`), que ce front
   * n'aliase pas — même convention que les autres miroirs structurels d'ici.
   *
   * Optionnel à la LECTURE et jamais à l'usage : le contrat le sert avec un
   * défaut `[]`, mais un front déployé devant un serveur plus ancien lirait
   * `undefined`, et ce champ décide de ce qu'on affiche.
   */
  paymentMethodTypes?: string[];
};

/** Réponse de POST /deals */
export type CreateDealResponse = {
  bookingId: string;
  status: "PENDING";
  expiresAt: string;
  totalShipperCents: number;
  currencyCode: string;
};

/** details.code d'un 409 du deal-service (+ codes locaux) — traduits dans step4.errors.* */
export type BookingApiErrorCode =
  | "QUOTE_DIVERGENCE"
  | "CAPACITY_EXCEEDED"
  | "FAMILY_REFUSED"
  | "TRIP_NOT_BOOKABLE"
  | "OWN_TRIP"
  | "PAYMENT_NOT_AUTHORIZED"
  | "PAYMENT_PROCESSING" // D82 7A — empreinte en cours de pose (Klarna, PayPal) : RÉESSAYABLE
  | "PAYMENT_MISMATCH"
  | "PAYMENT_ALREADY_USED"
  | "NEW_ACCOUNT_CAP" // D71 — plafond progressif d'un compte neuf
  | "LEGAL_VERSION_OUTDATED" // R41.6 ③ (D343) — un document a été mis à jour
  | "UNAUTHENTICATED"
  | "QUOTE_UNAVAILABLE"
  | "GENERIC";
