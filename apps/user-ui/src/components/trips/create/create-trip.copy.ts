import type { useTranslations } from "next-intl";

import type { CategoryOption, CreateTripCopy } from "./create-trip.types";

/**
 * R72 ③ — LES 147 TERNAIRES `isFr` SONT DEVENUS DEUX DICTIONNAIRES.
 * =================================================================
 * **Pourquoi ce fichier existe encore.** `CreateTripCopy` est passé comme
 * **prop** à une dizaine de composants de l'assistant ; les faire tous appeler
 * `useTranslations` (le patron de R68) aurait réécrit leurs signatures. Ce
 * module construit donc le MÊME objet, à partir d'un traducteur reçu — *on
 * déplace la source des mots, pas la forme de l'écran.*
 *
 * ⛔ **Et il ne lit toujours PAS les dictionnaires lui-même** : `messages/` est
 * hors du programme TypeScript du site (TS6307), et l'y faire entrer
 * élargirait le programme à 66 fichiers de traduction. *On déplace la ligne,
 * pas la frontière* (D259) — le `t` vient de l'écran, comme avant le `isFr`.
 *
 * ── CE QUE LA MIGRATION A FAIT GAGNER, ET ÇA SE MESURE ──────────────────────
 * Le contexte **REQUIS** `i18n messages (parse + miroir FR/EN)` compare les
 * dictionnaires entre eux. Ces **168 messages** y entrent : avant, les deux
 * langues vivaient dans un ternaire que **rien ne confrontait**.
 */
type Traducteur = ReturnType<typeof useTranslations>;

/** Les clés de la table des bagages, pour ne jamais demander un message absent. */
const BAGS = new Set([
  "checked.neutral", "checked.PLANE", "checked.TRAIN", "checked.CAR",
  "cabin.neutral", "cabin.PLANE", "cabin.TRAIN", "cabin.CAR",
]);

/** Les zones connues : une zone inconnue rend son propre code, comme avant. */
const ZONES = new Set([
  "EUROPE", "RUSSIA", "MAGHREB", "WEST_AFRICA", "CENTRAL_AFRICA", "EAST_SOUTH_AFRICA",
  "MIDDLE_EAST", "SOUTH_ASIA", "EAST_ASIA", "SOUTHEAST_ASIA", "CENTRAL_ASIA",
  "NORTH_AMERICA", "LATAM_CARIBBEAN", "DOM_TOM", "OCEANIA", "UNKNOWN",
]);

/**
 * ⛔ **Le second paramètre `langue` a été RETIRÉ en cours de lot.** Il n'existait
 * que pour `formatParcelKg` ; une fois la mise en forme passée dans le gabarit
 * (`{kg, number}`), il ne décidait plus rien. *Un paramètre qui ne décide rien
 * laisse croire qu'il décide* — même famille que le `weightKg ?? 2` de D99 3C,
 * un contrôle qui affiche une valeur qu'il n'applique pas.
 */
