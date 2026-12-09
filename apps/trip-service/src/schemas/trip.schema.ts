import { z } from "zod";
import { checkBagCapacity } from "../services/pricing-gate";

/* ────────────────────────────────────────────────────────────
 * Zod schemas for Trip CRUD payloads.
 *
 * Validation strategy:
 *   - Zod handles SHAPE (types, enums, lengths, intra-payload rules)
 *   - Zod handles NORMALIZATION (trim, ISO codes uppercase, date coercion)
 *   - Controller handles DB-dependent rules (ownership, status, Stripe…)
 *
 * Convention: enum values are SCREAMING_SNAKE_CASE to match Prisma.
 * The frontend is responsible for mapping its camelCase enums before HTTP.
 *
 * Compatible with Zod v4 (uses "custom" literal and error.issues).
 * ──────────────────────────────────────────────────────────── */

/* ── Reusable enums ─────────────────────────────────── */

export const TransportModeEnum = z.enum(["PLANE", "TRAIN", "CAR"]);
export const TripTypeEnum = z.enum(["ONE_WAY", "ROUND_TRIP"]);
export const FlightTypeEnum = z.enum(["DIRECT", "WITH_LAYOVER"]);
export const TrainTripTypeEnum = z.enum(["DIRECT", "WITH_CONNECTION"]);
export const CarTripFlexibilityEnum = z.enum(["DIRECT", "DETOUR_BY_AGREEMENT"]);

export const ParcelCategoryEnum = z.enum([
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
]);

export const LocationKindEnum = z.enum(["AIRPORT", "TRAIN_STATION", "CITY_AREA"]);
export const LocationFlexibilityEnum = z.enum(["EXACT", "RADIUS", "CITY_WIDE"]);

export const CurrencyCodeEnum = z.enum(["EUR"]); // extendable later

/* ── Reusable helpers ───────────────────────────────── */

const optionalTrimmedString = (max: number) =>
  z.string().trim().max(max).optional().nullable();

// ISO code: trim + uppercase, allow null/empty
import { codePaysAEcrire } from "@packages/country"; // D140 1A
import { MAX_CAPACITY_KG, MIN_CAPACITY_KG } from "@packages/api-contracts"; // R14.1

const isoCodeSchema = z
  .union([z.string(), z.null()])
  .transform((v) => {
    if (v == null) return null;
    const t = v.trim();
    return t.length > 0 ? t.toUpperCase() : null;
  })
  .optional();

// Date or ISO string → Date | null
const optionalDateLike = z
  .union([z.string().min(1), z.date(), z.null()])
  .transform((v) => {
    if (v == null) return null;
    if (v instanceof Date) return v;
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  })
  .optional();

/* ── Trip location point (shared by create + update) ── */

/** D231 (3b) — un lieu principal, un lieu alternatif. Pas trois. */
const MAX_LIEUX_PAR_TYPE = 2;

/**
 * D231 (3b) — deux lieux n'en font qu'un pour l'Expéditeur quand il voit la
 * même chose : la nature, la souplesse, le rayon et la précision écrite.
 *
 * La règle est écrite **deux fois** — ici et dans `exchange-places.ts` côté
 * fronts — et c'est assumé : le serveur ne peut pas importer un module
 * d'application, et *toute limite métier se tient côté serveur*. Une fiche
 * confronte les deux comportements sur le même jeu de cas.
 */
function contientUnDoublonServeur(
  lieux: readonly {
    kind: string;
    flexibility: string;
    radiusKm?: number | null;
    label?: string | null;
    details?: string | null;
  }[]
): boolean {
  const empreinte = (lieu: (typeof lieux)[number]) =>
    [
      lieu.kind,
      lieu.flexibility,
      lieu.radiusKm ?? "",
      // D232 (3c) — le NOM entre dans l'empreinte : deux lieux qui ne diffèrent
      // que par leur nom sont deux lieux différents POUR CELUI QUI LES LIT.
      (lieu.label ?? "").trim().toLocaleLowerCase(),
      (lieu.details ?? "").trim().toLocaleLowerCase(),
    ].join("|");
  const vues = new Set<string>();
  for (const lieu of lieux) {
    const cle = empreinte(lieu);
    if (vues.has(cle)) return true;
    vues.add(cle);
  }
  return false;
}

