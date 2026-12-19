import { DEFAULT_BASE_PER_KG, corridorBasePerKg, haversineKm, type Zone } from "@/lib/pricing-corridors";
import { MAX_CAPACITY_KG, MIN_CAPACITY_KG } from "@packages/api-contracts/trip-capacite"; // R14.1
import {
  prixConseille,
  zoneDuPrix,
  type BornesDeSaisie,
  type Fourchette,
  type ZoneDePrix,
} from "@/lib/price-gauge";
import { bagActive, bagPerKg } from "@/lib/bag-products";
import { manquesDeLieux } from "@/lib/exchange-places";
import type {
  CategoryCondition,
  Draft,
  FamilyConditionDraft,
  ParcelCategory,
  ParcelFamily,
  TransportMode,
  TripLocationPoint,
} from "./create-trip.types";

import type { useTranslations } from "next-intl";

/** Le traducteur d'un espace de noms, tel que `useTranslations` le rend. */
type Translator = ReturnType<typeof useTranslations>;
/* ── Familles de colis (D14 / CAT-02) ──────
 * Liste FIGÉE, miroir de ParcelFamilySchema (api-contracts). L'ordre est
 * celui d'affichage du formulaire (mockup-pricing-yamba.html).
 * ──────────────────────────────────────── */

export type FamilyIconKey =
  | "file-text" | "shirt" | "package" | "smartphone"
  | "sparkles" | "wrench" | "baby" | "shopping-bag";

export type ParcelFamilyOption = {
  key: ParcelFamily;
  icon: FamilyIconKey;
  labelFr: string;
  labelEn: string;
};

/** Icônes Lucide (rendu uniforme iOS/Android/desktop, colorables à la charte)
 *  — jamais d'emoji : rendu OS-dépendant, non thémable. */
export const PARCEL_FAMILIES: ParcelFamilyOption[] = [
  { key: "DOCUMENTS_PAPERS", icon: "file-text", labelFr: "Documents & papiers", labelEn: "Documents & papers" },
  { key: "CLOTHES_TEXTILE", icon: "shirt", labelFr: "Vêtements & textile", labelEn: "Clothes & textile" },
  { key: "FOOD_DRY_SEALED", icon: "package", labelFr: "Alimentaire sec & scellé", labelEn: "Dry sealed food" },
  { key: "ELECTRONICS_DEVICES", icon: "smartphone", labelFr: "Électronique & appareils", labelEn: "Electronics & devices" },
  { key: "COSMETICS_CARE", icon: "sparkles", labelFr: "Cosmétiques & soins", labelEn: "Cosmetics & care" },
  { key: "PARTS_TOOLS", icon: "wrench", labelFr: "Pièces & outillage", labelEn: "Parts & tools" },
  { key: "TOYS_CHILDCARE", icon: "baby", labelFr: "Jouets & puériculture", labelEn: "Toys & childcare" },
  { key: "MISC_ACCESSORIES", icon: "shopping-bag", labelFr: "Accessoires & divers", labelEn: "Accessories & misc." },
];

export const DEFAULT_SURCHARGE_PCT = 20;

export function createDefaultFamilyConditions(): Record<ParcelFamily, FamilyConditionDraft> {
  return Object.fromEntries(
    PARCEL_FAMILIES.map((f) => [f.key, { mode: "ACCEPT", surchargePct: DEFAULT_SURCHARGE_PCT }])
  ) as Record<ParcelFamily, FamilyConditionDraft>;
}

/* ── Bornes des curseurs (mockup) ────────── */

/**
 * D227 (1A) — le plancher passe de 5 à 3 €/kg, sur les DEUX fronts.
 * Mesuré : la médiane d'un corridor domestique européen vaut 3,2 €/kg et son
 * haut de fourchette 3,67, donc aucun prix saisissable n'était « dans le
 * marché » et la jauge ne rendait qu'un seul verdict. L'exemple de référence de
 * `@packages/pricing` (3,50 €/kg, D81) était lui-même interdit par ce champ.
 */
/** D233 (3d) — un lieu neuf n'a pas encore d'adresse choisie. */
const SANS_ADRESSE = { placeId: null, addressLine: null, city: null, lat: null, lng: null } as const;