export function buildCreateTripCopy(t: Traducteur): CreateTripCopy {
  return {
    title: t("title"),
    subtitle: t("subtitle"),
    steps: [
      t("steps.trip"),
      t("steps.conditions"),
      t("steps.review"),
    ],
    back: t("back"),
    continue: t("continue"),
    saveDraft: t("saveDraft"),
    publish: t("publish"),
    emptyValue: t("emptyValue"),

    step3Title: t("step3Title"),
    step3Sub: t("step3Sub"),

    plane: t("plane"),
    train: t("train"),
    car: t("car"),

    from: t("from"),
    to: t("to"),
    date: t("date"),
    arrivalDate: t("arrivalDate"),
    departureTime: t("departureTime"),
    arrivalTime: t("arrivalTime"),

    tripPathType: t("tripPathType"),
    directFlight: t("directFlight"),
    withLayover: t("withLayover"),
    directTrain: t("directTrain"),
    withConnection: t("withConnection"),
    directTrip: t("directTrip"),
    detourByAgreement: t("detourByAgreement"),

    travelReference: t("travelReference"),

    // R50.1 — mot pour mot `common.actions.swap`, dans les deux langues.
    swapAriaLabel: t("swapAriaLabel"),

    docUpload: t("docUpload"),
    docUploadSub: t("docUploadSub"),
    docLimitReached: (n: number) => t("docLimitReached", { n }),
    docPending: t("docPending"),

    // ── Pricing PER_KG (D13/D14/D15/D19) ──
    pricePerKg: t("pricePerKg"),
    capacity: t("capacity"),
    fairPriceOk: t("fairPriceOk"),
    fairPriceLow: t("fairPriceLow"),
    fairPriceHigh: t("fairPriceHigh"),
    // D123 — les montants arrivent DÉJÀ mis en forme (symbole compris, placé
    // par `Intl`) : une phrase de copie n'écrit plus jamais « € ».
    priceAnchor: (median: string, low: string, high: string) => t("priceAnchor", { median, low, high }),
    gaugeLow: t("gaugeLow"),
    gaugeMedian: t("gaugeMedian"),
    gaugeHigh: t("gaugeHigh"),
    // ── D227 — la zone se NOMME, et elle dit sa conséquence ──
    // Une jauge qui n'informe que par sa teinte n'informe pas la moitié de
    // ses lecteurs : le nom de la zone est toujours écrit.
    zoneBas: t("zoneBas"),
    zoneJuste: t("zoneJuste"),
    zoneHaut: t("zoneHaut"),
    adviceBas: t("adviceBas"),
    adviceJuste: t("adviceJuste"),
    adviceHaut: t("adviceHaut"),
    applyAdvised: (value: string) => t("applyAdvised", { value }),
    gaugeEstimate: t("gaugeEstimate"),
    shipperPays: (kg: number, total: string) => t("shipperPays", { kg, total }),
    families: t("families"),
    bags: t("bags"),
    // D228 — LE MODE CHANGE LES MOTS, PAS L'ÉNUMÉRATION. « Soute » et
    // « cabine » sont le vocabulaire de l'AVION ; les franchises (23 et 12 kg)
    // sont des produits vendus, figés dans le contrat, et elles existent en
    // train comme en voiture. `bagLabelKey` choisit, cette table nomme.
    bagLabel: (key: string) => t(`bagLabels.${BAGS.has(key) ? key.replace(".", "-") : "checked-neutral"}`),
    prohibitedLink: t("prohibitedLink"),
    // **D259 — `prohibitedList` est SUPPRIMÉE d'ici.** C'était la neuvième
    // écriture de cette liste, et la seule qu'aucune recherche d'i18n ne
    // voyait : elle vivait dans un fichier de `copy`, pas dans un
    // dictionnaire. L'écran la compose maintenant depuis
    // `lib/ce-qui-ne-voyage-pas.ts`, comme les cinq autres.
    //
    // Elle n'a PAS été recomposée ici : ce fichier ne peut pas lire les
    // dictionnaires (`messages/` est hors du programme TypeScript du site,
    // TS6307), et l'y faire entrer pour une ligne élargirait le programme à
    // 66 fichiers de traduction. *On déplace la ligne, pas la frontière.*
    surchargeInMoney: (amount: string, kg: number) => t("surchargeInMoney", { amount, kg }),
    bagConsumes: (kg: number) => t("bagConsumes", { kg }),
    netGain: t("netGain"),
    // ── Refonte UX step 2 : accordéons, popovers, familles en mots ──
    yourOffer: t("yourOffer"),
    whyThisPrice: t("whyThisPrice"),
    factorBase: (v: string, corridor: string) =>
      corridor ? t("factorBaseCorridor", { v, corridor }) : t("factorBase", { v }),
    domesticLabel: t("domesticLabel"),
    zoneLabel: (zone: string) => (ZONES.has(zone) ? t(`zones.${zone}`) : zone),
    factorDirectFlight: t("factorDirectFlight"),
    factorDepartureSoon: t("factorDepartureSoon"),
    // D81 — le plancher est en KILOS : « moins de X € » n'était vrai que sur un
    // corridor. Ce qui est vrai partout, c'est le poids facturé minimum, qui se
    // multiplie par TON tarif.
    //
    // D108, SEPTIÈME occurrence du motif, trouvée par le harnais le 28/11/2026 :
    // le plancher vaut 2,3 — un DÉCIMAL — et `${kg}` le rendait « 2.3 kg » en
    // plein français, pendant que les deux autres surfaces qui l'affichent
    // (`SearchFiltersSidebar`, `OfferCard`) passent par un gabarit next-intl et
    // écrivaient « 2,3 kg ». Le balayage de D108 ne l'a pas vu parce qu'il
    // cherchait les FORMES qu'il connaissait (`toFixed`, `.replace('.', ',')`)
    // et non l'USAGE : un nombre posé dans une phrase visible. Et la bonne
    // version existait déjà, à trois fichiers d'ici (`formatParcelKg`, D101 5A,
    // déjà dupliquée octet pour octet et déjà sous fiche) — la première question
    // n'est pas « comment » mais « où est-ce déjà corrigé ? ».
    //
    // ⛔ ET LE PREMIER JET DE CETTE MIGRATION A MIS LE REMÈDE AU MAUVAIS ENDROIT.
    // Il appelait `formatParcelKg(kg, langue)` et posait la chaîne obtenue dans un
    // gabarit `{kg}` NU — correct à l'écran, et fautif en doctrine : la règle de
    // D108 n'est pas « mettre le poids en forme », c'est « le gabarit ANNONCE un
    // nombre » (`{kg, number}`), pour que la mise en forme soit la même partout
    // sans que personne ait à y penser. La garde des deux fronts
    // (`apps/mobile/src/lib/nombres-dans-la-langue.spec.ts`) a rougi sur les SEPT
    // clés concernées — *une règle écrite dans un balayage protège le front d'en
    // face, y compris contre celui qui l'a écrite.*
    minParcelPrice: (kg: number) => t("minParcelPrice", { kg }),
    priceHint: t("priceHint"),
    capacityHint: t("capacityHint"),
    familiesHint: t("familiesHint"),
    bagsHint: t("bagsHint"),
    // D228 — « Toutes les familles acceptées » ne dit pas CE QU'ON accepte.
    familiesAllAccepted: (count: number) => t("familiesAllAccepted", { count }),
    accepted: t("accepted"),
    refused: t("refused"),
    addSurcharge: t("addSurcharge"),
    surchargeLabel: t("surchargeLabel"),
    removeSurcharge: t("removeSurcharge"),
    adjust: t("adjust"),
    add: t("add"),
    bagsNone: t("bagsNone"),
    bagsSummary: (n: number) => t("bagsSummary", { n }),
    bagNeedsCapacity: (kg: number) => t("bagNeedsCapacity", { kg }),
    bagEquivalent: (v: string) => `≈ ${v}`,
    netGainTitle: (kg: number) => t("netGainTitle", { kg }),
    netGainPaid: t("netGainPaid"),
    optionsAndMessage: t("optionsAndMessage"),
    responseWithin24h: t("responseWithin24h"),
    // ⛔ Trouvé en corrigeant le précédent : celui-ci ne passait pas du tout par
    // le dictionnaire, et l'espace avant « % » est une convention FRANÇAISE que
    // l'anglais n'a pas (« +15 % » contre « +15% »). Un gabarit par langue le dit.
    surchargeShort: (pct: number) => t("surchargeShort", { pct }),

    reviewPricing: t("reviewPricing"),
    perKgUnit: "€/kg",
    kgUnit: "kg",
    availableKg: (kg: number) => t("availableKg", { kg }),


    // ── Locations ─────────────────────────
    pickupLocations: t("pickupLocations"),
    pickupLocationsSub: t("pickupLocationsSub"),
    deliveryLocations: t("deliveryLocations"),
    deliveryLocationsSub: t("deliveryLocationsSub"),
    atAirport: t("atAirport"),
    atTrainStation: t("atTrainStation"),
    inTheCity: t("inTheCity"),
    locationDetailsPlaceholder: t("locationDetailsPlaceholder"),
    flexibility: t("flexibility"),
    // D231 (3b) — un lieu principal, un lieu alternatif qui s'AJOUTE.
    addAlternatePlace: t("addAlternatePlace"),
    // D232 (3c) — un champ qui ne dit pas qui le lira est un champ qu'on
    // remplit à l'aveugle. L'ancien texte libre était SERVI DANS L'ANNONCE.
    locationLabelPlaceholder: t("locationLabelPlaceholder"),
    // D233 (3d) — l'adresse se CHOISIT, via le relais serveur.
    pickAddress: t("pickAddress"),
    pickAddressPlaceholder: t("pickAddressPlaceholder"),
    pickAddressNoResult: t("pickAddressNoResult"),
    pickAddressUnavailable: t("pickAddressUnavailable"),
    // D233 (3d) — un AVERTISSEMENT, jamais un refus : un aéroport est souvent
    // dans une autre commune que la ville qu'il dessert.
    otherCity: (city: string, expected: string) => t("otherCity", { city, expected }),
    locationLabelScope: t("locationLabelScope"),
    locationDetailsScope: t("locationDetailsScope"),
    removePlace: t("removePlace"),
    duplicatePlaces: t("duplicatePlaces"),
    flexExact: t("flexExact"),
    // D230 (3a) — UNE fonction au lieu de quatre clés figées. C'est la cause
    // structurelle de la divergence : ajouter un rayon coûtait une clé ici et
    // rien sur le téléphone, qui avait déjà un libellé paramétré. *Un libellé
    // qui demande une clé par valeur fait diverger les listes qu'il nomme.*
    flexRadius: (km: number) => t("flexRadius", { km }),
    flexCityWide: t("flexCityWide"),
    locationsCount: (n: number) => t("locationsCount", { n }),

    options: t("options"),
    handOnly: t("handOnly"),

    notes: t("notes"),
    notesPlaceholder: t("notesPlaceholder"),

    reviewMode: t("reviewMode"),
    reviewRoute: t("reviewRoute"),
    reviewSchedule: t("reviewSchedule"),
    reviewCategoryConditions: t("reviewCategoryConditions"),
    reviewLocations: t("reviewLocations"),
    reviewDocuments: t("reviewDocuments"),
    edit: t("edit"),

    publicPreview: t("publicPreview"),
    asSeenByShippers: t("asSeenByShippers"),

    almostDone: t("almostDone"),
    almostDoneSub: t("almostDoneSub"),
    stayAndFinish: t("stayAndFinish"),
    leave: t("leave"),

    publishedTitle: t("publishedTitle"),
    publishedReturnTitle: t("publishedReturnTitle"),
    publishedReturnBody: t("publishedReturnBody"),
    publishedReturnCta: t("publishedReturnCta"),
    publishedTripsCta: t("publishedTripsCta"),
  };
}

export function getCategoryOptions(t: Traducteur): CategoryOption[] {
  return [
    { key: "clothes", label: t(`categories.clothes`) },
    { key: "shoes", label: t(`categories.shoes`) },
    { key: "fashionAccessories", label: t(`categories.fashionAccessories`) },
    { key: "otherAccessories", label: t(`categories.otherAccessories`) },
    { key: "books", label: t(`categories.books`) },
    { key: "documents", label: t(`categories.documents`) },
    { key: "smallToys", label: t(`categories.smallToys`) },
    { key: "phone", label: t(`categories.phone`) },
    { key: "computer", label: t(`categories.computer`) },
    { key: "otherElectronics", label: t(`categories.otherElectronics`) },
    { key: "checkedBag23kg", label: t(`categories.checkedBag23kg`) },
    { key: "cabinBag12kg", label: t(`categories.cabinBag12kg`) },
  ];
}