export const tripLocationPointSchema = z
  .object({
    kind: LocationKindEnum,
    /** D232 (3c) — le NOM du lieu, PUBLIC. Court : c'est un nom, pas une adresse. */
    label: optionalTrimmedString(80),
    /** D232 (3c) — la PRÉCISION, jamais publique (servie à partir d'ACCEPTED). */
    details: optionalTrimmedString(120),
    /** D233 (3d) — le lieu choisi dans Places. Jamais public (voir place-privacy). */
    placeId: optionalTrimmedString(300),
    addressLine: optionalTrimmedString(300),
    city: optionalTrimmedString(150),
    lat: z.number().min(-90).max(90).optional().nullable(),
    lng: z.number().min(-180).max(180).optional().nullable(),
    flexibility: LocationFlexibilityEnum,
    radiusKm: z.number().int().min(1).max(100).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.flexibility === "RADIUS" && (data.radiusKm == null || data.radiusKm <= 0)) {
      ctx.addIssue({
        code: "custom",
        message: "radiusKm is required when flexibility is RADIUS",
        path: ["radiusKm"],
      });
    }
  });

/* ── A28 — moteur PER_KG (D13/D14), miroir des contrats ───── */
export const ParcelFamilyEnum = z.enum([
  "DOCUMENTS_PAPERS",
  "CLOTHES_TEXTILE",
  "FOOD_DRY_SEALED",
  "ELECTRONICS_DEVICES",
  "COSMETICS_CARE",
  "PARTS_TOOLS",
  "TOYS_CHILDCARE",
  "MISC_ACCESSORIES",
]);
export const familyConditionSchema = z
  .object({
    familyKey: ParcelFamilyEnum,
    mode: z.enum(["ACCEPT", "SURCHARGE", "REFUSE"]),
    surchargePct: z.number().int().min(1).max(100).optional().nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.mode === "SURCHARGE" && value.surchargePct == null) {
      ctx.addIssue({
        code: "custom",
        path: ["surchargePct"],
        message: "surchargePct is required when mode is SURCHARGE.",
      });
    }
  });
const perKgPricingFields = {
  pricePerKgCents: z.number().int().positive().optional().nullable(),
  /**
   * **R14.1 — LA BORNE EXISTE ENFIN ICI.** `positive()` acceptait 900 kg quand
   * les deux fronts plafonnaient à 30 : une limite que seuls les fronts
   * connaissent n'est pas une limite. Les bornes viennent du contrat partagé,
   * jamais d'un littéral — *une valeur recopiée est une valeur qui divergera.*
   */
  capacityKg: z.number().min(MIN_CAPACITY_KG).max(MAX_CAPACITY_KG).optional().nullable(),
  checkedBag23PriceCents: z.number().int().positive().optional().nullable(),
  cabinBag12PriceCents: z.number().int().positive().optional().nullable(),
  familyConditions: z.array(familyConditionSchema).max(8).optional().nullable(),
};

export const categoryConditionSchema = z.object({
  category: ParcelCategoryEnum,
  priceAmountCents: z.number().int().min(0).max(100_000_000),
});

/* ── CREATE schema ──────────────────────────────────── */