export const PRICE_PER_KG_RANGE = { min: 3, max: 20, step: 0.5 } as const;
/**
 * **R14.1 — les bornes viennent du CONTRAT, plus d'un littéral.** Elles étaient
 * écrites ici (`{ min: 2, max: 30 }`), dans le téléphone, et **nulle part côté
 * serveur** — qui acceptait donc 900 kg. *Une borne que seuls les fronts
 * connaissent est une convention, pas une borne.*
 */
export const CAPACITY_KG_RANGE = { min: MIN_CAPACITY_KG, max: MAX_CAPACITY_KG, step: 1 } as const;
export const SURCHARGE_PCT_RANGE = { min: 5, max: 50, step: 5 } as const;

/** PRC-04 — un bagage entier consomme sa franchise complète de capacité. */
export const CHECKED_BAG_KG = 23;
export const CABIN_BAG_KG = 12;

/** D13 — tolérance de poids au pickup (paramètre serveur §13, affiché à titre indicatif). */
export const PICKUP_WEIGHT_TOLERANCE_PCT = 10;

/** Capacité proposée par défaut à l'arrivée sur l'étape 2 (mockup : 12 kg). */
export const DEFAULT_CAPACITY_KG = 12;

/* ── Suggestion de prix — D15 V1 déterministe (PRC-05) ──
 * prixSuggéré(€/kg) = base_corridor × modificateurs, EXPLICABLE : chaque
 * modificateur actif est renvoyé dans `factors` (popover « Pourquoi ce
 * prix ? »). V1 : base unique (pas encore de table base_corridor ni de
 * signal SavedRoutes) — le moteur est pur pour être remplacé par un appel
 * serveur sans toucher l'UI (la jauge ne connaît que { low, median, high }).
 *
 * Sens du facteur « délai » : côté OFFRE (le Voyageur), un départ imminent
 * laisse moins de temps pour vendre ses kilos → la suggestion BAISSE.
 * (La prime d'urgence existe côté demande, pas ici.)
 * ──────────────────────────────────────── */

export const PRICE_SUGGESTION_V1 = {
  /** base de repli si le corridor est inconnu — voir lib/pricing-corridors.ts */
  baseCorridorPerKg: DEFAULT_BASE_PER_KG,
  lowPct: 10,
  highPct: 15,
  directFlightMod: 0.05,
  departureWithin3DaysMod: -0.05,
  departureWithin7DaysMod: -0.02,
} as const;

export type PriceFactor = {
  key: "base" | "directFlight" | "departureSoon";
  /** zones du corridor (key = base) */
  corridor?: { fromZone: Zone; toZone: Zone; domestic: boolean };
  /** variation en % appliquée (0 pour la base) */
  pct: number;
  /** valeur de base en €/kg (key = base) */
  value?: number;
};

export type PriceSuggestion = {
  low: number;
  median: number;
  high: number;
  factors: PriceFactor[];
  /**
   * D227 — faux quand AUCUN code pays n'est connu : le chiffre vient de la
   * base de repli, pas d'un corridor. La jauge s'affiche quand même, marquée
   * « Estimation » : *ce qui trompe n'est pas un chiffre de repli, c'est son
   * silence sur sa nature.*
   */
  precise: boolean;
};

/** Arrondi commercial au 0,50 € (les Voyageurs affichent 11,50 — pas 11,47). */
export function roundToHalf(n: number): number {
  return Math.round(n * 2) / 2;
}

