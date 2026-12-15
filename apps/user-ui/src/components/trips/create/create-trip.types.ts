export type Step = 1 | 2 | 3;

export type TransportMode = "plane" | "train" | "car";
export type TripType = "oneWay" | "roundTrip";

export type FlightType = "direct" | "withLayover";
export type TrainTripType = "direct" | "withConnection";
export type CarTripFlexibility = "direct" | "detourByAgreement";

export type TicketVerificationStatus =
  | "not_submitted"
  | "pending"
  | "verified"
  | "rejected";

export type ParcelCategory =
  | "clothes"
  | "shoes"
  | "fashionAccessories"
  | "otherAccessories"
  | "books"
  | "documents"
  | "smallToys"
  | "phone"
  | "computer"
  | "otherElectronics"
  | "checkedBag23kg"
  | "cabinBag12kg";

/* ── Moteur PER_KG (D13/D14, A28) ─────────────────────────────────────
 * Miroir front de `@packages/api-contracts` trip-pricing.schema.ts :
 * 8 familles de risque FIGÉES (CAT-02) + position du Voyageur par famille.
 * La famille répond à « qu'est-ce que c'est ? » — plus jamais au prix.
 * ──────────────────────────────────────────────────────────────────── */

export type ParcelFamily =
  | "DOCUMENTS_PAPERS"
  | "CLOTHES_TEXTILE"
  | "FOOD_DRY_SEALED"
  | "ELECTRONICS_DEVICES"
  | "COSMETICS_CARE"
  | "PARTS_TOOLS"
  | "TOYS_CHILDCARE"
  | "MISC_ACCESSORIES";

export type FamilyConditionMode = "ACCEPT" | "SURCHARGE" | "REFUSE";

/** État UI d'une famille : le % est conservé même hors mode SURCHARGE
 *  (mémoire du curseur) — seul le mapper décide de l'envoyer. */
export type FamilyConditionDraft = {
  mode: FamilyConditionMode;
  surchargePct: number;
};

/**
 * @deprecated moteur PER_CATEGORY (legacy) — conservé pour l'édition des
 * trajets existants jusqu'à la PR cleanup post-refonte (A28).
 * Simplified: no more handoff/pickup moments at category level.
 * Logistics flexibility is now defined at trip level via TripLocationPoint.
 */
export type CategoryCondition = {
  categoryKey: ParcelCategory;
  priceAmount: number | "";
};

export type TripDocumentDraft = {
  id: string;
  fileId: string;
  url: string;
  name: string;
  size: number;
  mimeType: string;
  thumbnailUrl?: string;
  verificationStatus?: TicketVerificationStatus;
};

/**
 * Snapshot Google Places — données structurées pour un lieu.
 *
 * IMPORTANT: doit rester compatible avec `PlaceDetails` exporté par
 * `@/components/search/CityAutocomplete`. C'est la même structure.
 */
export type PlaceInfo = {
  formattedAddress: string;
  placeId: string;
  lat: number | null;
  lng: number | null;
  streetLine1: string | null;

  // Display text (locale-dependent) — UI uniquement
  city: string | null;
  region: string | null;
  country: string | null;

  // ISO codes (universal) — pour la logique métier
  cityCode: string | null;       // IATA (CDG, JFK) si dispo
  regionCode: string | null;     // ISO 3166-2 (ex: "FR-IDF")
  countryCode: string | null;    // ISO 3166-1 alpha-2 (ex: "FR")

  postalCode: string | null;
};

/* ── Trip location points ─────────────────────────────────────────────
 * The Voyageur defines where the Expéditeur can drop off (PICKUP) and
 * where they can recover the parcel (DELIVERY) for THIS trip.
 *
 * Stored as arrays at Draft level to allow future expansion
 * (multi-city, multi-airport, etc.). The UI presents them as fixed
 * cards (Airport + CityArea, or just CityArea for cars) — disabled
 * cards stay in the array with `enabled: false` for state stability.
 * ──────────────────────────────────────────────────────────────────── */

export type LocationContext = "PICKUP" | "DELIVERY";
export type LocationKind = "AIRPORT" | "TRAIN_STATION" | "CITY_AREA";
export type LocationFlexibility = "EXACT" | "RADIUS" | "CITY_WIDE";