export const createTripSchema = z
  .object({
    transportMode: TransportModeEnum,
    tripType: TripTypeEnum.optional(),

    // Origin
    originLabel: optionalTrimmedString(200),
    originPlaceId: optionalTrimmedString(150),
    originCity: z.string().trim().min(1).max(150),
    originCityCode: isoCodeSchema,
    originRegion: optionalTrimmedString(150),
    originRegionCode: isoCodeSchema,
    originCountry: optionalTrimmedString(150),
    originCountryCode: isoCodeSchema,
    originLat: z.number().optional().nullable(),
    originLng: z.number().optional().nullable(),
    originTimezone: optionalTrimmedString(50),

    // Destination
    destinationLabel: optionalTrimmedString(200),
    destinationPlaceId: optionalTrimmedString(150),
    destinationCity: z.string().trim().min(1).max(150),
    destinationCityCode: isoCodeSchema,
    destinationRegion: optionalTrimmedString(150),
    destinationRegionCode: isoCodeSchema,
    destinationCountry: optionalTrimmedString(150),
    destinationCountryCode: isoCodeSchema,
    destinationLat: z.number().optional().nullable(),
    destinationLng: z.number().optional().nullable(),
    destinationTimezone: optionalTrimmedString(50),

    // Dates
    departureDateLocal: optionalTrimmedString(20),
    arrivalDateLocal: optionalTrimmedString(20),
    departureTimeLocal: optionalTrimmedString(10),
    arrivalTimeLocal: optionalTrimmedString(10),
    departureAt: optionalDateLike,
    arrivalAt: optionalDateLike,
    returnDepartureAt: optionalDateLike,
    returnArrivalAt: optionalDateLike,

    // Mode-specific
    flightType: FlightTypeEnum.optional().nullable(),
    trainTripType: TrainTripTypeEnum.optional().nullable(),
    carTripFlexibility: CarTripFlexibilityEnum.optional().nullable(),
    flightLayoverCities: z.array(z.string().trim().max(150)).max(10).optional(),
    trainStopCities: z.array(z.string().trim().max(150)).max(10).optional(),
    travelReference: optionalTrimmedString(50),

    // Conditions
    acceptedCategories: z.array(ParcelCategoryEnum).max(20).optional(),
    categoryConditions: z.array(categoryConditionSchema).max(20).optional(),

    // ⭐ NEW : Locations
    pickupLocations: z.array(tripLocationPointSchema).max(MAX_LIEUX_PAR_TYPE).optional(),
    deliveryLocations: z.array(tripLocationPointSchema).max(MAX_LIEUX_PAR_TYPE).optional(),

    handDeliveryOnly: z.boolean().optional(),
    instantBooking: z.boolean().optional(),
    currencyCode: CurrencyCodeEnum.optional(),
    maxSlots: z.number().int().min(1).max(100).optional().nullable(),
    ...perKgPricingFields,
    notes: optionalTrimmedString(2000),

    publish: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    // Cohérence bagage/capacité (RG-B-29) — brouillon compris : une offre
    // impossible ne doit jamais être enregistrée.
    const bagIssue = checkBagCapacity(data);
    if (bagIssue) {
      ctx.addIssue({ code: "custom", message: bagIssue, path: ["capacityKg"] });
    }

    if (data.publish !== true) return;

    // Publish-only validation: locations
    if (!data.pickupLocations || data.pickupLocations.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "At least one pickup location is required to publish.",
        path: ["pickupLocations"],
      });
    }
    if (!data.deliveryLocations || data.deliveryLocations.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "At least one delivery location is required to publish.",
        path: ["deliveryLocations"],
      });
    }

    /**
     * D231 (3b) — DEUX LIEUX IDENTIQUES NE SONT PAS DEUX CHOIX.
     *
     * Un lieu alternatif qui répète le principal donne à l'Expéditeur une liste
     * de deux entrées entre lesquelles rien ne le départage — et il le découvre
     * à la réservation, pas à la publication.
     *
     * La règle est celle des deux fronts (`exchange-places.ts`), appliquée ici
     * parce que **toute limite métier se tient côté serveur** : le front ne fait
     * que la refléter.
     */
    for (const [champ, liste] of [
      ["pickupLocations", data.pickupLocations],
      ["deliveryLocations", data.deliveryLocations],
    ] as const) {
      if (!liste || liste.length < 2) continue;
      if (contientUnDoublonServeur(liste)) {
        ctx.addIssue({
          code: "custom",
          message: "The two exchange places must differ.",
          path: [champ],
        });
      }
    }

    // Publish-only validation: categories — legacy PER_CATEGORY only.
    // A28 : un trajet PER_KG complet (prix + capacité) n'a plus de catégories
    // (la famille D14 remplace la catégorie) — le gate pricing-gate.ts tranche.
    const perKgComplete =
      typeof data.pricePerKgCents === "number" &&
      data.pricePerKgCents > 0 &&
      typeof data.capacityKg === "number" &&
      data.capacityKg > 0;
    if (!perKgComplete && (!data.acceptedCategories || data.acceptedCategories.length === 0)) {
      ctx.addIssue({
        code: "custom",
        message: "At least one accepted category is required to publish.",
        path: ["acceptedCategories"],
      });
    }

    // Publish-only validation: mode-specific subtypes
    if (data.transportMode === "PLANE" && !data.flightType) {
      ctx.addIssue({
        code: "custom",
        message: "Flight type is required for plane trips.",
        path: ["flightType"],
      });
    }
    if (data.transportMode === "TRAIN" && !data.trainTripType) {
      ctx.addIssue({
        code: "custom",
        message: "Train trip type is required for train trips.",
        path: ["trainTripType"],
      });
    }
    if (data.transportMode === "CAR" && !data.carTripFlexibility) {
      ctx.addIssue({
        code: "custom",
        message: "Car trip flexibility is required for car trips.",
        path: ["carTripFlexibility"],
      });
    }

    // Publish-only validation: departure must exist and be in the future
    if (!data.departureAt) {
      ctx.addIssue({
        code: "custom",
        message: "Departure date is required to publish.",
        path: ["departureAt"],
      });
    } else if (data.departureAt.getTime() < Date.now()) {
      ctx.addIssue({
        code: "custom",
        message: "Departure date must be in the future.",
        path: ["departureAt"],
      });
    }
  });