export function suggestPricePerKg(
  draft: Pick<Draft, "transportMode" | "flightType" | "departureDate"> &
    Partial<Pick<Draft, "fromPlace" | "toPlace">>
): PriceSuggestion {
  const p = PRICE_SUGGESTION_V1;
  // D15 V1.5 — base PAR CORRIDOR (zone × zone) + distance douce
  const distanceKm = haversineKm(
    draft.fromPlace?.lat, draft.fromPlace?.lng, draft.toPlace?.lat, draft.toPlace?.lng
  );
  const corridor = corridorBasePerKg(draft.fromPlace?.countryCode, draft.toPlace?.countryCode, distanceKm);
  const factors: PriceFactor[] = [
    { key: "base", pct: 0, value: corridor.base, corridor: { fromZone: corridor.fromZone, toZone: corridor.toZone, domestic: corridor.domestic } },
  ];
  let median = corridor.base;

  if (draft.transportMode === "plane" && draft.flightType === "direct") {
    median *= 1 + p.directFlightMod;
    factors.push({ key: "directFlight", pct: p.directFlightMod * 100 });
  }

  if (draft.departureDate) {
    const days =
      (toDateOnly(new Date(draft.departureDate)).getTime() - toDateOnly(new Date()).getTime()) /
      86_400_000;
    const mod = days <= 3 ? p.departureWithin3DaysMod : days <= 7 ? p.departureWithin7DaysMod : 0;
    if (mod !== 0) {
      median *= 1 + mod;
      factors.push({ key: "departureSoon", pct: mod * 100 });
    }
  }

  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    low: round(median * (1 - p.lowPct / 100)),
    median: round(median),
    high: round(median * (1 + p.highPct / 100)),
    factors,
    // **D264 — on TRANSMET la précision, on ne la recalcule pas.**
    // Ce commentaire disait « même règle que le téléphone, mot pour mot » : il
    // disait vrai, et les deux copies étaient fausses de la même façon — le
    // seul code pays, alors que le facteur de distance (±10 %) était sauté en
    // silence faute de coordonnées. *Deux copies d'une règle fausse ne font pas
    // une règle vraie.*
    precise: corridor.precis,
  };
}

/**
 * D227 — LA FOURCHETTE, DANS LA FORME QUE LE MODULE PARTAGÉ ATTEND.
 *
 * `price-gauge.ts` est dupliqué à l'octet près avec le téléphone, donc il
 * n'importe rien et ne connaît ni `PriceSuggestion` ni `Draft` : c'est ICI que
 * l'une se traduit dans l'autre, en un endroit, au lieu de trois appels qui
 * recomposeraient le même objet.
 */
export function fourchetteDe(suggestion: PriceSuggestion): Fourchette {
  return {
    bas: suggestion.low,
    mediane: suggestion.median,
    haut: suggestion.high,
    precis: suggestion.precise,
  };
}

/** Les bornes du champ, dans la forme du module partagé. */
export const BORNES_DE_PRIX: BornesDeSaisie = {
  min: PRICE_PER_KG_RANGE.min,
  max: PRICE_PER_KG_RANGE.max,
  pas: PRICE_PER_KG_RANGE.step,
};

/**
 * Résumé d'une ligne d'accordéon fermée : « Tout accepté » ou la liste des écarts.
 *
 * ⛔ **Elle lisait `isFr ? f.labelFr : f.labelEn`** — une **quatrième copie** du
 * libellé des familles, alors que `search.families.<KEY>` le porte déjà dans
 * les deux langues, et que D102 a prouvé que les listes du site et du téléphone
 * s'accordent **mot pour mot**. *Une source de vérité qu'on n'importe pas est
 * un commentaire* (D110).
 *
 * ⚠️ **Elle reçoit donc ses MOTS, elle ne les choisit pas.** Un seul paramètre,
 * explicite : le libellé d'une famille et le mot « refusé ». La fonction reste
 * **pure** — ce qui est la condition pour que le harnais la charge (A224).
 */
export function summarizeFamilyConditions(
  conditions: Draft["familyConditions"],
  mots: { libelle: (cle: string) => string; refuse: string }
): string | null {
  const parts = PARCEL_FAMILIES.filter((f) => conditions[f.key].mode !== "ACCEPT").map((f) => {
    const c = conditions[f.key];
    const label = mots.libelle(f.key);
    return c.mode === "REFUSE" ? `${label} : ${mots.refuse}` : `${label} : +${c.surchargePct} %`;
  });
  return parts.length === 0 ? null : parts.join(" · ");
}

/**
 * D228 — RG-B-29 et la lecture en €/kg ont déménagé dans `@/lib/bag-products`,
 * dupliqué à l'octet près avec le téléphone. Elles vivaient en DOUBLE
 * (`isBagActive` ici, `forfaitActif` là-bas) : *une règle en deux exemplaires
 * n'est pas une règle, c'est un pari sur le fait qu'on les modifiera ensemble.*
 *
 * Les deux noms restent et délèguent : le champ du site porte `""` et non
 * `null` pour « vide », et c'est ICI que la traduction se fait, en un endroit.
 */