export type TripLocationPoint = {
  id: string;                       // local React key; backend assigns ObjectId
  context: LocationContext;
  kind: LocationKind;
  enabled: boolean;                 // UX state — only enabled ones sent to API
  /** D232 (3c) — le NOM du lieu, PUBLIC : « Gare de Lyon », « Terminal 2E ». */
  label: string;
  /** D232 (3c) — la PRÉCISION, servie aux deux parties à partir d'ACCEPTED. */
  details: string;                  // free text ("devant le Relay", "porte 3")
  /** D233 (3d) — le lieu CHOISI dans Places. Jamais public. */
  placeId: string | null;
  addressLine: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  flexibility: LocationFlexibility;
  radiusKm: number | null;          // only set when flexibility === "RADIUS"
};

export type Draft = {
  transportMode: TransportMode | null;
  tripType: TripType;

  from: string;
  to: string;
  fromPlace: PlaceInfo | null;
  toPlace: PlaceInfo | null;
  departureDate?: Date;
  arrivalDate?: Date;
  departureTime: string;
  arrivalTime: string;

  flightType: FlightType | null;
  trainTripType: TrainTripType | null;
  carTripFlexibility: CarTripFlexibility | null;

  flightLayoverCities: string;
  trainStopCities: string;
  travelReference: string;

  tripDocuments: TripDocumentDraft[];

  /** @deprecated legacy PER_CATEGORY — plus saisi par le formulaire, relu en édition */
  acceptedCategories: ParcelCategory[];
  /** @deprecated legacy PER_CATEGORY */
  categoryConditions: Partial<Record<ParcelCategory, CategoryCondition>>;
  /** @deprecated legacy PER_CATEGORY */
  globalPrice: number | "";
  /** @deprecated legacy PER_CATEGORY */
  useGlobalPrice: boolean;

  // ⭐ Moteur PER_KG (D13) — montants en EUROS côté Draft, cents dans le payload
  pricePerKg: number | "";
  capacityKg: number | "";
  checkedBag23Price: number | "";
  cabinBag12Price: number | "";
  familyConditions: Record<ParcelFamily, FamilyConditionDraft>;

  // NEW — locations per context (Voyageur defines, Expéditeur adapts)
  pickupLocations: TripLocationPoint[];
  deliveryLocations: TripLocationPoint[];

  handDeliveryOnly: boolean;
  instantBooking: boolean;

  ticketVerificationStatus: TicketVerificationStatus;

  currencyCode: "EUR";
  notes: string;
};

export type MobileScreen =
  | null
  | "from"
  | "to"
  | "date"
  | "arrivalDate"
  | "pathType"
  | "categories";

export type CategoryOption = {
  key: ParcelCategory;
  label: string;
};