/* ── UPDATE schema ──────────────────────────────────── */

// All fields optional for partial updates.
// DB-dependent publish checks stay in the controller.
export const updateTripSchema = z.object({
  transportMode: TransportModeEnum.optional(),
  tripType: TripTypeEnum.optional(),

  originLabel: optionalTrimmedString(200),
  originPlaceId: optionalTrimmedString(150),
  originCity: z.string().trim().min(1).max(150).optional(),
  originCityCode: isoCodeSchema,
  originRegion: optionalTrimmedString(150),
  originRegionCode: isoCodeSchema,
  originCountry: optionalTrimmedString(150),
  originCountryCode: isoCodeSchema,
  originLat: z.number().optional().nullable(),
  originLng: z.number().optional().nullable(),
  originTimezone: optionalTrimmedString(50),

  destinationLabel: optionalTrimmedString(200),
  destinationPlaceId: optionalTrimmedString(150),
  destinationCity: z.string().trim().min(1).max(150).optional(),
  destinationCityCode: isoCodeSchema,
  destinationRegion: optionalTrimmedString(150),
  destinationRegionCode: isoCodeSchema,
  destinationCountry: optionalTrimmedString(150),
  destinationCountryCode: isoCodeSchema,
  destinationLat: z.number().optional().nullable(),
  destinationLng: z.number().optional().nullable(),
  destinationTimezone: optionalTrimmedString(50),

  departureDateLocal: optionalTrimmedString(20),
  arrivalDateLocal: optionalTrimmedString(20),
  departureTimeLocal: optionalTrimmedString(10),
  arrivalTimeLocal: optionalTrimmedString(10),
  departureAt: optionalDateLike,
  arrivalAt: optionalDateLike,
  returnDepartureAt: optionalDateLike,
  returnArrivalAt: optionalDateLike,

  flightType: FlightTypeEnum.optional().nullable(),
  trainTripType: TrainTripTypeEnum.optional().nullable(),
  carTripFlexibility: CarTripFlexibilityEnum.optional().nullable(),
  flightLayoverCities: z.array(z.string().trim().max(150)).max(10).optional(),
  trainStopCities: z.array(z.string().trim().max(150)).max(10).optional(),
  travelReference: optionalTrimmedString(50),

  acceptedCategories: z.array(ParcelCategoryEnum).max(20).optional(),
  categoryConditions: z.array(categoryConditionSchema).max(20).optional(),

  pickupLocations: z.array(tripLocationPointSchema).max(MAX_LIEUX_PAR_TYPE).optional(),
  deliveryLocations: z.array(tripLocationPointSchema).max(MAX_LIEUX_PAR_TYPE).optional(),

  handDeliveryOnly: z.boolean().optional(),
  instantBooking: z.boolean().optional(),
  currencyCode: CurrencyCodeEnum.optional(),
  maxSlots: z.number().int().min(1).max(100).optional().nullable(),
  ...perKgPricingFields,
  notes: optionalTrimmedString(2000),

  publish: z.boolean().optional(),
});