export function isBagActive(price: number | "", bagKg: number, capacityKg: number | ""): boolean {
  return bagActive(price === "" ? null : price, bagKg, capacityKg === "" ? null : capacityKg);
}

/** Un forfait bagage lu en €/kg — pour que le Voyageur voie s'il brade. */
export function bagEquivalentPerKg(price: number | "", kg: number): number | null {
  return bagPerKg(price === "" ? null : price, kg);
}

/**
 * D227 — LE VERDICT EST DEVENU UNE ZONE, et sa règle vit dans le module
 * partagé. Trois mots au lieu de trois : `bas` / `juste` / `haut`, les MÊMES
 * des deux côtés — l'ancien triplet `low` / `ok` / `high` n'existait que
 * côté site, et deux vocabulaires pour une règle finissent par diverger.
 */
export type FairPriceVerdict = ZoneDePrix;

export function getFairPriceVerdict(price: number, s: PriceSuggestion): FairPriceVerdict {
  return zoneDuPrix(price, fourchetteDe(s));
}

/** Le prix à appliquer d'un geste, toujours saisissable dans le champ. */
export function prixConseilleDuCorridor(s: PriceSuggestion): number {
  return prixConseille(fourchetteDe(s), BORNES_DE_PRIX);
}

/* ── Gain net du Voyageur (D16 : son prix = son net) ──
 * Capacité entièrement vendue au €/kg — les forfaits bagages sont hors
 * de cette projection (ils consomment la même capacité).
 * ──────────────────────────────────────── */

export function estimateNetGain(draft: Pick<Draft, "pricePerKg" | "capacityKg">): number {
  const price = typeof draft.pricePerKg === "number" ? draft.pricePerKg : 0;
  const capacity = typeof draft.capacityKg === "number" ? draft.capacityKg : 0;
  if (price <= 0 || capacity <= 0) return 0;
  return Math.round(price * capacity * 100) / 100;
}

/* ── Category groups ─────────────────────── */

export type CategoryGroup = {
  labelFr: string;
  labelEn: string;
  items: ParcelCategory[];
};

export const CATEGORY_GROUPS: CategoryGroup[] = [
  {
    labelFr: "Mode & accessoires",
    labelEn: "Fashion & accessories",
    items: ["clothes", "shoes", "fashionAccessories", "otherAccessories"],
  },
  {
    labelFr: "Tech & électronique",
    labelEn: "Tech & electronics",
    items: ["phone", "computer", "otherElectronics"],
  },
  {
    labelFr: "Autres",
    labelEn: "Other",
    items: ["books", "documents", "smallToys", "checkedBag23kg", "cabinBag12kg"],
  },
];

/* ── Smart defaults ──────────────────────── */

export function getSmartDefaultDepartureDate(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(12, 0, 0, 0);
  return d;
}

export function getSmartDefaultTime(): string {
  const now = new Date();
  const nextHour = now.getHours() + 1;
  return `${String(nextHour % 24).padStart(2, "0")}:00`;
}

/* ── Default conditions per category ─────── */

export function createDefaultCategoryCondition(
  categoryKey: ParcelCategory
): CategoryCondition {
  return {
    categoryKey,
    priceAmount: "",
  };
}

/* ── Default locations per transport mode ─
 *
 * Generates the initial set of pickup/delivery cards when the user picks
 * a transport mode. Disabled cards stay in the array (greyed out in UI)
 * so the user can quickly enable them.
 *
 * Strategy:
 *   - Plane → Airport (enabled, EXACT) + City (disabled, RADIUS 10km)
 *   - Train → Train station (enabled, EXACT) + City (disabled, RADIUS 10km)
 *   - Car   → City only (enabled, RADIUS 10km)
 *
 * The Expéditeur sees only enabled cards in the final trip listing.
 * ──────────────────────────────────────── */