export type CreateTripCopy = {
  title: string;
  subtitle: string;
  steps: string[];
  back: string;
  continue: string;
  saveDraft: string;
  publish: string;
  emptyValue: string;

  step3Title: string;
  step3Sub: string;

  plane: string;
  train: string;
  car: string;

  from: string;
  to: string;
  date: string;
  arrivalDate: string;
  departureTime: string;
  arrivalTime: string;

  tripPathType: string;
  directFlight: string;
  withLayover: string;
  directTrain: string;
  withConnection: string;
  directTrip: string;
  detourByAgreement: string;

  travelReference: string;

  /**
   * R50.1 — le nom accessible du bouton d'inversion, qui disait `"Swap"` en dur.
   *
   * ⚠️ **Il est RECOPIÉ de `common.actions.swap`**, qui porte déjà les deux
   * langues. C'est la convention de ce tunnel, dont toute la copie vit hors de
   * next-intl (`create-trip.copy.ts`, **120 ternaires `isFr ?`**) — et c'est
   * précisément la dette que R50.1 nomme sans la traiter : *un dictionnaire
   * parallèle n'est pas une traduction, c'est une seconde vérité.*
   */
  swapAriaLabel: string;
  docUpload: string;
  docUploadSub: string;
  /** ANO-WEB-25 — message quand la limite de documents est atteinte. */
  docLimitReached: (n: number) => string;
  docPending: string;

  // ── Pricing PER_KG (D13/D14/D15/D19) ──
  pricePerKg: string;
  capacity: string;
  fairPriceOk: string;
  fairPriceLow: string;
  fairPriceHigh: string;
  priceAnchor: (median: string, low: string, high: string) => string;
  gaugeLow: string;
  /** D227 — les trois zones nommées, leur conséquence, et le geste qui applique. */
  zoneBas: string;
  zoneJuste: string;
  zoneHaut: string;
  adviceBas: string;
  adviceJuste: string;
  adviceHaut: string;
  applyAdvised: (value: string) => string;
  gaugeEstimate: string;
  shipperPays: (kg: number, total: string) => string;
  gaugeMedian: string;
  gaugeHigh: string;
  families: string;
  bags: string;
  /** D228 — le libellé d'une franchise de bagage, choisi par `bagLabelKey`. */
  bagLabel: (key: string) => string;
  prohibitedLink: string;
  // D259 — `prohibitedList` est partie : l'écran compose la liste depuis
  // `lib/ce-qui-ne-voyage-pas.ts` et le dictionnaire `interdits`.
  surchargeInMoney: (amount: string, kg: number) => string;
  bagConsumes: (kg: number) => string;
  netGain: string;
  yourOffer: string;
  whyThisPrice: string;
  factorBase: (v: string, corridor: string) => string;
  zoneLabel: (zone: string) => string;
  domesticLabel: string;
  factorDirectFlight: string;
  factorDepartureSoon: string;
  minParcelPrice: (kg: number) => string;
  priceHint: string;
  capacityHint: string;
  familiesHint: string;
  bagsHint: string;
  familiesAllAccepted: (count: number) => string;
  accepted: string;
  refused: string;
  addSurcharge: string;
  surchargeLabel: string;
  removeSurcharge: string;
  adjust: string;
  add: string;
  bagsNone: string;
  bagsSummary: (n: number) => string;
  bagNeedsCapacity: (kg: number) => string;
  bagEquivalent: (v: string) => string;
  netGainTitle: (kg: number) => string;
  netGainPaid: string;
  optionsAndMessage: string;
  responseWithin24h: string;
  surchargeShort: (pct: number) => string;
  reviewPricing: string;
  perKgUnit: string;
  kgUnit: string;
  availableKg: (kg: number) => string;


  // Locations
  pickupLocations: string;
  pickupLocationsSub: string;
  deliveryLocations: string;
  deliveryLocationsSub: string;
  atAirport: string;
  atTrainStation: string;
  inTheCity: string;
  locationDetailsPlaceholder: string;
  flexibility: string;
  /** D231 (3b) — l'alternatif s'ajoute et se retire. */
  addAlternatePlace: string;
  /** D232 (3c) — deux champs, deux portées, et chacun le DIT. */
  locationLabelPlaceholder: string;
  /** D233 (3d) — l'adresse se choisit. */
  pickAddress: string;
  pickAddressPlaceholder: string;
  pickAddressNoResult: string;
  pickAddressUnavailable: string;
  otherCity: (city: string, expected: string) => string;
  locationLabelScope: string;
  locationDetailsScope: string;
  removePlace: string;
  duplicatePlaces: string;
  flexExact: string;
  /** D230 (3a) — un rayon ne demande plus de clé : il se nomme. */
  flexRadius: (km: number) => string;
  flexCityWide: string;
  locationsCount: (n: number) => string;

  options: string;
  handOnly: string;

  notes: string;
  notesPlaceholder: string;

  reviewMode: string;
  reviewRoute: string;
  reviewSchedule: string;
  /** @deprecated legacy */
  reviewCategoryConditions: string;
  reviewLocations: string;
  reviewDocuments: string;
  edit: string;

  publicPreview: string;
  asSeenByShippers: string;

  almostDone: string;
  almostDoneSub: string;
  stayAndFinish: string;
  leave: string;

  /* ── Panneau de fin (D111) — le retour devient un VRAI second trajet ── */
  publishedTitle: string;
  publishedReturnTitle: string;
  publishedReturnBody: string;
  publishedReturnCta: string;
  publishedTripsCta: string;
};