/* ── D140 1A — LE SERVEUR REMPLIT LE CODE PAYS ───────── */

/**
 * Le client envoyait un nom, un code, ou les deux — et rien ne l'y obligeait.
 * Résultat mesuré sur 45 trajets : 17 n'avaient que le nom, 13 que le code.
 * **Le serveur ne demande plus au client de bien faire : il complète.**
 *
 * Un code présent gagne toujours (il est la source) ; sinon on le DÉDUIT du
 * nom. Un nom inconnu laisse `null` — la porte de publication tranchera, et
 * un brouillon a le droit d'être incomplet.
 *
 * S'applique AUX DEUX schémas : deux endroits qui rempliraient ce champ
 * divergeraient (D110).
 */
/**
 * Ce que la fonction rend : l'entrée, **plus les deux codes qu'elle peut
 * ajouter**.
 *
 * D235 — elle annonçait `T`, c'est-à-dire exactement son entrée, alors que son
 * travail est précisément d'AJOUTER des clés. Sa fiche lisait donc
 * `sortie.originCountryCode` sur un littéral qui ne le porte pas : **cinq
 * erreurs de typage**, invisibles parce que `tsconfig.json` de trip-service ne
 * référençait pas son programme de fiches (voir son en-tête). *La fiche avait
 * raison, c'est la signature qui mentait.*
 */
export type CodesPaysCompletes<T> = T & {
  originCountryCode?: string | null;
  destinationCountryCode?: string | null;
};

export function completerLesCodesPays<T extends Record<string, unknown>>(
  data: T
): CodesPaysCompletes<T> {
  const sortie = { ...data } as Record<string, unknown>;
  for (const cote of ["origin", "destination"] as const) {
    const cleCode = `${cote}CountryCode`;
    const cleNom = `${cote}Country`;
    // Un champ ABSENT du patch n'est pas modifié : on ne réveille pas une
    // colonne que l'appelant n'a pas touchée (règle des mises à jour
    // partielles).
    if (!(cleCode in sortie) && !(cleNom in sortie)) continue;
    const deduit = codePaysAEcrire({
      code: sortie[cleCode] as string | null | undefined,
      nom: sortie[cleNom] as string | null | undefined,
    });
    if (deduit) sortie[cleCode] = deduit;
  }
  return sortie as CodesPaysCompletes<T>;
}

/* ── Inferred types ────────────────────────────────── */

export type CreateTripInput = z.infer<typeof createTripSchema>;
export type UpdateTripInput = z.infer<typeof updateTripSchema>;
export type TripLocationPointInput = z.infer<typeof tripLocationPointSchema>;
export type CategoryConditionInput = z.infer<typeof categoryConditionSchema>;

/* ── Error formatter ───────────────────────────────── */

export function formatZodError(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return "Invalid input.";
  const path = first.path.length > 0 ? `${first.path.join(".")}: ` : "";
  return `${path}${first.message}`;
}
