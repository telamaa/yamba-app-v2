import { z } from "zod";
import { tripPerKgPricingFields } from "./trip-pricing.schema";
import { ObjectIdSchema } from "../common";
import {
  TransportModeSchema, TripTypeSchema, FlightTypeSchema, TrainTripTypeSchema,
  CarTripFlexibilitySchema, ParcelCategorySchema,
} from "./trip.enums";
import { CategoryConditionSchema, PublicTripLocationPointSchema } from "./trip.schema";

/**
 * @packages/api-contracts — trip public schemas
 * =============================================
 * GET /trips/:id/public : DTO STRUCTURÉ (origin/destination/dates/tripper
 * imbriqués), distinct du Trip plat de la vue owner. Miroir exact du
 * publicDto construit dans getPublicTrip (trip.controller.ts).
 *
 * Seuls les trips PUBLISHED sont servis : les champs garantis par les
 * gates de publication (city, transportMode, departureAt) sont non-nulls.
 */

/* ══ Sous-objets ══════════════════════════════════════════════ */

export const PublicPlaceSchema = z
  .object({
    label: z.string().nullish(),
    placeId: z.string().nullish(),
    city: z.string().meta({ description: "Non-null : requis par le gate de publication" }),
    cityCode: z.string().nullish(),
    region: z.string().nullish(),
    regionCode: z.string().nullish(),
    country: z.string().nullish(),
    countryCode: z.string().nullish(),
    lat: z.number().nullish(),
    lng: z.number().nullish(),
    timezone: z.string().nullish(),
  })
  .meta({ id: "PublicPlace" });

export const PublicTripDatesSchema = z
  .object({
    departureAt: z.iso.datetime().meta({ description: "Non-null : requis par le gate de publication" }),
    arrivalAt: z.iso.datetime().nullish(),
    returnDepartureAt: z.iso.datetime().nullish(),
    returnArrivalAt: z.iso.datetime().nullish(),
    departureDateLocal: z.string().nullish(),
    arrivalDateLocal: z.string().nullish(),
    departureTimeLocal: z.string().nullish(),
    arrivalTimeLocal: z.string().nullish(),
  })
  .meta({ id: "PublicTripDates" });

export const PublicCarrierSchema = z
  .object({
    id: ObjectIdSchema,
    name: z.string().nullish(),
    bio: z.string().nullish(),
    isVerified: z.boolean(),
    isSuperCarrier: z.boolean(),
    /**
     * D141 1A — LE NIVEAU DE RÉPUTATION, SERVI.
     *
     * L'app l'écrivait « Nouveau Voyageur » dès que `ratingsCount` valait 0 —
     * une DÉDUCTION, qui ment pour un Voyageur ayant terminé douze courses
     * dont aucune note n'est encore révélée (le double-aveugle de D53). Le
     * serveur le calcule déjà ; il le sert.
     */
    reputationLevel: z.enum(["NEW", "CONFIRMED", "TOP"]).meta({
      description: "Visible reputation level (D29 ①) — served, never deduced from the absence of ratings (D141)",
    }),
    ratingsAvg: z.number().nullish(),
    ratingsCount: z.number().int(),
    totalTripsPublished: z.number().int(),
    totalParcelsCarried: z.number().int(),
  })
  .meta({ id: "PublicCarrier" });

export const PublicTripperSchema = z
  .object({
    id: ObjectIdSchema,
    publicSlug: z.string().nullish(),
    firstName: z.string().nullish(),
    lastInitial: z.string().meta({ description: "Initiale du nom, '' si absent (privacy)" }),
    avatarUrl: z.string().nullable(),
    memberSince: z.iso.datetime(),
    carrier: PublicCarrierSchema.nullable(),
  })
  .meta({ id: "PublicTripper" });

/* ══ DTO principal ════════════════════════════════════════════ */

export const PublicTripSchema = z
  .object({
    id: ObjectIdSchema,
    status: z.literal("PUBLISHED").meta({ description: "Seuls les trips PUBLISHED sont servis (404 sinon)" }),
    transportMode: TransportModeSchema,
    tripType: TripTypeSchema.nullish(),

    origin: PublicPlaceSchema,
    destination: PublicPlaceSchema,
    dates: PublicTripDatesSchema,

    flightType: FlightTypeSchema.nullish(),
    trainTripType: TrainTripTypeSchema.nullish(),
    carTripFlexibility: CarTripFlexibilitySchema.nullish(),
    flightLayoverCities: z.array(z.string()),
    trainStopCities: z.array(z.string()),
    travelReference: z.string().nullish(),

    acceptedCategories: z.array(ParcelCategorySchema),
    categoryConditions: z.array(CategoryConditionSchema),
    // A28 — moteur PER_KG (D13/D14) : le public voit l'offre complete.
    ...tripPerKgPricingFields,
    reservedKg: z.number().nonnegative().nullish().meta({
      description: "CAP-02 — lets shippers derive remaining capacity client-side",
    }),
    // D232 (3c) — LE NOM EST PUBLIC, LA PRÉCISION NE L'EST PAS. Ces deux
    // tableaux portaient `details`, un texte libre de 120 caractères lisible
    // sans compte et avant toute réservation.
    pickupLocations: z.array(PublicTripLocationPointSchema),
    deliveryLocations: z.array(PublicTripLocationPointSchema),

    handDeliveryOnly: z.boolean(),
    instantBooking: z.boolean(),
    currencyCode: z.string(),
    notes: z.string().nullish(),

    maxSlots: z.number().int().nullable(),
    bookedSlots: z.number().int(),
    remainingSlots: z.number().int().nullable().meta({ description: "max(0, maxSlots - bookedSlots) — null si capacité illimitée" }),

    minPriceCents: z.number().int().nullable(),
    ticketVerified: z.boolean().meta({ description: "true ssi ticketVerificationStatus = VERIFIED" }),

    tripper: PublicTripperSchema,
    publishedAt: z.iso.datetime().nullish(),
    isFavorite: z.boolean().optional().meta({ description: "D46 — true si l'utilisateur connecté a mis ce trajet en favori (isOptionallyAuthenticated)" }),
    // D245 / BLO-07 — ONE-DIRECTIONAL by design: true only when the signed-in
    // reader has blocked this trip's carrier. The reverse direction is never
    // served to anyone (BLO-02), so no client can reveal it.
    blockedByMe: z.boolean().optional().meta({ description: "D245 / BLO-07 — true when the signed-in reader blocked this carrier; the booking gesture disappears and says why. Never the reverse direction (BLO-02)" }),
    viewsCount: z.number().int().optional().meta({ description: "D5 / C-PR6 — vues dédoublonnées par visiteur et par jour (Redis), cette vue comprise ; absent si Redis indisponible" }),
  })
  .meta({ id: "PublicTrip", description: "Vue publique filtrée d'un trip PUBLISHED" });

/* ══ Réponses ═════════════════════════════════════════════════ */

export const PublicTripResponseSchema = z
  .object({
    success: z.literal(true),
    trip: PublicTripSchema,
  })
  .meta({ id: "PublicTripResponse" });

/**
 * 404 renvoyé DIRECTEMENT par le controller (hors error-middleware) :
 * format { success: false, message } ≠ ErrorResponse. Fidèle au réel.
 */
export const PublicNotFoundSchema = z
  .object({
    success: z.literal(false),
    message: z.string().meta({ example: "Trip not found." }),
  })
  .meta({ id: "PublicNotFound", description: "404 de la route publique (court-circuite le middleware d'erreurs)" });