function makeLocId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function getDefaultLocationsForMode(
  mode: TransportMode | null
): { pickupLocations: TripLocationPoint[]; deliveryLocations: TripLocationPoint[] } {
  if (mode === "plane") {
    return {
      pickupLocations: [
        { id: makeLocId(), context: "PICKUP", kind: "AIRPORT", enabled: true, label: "", details: "", ...SANS_ADRESSE, flexibility: "EXACT", radiusKm: null },
        { id: makeLocId(), context: "PICKUP", kind: "CITY_AREA", enabled: false, label: "", details: "", ...SANS_ADRESSE, flexibility: "RADIUS", radiusKm: 10 },
      ],
      deliveryLocations: [
        { id: makeLocId(), context: "DELIVERY", kind: "AIRPORT", enabled: true, label: "", details: "", ...SANS_ADRESSE, flexibility: "EXACT", radiusKm: null },
        { id: makeLocId(), context: "DELIVERY", kind: "CITY_AREA", enabled: false, label: "", details: "", ...SANS_ADRESSE, flexibility: "RADIUS", radiusKm: 10 },
      ],
    };
  }

  if (mode === "train") {
    return {
      pickupLocations: [
        { id: makeLocId(), context: "PICKUP", kind: "TRAIN_STATION", enabled: true, label: "", details: "", ...SANS_ADRESSE, flexibility: "EXACT", radiusKm: null },
        { id: makeLocId(), context: "PICKUP", kind: "CITY_AREA", enabled: false, label: "", details: "", ...SANS_ADRESSE, flexibility: "RADIUS", radiusKm: 10 },
      ],
      deliveryLocations: [
        { id: makeLocId(), context: "DELIVERY", kind: "TRAIN_STATION", enabled: true, label: "", details: "", ...SANS_ADRESSE, flexibility: "EXACT", radiusKm: null },
        { id: makeLocId(), context: "DELIVERY", kind: "CITY_AREA", enabled: false, label: "", details: "", ...SANS_ADRESSE, flexibility: "RADIUS", radiusKm: 10 },
      ],
    };
  }

  if (mode === "car") {
    return {
      pickupLocations: [
        { id: makeLocId(), context: "PICKUP", kind: "CITY_AREA", enabled: true, label: "", details: "", ...SANS_ADRESSE, flexibility: "RADIUS", radiusKm: 10 },
      ],
      deliveryLocations: [
        { id: makeLocId(), context: "DELIVERY", kind: "CITY_AREA", enabled: true, label: "", details: "", ...SANS_ADRESSE, flexibility: "RADIUS", radiusKm: 10 },
      ],
    };
  }

  return { pickupLocations: [], deliveryLocations: [] };
}

/* ── Revenue estimation (legacy PER_CATEGORY) ──
 * @deprecated remplacé par estimateNetGain — supprimé à la PR cleanup A28.
 * ──────────────────────────────────────── */

export function estimateRevenue(
  conditions: Partial<Record<ParcelCategory, CategoryCondition>>
): { min: number; max: number } {
  const prices = Object.values(conditions)
    .map((c) => (c && c.priceAmount !== "" ? Number(c.priceAmount) : 0))
    .filter((p) => p > 0);

  if (prices.length === 0) return { min: 0, max: 0 };

  const min = Math.min(...prices);
  const max = prices.reduce((sum, p) => sum + p, 0) * 3;
  return { min, max };
}

/* ── Date helpers ─────────────────────────── */

function toDateOnly(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isDateInPast(date: Date): boolean {
  const today = toDateOnly(new Date());
  return toDateOnly(date) < today;
}

function isArrivalBeforeDeparture(departure: Date, arrival: Date): boolean {
  return toDateOnly(arrival) < toDateOnly(departure);
}

/* ── Validation ──────────────────────────── */

export type ValidationErrors = Record<string, string>;

/**
 * Les messages de validation de l'assistant (R72 ⑧).
 *
 * ⛔ **Ils vivaient ici en TRENTE ternaires `isFr ? … : …`** — un dictionnaire
 * parallèle, hors du contexte requis `i18n messages (parse + miroir FR/EN)`,
 * qui ne compare que les dictionnaires entre eux. *Trente couples qu'on
 * pouvait faire diverger sans que rien ne le dise.*
 *
 * Ils sont désormais sous `createTrip.validation.*`, extraits **mécaniquement**
 * par l'analyseur TypeScript (D367) : les clés portent **le nom de la
 * propriété**, donc une interversion est impossible par construction — ce qui
 * compte ici, puisque *le harnais ne rend aucun composant* et qu'un
 * `departureDate` ↔ `arrivalDate` interverti serait invisible.
 *
 * ⚠️ **La fonction prend un TRADUCTEUR, pas un booléen.** Un booléen de langue
 * ne répond qu'à « est-ce du français ? », jamais à « laquelle » (R72 ⑤) — et
 * le dépôt a écrit « N langues » dans ses décisions de recette.
 */
export function getValidationErrors(t: Translator) {
  return {
    transportMode: t("validation.transportMode"),
    flightType: t("validation.flightType"),
    trainTripType: t("validation.trainTripType"),
    carTripFlexibility: t("validation.carTripFlexibility"),
    from: t("validation.from"),
    to: t("validation.to"),
    fromPlace: t("validation.fromPlace"),
    toPlace: t("validation.toPlace"),
    departureDate: t("validation.departureDate"),
    departureDatePast: t("validation.departureDatePast"),
    arrivalDate: t("validation.arrivalDate"),
    arrivalDateBeforeDeparture: t("validation.arrivalDateBeforeDeparture"),
    departureTime: t("validation.departureTime"),
    arrivalTime: t("validation.arrivalTime"),
    flightLayoverCities: t("validation.flightLayoverCities"),
    trainStopCities: t("validation.trainStopCities"),
    categories: t("validation.categories"),
    pricePerKgRequired: t("validation.pricePerKgRequired"),
    pricePerKgZero: t("validation.pricePerKgZero"),
    capacityRequired: t("validation.capacityRequired"),
    capacityZero: t("validation.capacityZero"),
    surchargeInvalid: t("validation.surchargeInvalid"),
    bagPriceZero: t("validation.bagPriceZero"),
    bagNeedsCapacity: (kg: number) => t("validation.bagNeedsCapacity", { kg }),
    priceZero: t("validation.priceZero"),
    priceEmpty: t("validation.priceEmpty"),
    // D231 (3b) — « Active au moins 1 lieu » décrivait l'INTERRUPTEUR, qui
    // n'existe plus. Un message d'erreur qui nomme un contrôle disparu envoie
    // chercher ce qu'on ne trouvera pas.
    pickupLocationRequired: t("validation.pickupLocationRequired"),
    deliveryLocationRequired: t("validation.deliveryLocationRequired"),
    // ⚠️ **Celle-ci lit la clé RACINE, parce qu'elle existait déjà** : R72 ③
    // l'avait migrée, et mon extraction allait en écrire une seconde copie **dans
    // le même dictionnaire**. *Avant d'ajouter une clé, on cherche la phrase.*
    duplicatePlaces: t("duplicatePlaces"),
    locationDetailsEmpty: t("validation.locationDetailsEmpty"),
  };
}

export function validateStep1(draft: Draft, t: Translator): ValidationErrors {
  const msgs = getValidationErrors(t);
  const errors: ValidationErrors = {};

  if (!draft.transportMode) errors.transportMode = msgs.transportMode;

  if (!draft.from) {
    errors.from = msgs.from;
  } else if (!draft.fromPlace) {
    errors.from = msgs.fromPlace;
  }

  if (!draft.to) {
    errors.to = msgs.to;
  } else if (!draft.toPlace) {
    errors.to = msgs.toPlace;
  }

  if (!draft.departureDate) {
    errors.departureDate = msgs.departureDate;
  } else if (isDateInPast(draft.departureDate)) {
    errors.departureDate = msgs.departureDatePast;
  }

  if (!draft.arrivalDate) {
    errors.arrivalDate = msgs.arrivalDate;
  } else if (
    draft.departureDate &&
    isArrivalBeforeDeparture(draft.departureDate, draft.arrivalDate)
  ) {
    errors.arrivalDate = msgs.arrivalDateBeforeDeparture;
  }

  if (!draft.departureTime) errors.departureTime = msgs.departureTime;
  if (!draft.arrivalTime) errors.arrivalTime = msgs.arrivalTime;

  if (draft.transportMode === "plane" && !draft.flightType)
    errors.flightType = msgs.flightType;
  if (draft.transportMode === "train" && !draft.trainTripType)
    errors.trainTripType = msgs.trainTripType;
  if (draft.transportMode === "car" && !draft.carTripFlexibility)
    errors.carTripFlexibility = msgs.carTripFlexibility;

  if (
    draft.transportMode === "plane" &&
    draft.flightType === "withLayover" &&
    !draft.flightLayoverCities.trim()
  ) {
    errors.flightLayoverCities = msgs.flightLayoverCities;
  }
  if (
    draft.transportMode === "train" &&
    draft.trainTripType === "withConnection" &&
    !draft.trainStopCities.trim()
  ) {
    errors.trainStopCities = msgs.trainStopCities;
  }

  return errors;
}

export function validateStep2(draft: Draft, t: Translator): ValidationErrors {
  const msgs = getValidationErrors(t);
  const errors: ValidationErrors = {};

  // ⭐ Moteur PER_KG (D13) — prix ET capacité (le gate A28 exige les deux)
  if (draft.pricePerKg === "") {
    errors.pricePerKg = msgs.pricePerKgRequired;
  } else if (Number(draft.pricePerKg) <= 0) {
    errors.pricePerKg = msgs.pricePerKgZero;
  }

  if (draft.capacityKg === "") {
    errors.capacityKg = msgs.capacityRequired;
  } else if (Number(draft.capacityKg) <= 0) {
    errors.capacityKg = msgs.capacityZero;
  }

  // Familles (D14) — une surcharge doit être un % valide (miroir superRefine contrat)
  for (const family of PARCEL_FAMILIES) {
    const c = draft.familyConditions[family.key];
    if (c?.mode === "SURCHARGE" && (!Number.isInteger(c.surchargePct) || c.surchargePct < 1 || c.surchargePct > 100)) {
      errors[`family_${family.key}`] = msgs.surchargeInvalid;
    }
  }

  // Bagages entiers (PRC-04) — optionnels, > 0 s'ils sont proposés.
  // Capacité insuffisante (RG-B-29) = forfait SUSPENDU (ni affiché ni envoyé,
  // cf. isBagActive + mapper) — pas une erreur bloquante ; le serveur garde
  // son verrou en dernier rempart.
  if (draft.checkedBag23Price !== "" && Number(draft.checkedBag23Price) <= 0) {
    errors.checkedBag23Price = msgs.bagPriceZero;
  }
  if (draft.cabinBag12Price !== "" && Number(draft.cabinBag12Price) <= 0) {
    errors.cabinBag12Price = msgs.bagPriceZero;
  }

  /**
   * Locations — D231 (3b) : au moins un lieu par bloc, et **jamais deux fois le
   * même**. La règle vient du module partagé, donc les deux fronts refusent le
   * même doublon — et le serveur le refuse aussi, parce que *toute limite
   * métier se tient côté serveur et le front ne fait que la refléter.*
   */
  const enBrouillon = (liste: Draft["pickupLocations"]) =>
    liste.map((l) => ({
      kind: l.kind,
      flexibility: l.flexibility,
      radiusKm: l.radiusKm,
      details: l.details,
      actif: l.enabled,
    }));
  for (const manque of manquesDeLieux({
    remise: enBrouillon(draft.pickupLocations),
    livraison: enBrouillon(draft.deliveryLocations),
  })) {
    if (manque === "lieuRemise") errors.pickupLocations = msgs.pickupLocationRequired;
    if (manque === "lieuLivraison") errors.deliveryLocations = msgs.deliveryLocationRequired;
    if (manque === "doublonRemise") errors.pickupLocations = msgs.duplicatePlaces;
    if (manque === "doublonLivraison") errors.deliveryLocations = msgs.duplicatePlaces;
  }

  return errors;
}

export function canContinueStep(step: number, draft: Draft, t: Translator): boolean {
  if (step === 1) return Object.keys(validateStep1(draft, t)).length === 0;
  if (step === 2) return Object.keys(validateStep2(draft, t)).length === 0;
  return true;
}
