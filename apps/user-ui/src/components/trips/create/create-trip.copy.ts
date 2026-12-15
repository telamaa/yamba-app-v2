import type { CategoryOption, CreateTripCopy } from "./create-trip.types";
import { formatParcelKg } from "@/lib/parcel-weight";
import { intlTagFor } from "@/lib/number-format";

export function getCreateTripCopy(isFr: boolean): CreateTripCopy {
  const langue = intlTagFor(isFr ? "fr" : "en");
  return {
    title: isFr ? "Créer un trajet" : "Create a trip",
    subtitle: isFr ? "Tes kilos libres rapportent." : "Your spare kilos pay off.",
    steps: [
      isFr ? "Trajet" : "Trip",
      isFr ? "Conditions" : "Conditions",
      isFr ? "Vérification" : "Review",
    ],
    back: isFr ? "Retour" : "Back",
    continue: isFr ? "Continuer" : "Continue",
    saveDraft: isFr ? "Brouillon" : "Draft",
    publish: isFr ? "Publier le trajet" : "Publish trip",
    emptyValue: isFr ? "À compléter" : "To complete",

    step3Title: isFr ? "Vérification" : "Review",
    step3Sub: isFr ? "Vérifie, puis publie" : "Check, then publish",

    plane: isFr ? "Avion" : "Plane",
    train: isFr ? "Train" : "Train",
    car: isFr ? "Voiture" : "Car",

    from: isFr ? "Départ" : "From",
    to: isFr ? "Destination" : "To",
    date: isFr ? "Date de départ" : "Departure date",
    arrivalDate: isFr ? "Date d'arrivée" : "Arrival date",
    departureTime: isFr ? "Heure de départ" : "Departure time",
    arrivalTime: isFr ? "Heure d'arrivée" : "Arrival time",

    tripPathType: isFr ? "Type de parcours" : "Trip type",
    directFlight: isFr ? "Vol direct" : "Direct flight",
    withLayover: isFr ? "Avec escale" : "With layover",
    directTrain: isFr ? "Direct" : "Direct",
    withConnection: isFr ? "Avec correspondance" : "With connection",
    directTrip: isFr ? "Direct" : "Direct",
    detourByAgreement: isFr ? "Détour possible" : "Detour possible",

    travelReference: isFr ? "Réf. voyage" : "Travel ref.",

    // R50.1 — mot pour mot `common.actions.swap`, dans les deux langues.
    swapAriaLabel: isFr ? "Intervertir départ et destination" : "Swap origin and destination",

    docUpload: isFr ? "Justificatif" : "Proof",
    docUploadSub: isFr ? "Billet, itinéraire..." : "Ticket, itinerary...",
    docLimitReached: (n: number) =>
      isFr
        ? `${n} documents maximum par trajet — retire un document pour en ajouter un autre.`
        : `${n} documents maximum per trip — remove one to add another.`,
    docPending: isFr ? "En attente de vérification" : "Pending verification",

    // ── Pricing PER_KG (D13/D14/D15/D19) ──
    pricePerKg: isFr ? "Ton prix au kilo" : "Your price per kg",
    capacity: isFr ? "Ta capacité" : "Your capacity",
    fairPriceOk: isFr ? "✓ Prix juste" : "✓ Fair price",
    fairPriceLow: isFr ? "↓ Sous le marché — tu laisses de l'argent" : "↓ Below market — you're leaving money",
    fairPriceHigh: isFr ? "↑ Au-dessus — moins de demandes probables" : "↑ Above — fewer requests likely",
    // D123 — les montants arrivent DÉJÀ mis en forme (symbole compris, placé
    // par `Intl`) : une phrase de copie n'écrit plus jamais « € ».
    priceAnchor: (median: string, low: string, high: string) =>
      isFr
        ? `Les trajets similaires partent à ${median} en médiane (fourchette ${low}–${high}).`
        : `Similar trips go for ${median} on median (range ${low}–${high}).`,
    gaugeLow: isFr ? "basse" : "low",
    gaugeMedian: isFr ? "médiane" : "median",
    gaugeHigh: isFr ? "haute" : "high",
    // ── D227 — la zone se NOMME, et elle dit sa conséquence ──
    // Une jauge qui n'informe que par sa teinte n'informe pas la moitié de
    // ses lecteurs : le nom de la zone est toujours écrit.
    zoneBas: isFr ? "En dessous du marché" : "Below market",
    zoneJuste: isFr ? "Dans le marché" : "In the market",
    zoneHaut: isFr ? "Au-dessus du marché" : "Above market",
    adviceBas: isFr
      ? "Prix attractif : tu devrais recevoir plus de demandes."
      : "Attractive price: you should get more requests.",
    adviceJuste: isFr
      ? "Bien placé : c'est le tarif que les Expéditeurs attendent sur ce trajet."
      : "Well placed: this is the rate Shippers expect on this route.",
    adviceHaut: isFr
      ? "Au-dessus du marché : tu risques de recevoir moins de demandes."
      : "Above market: you may get fewer requests.",
    applyAdvised: (value: string) =>
      isFr ? `Appliquer le prix conseillé (${value})` : `Apply the advised price (${value})`,
    gaugeEstimate: isFr ? "Estimation" : "Estimate",
    shipperPays: (kg: number, total: string) =>
      isFr
        ? `Un colis de ${kg} kg coûtera ${total} à l'Expéditeur, commission comprise.`
        : `A ${kg} kg parcel will cost the Shipper ${total}, commission included.`,
    families: isFr ? "Familles de colis" : "Parcel families",
    bags: isFr ? "Bagages entiers — forfait" : "Whole bags — flat rate",
    // D228 — LE MODE CHANGE LES MOTS, PAS L'ÉNUMÉRATION. « Soute » et
    // « cabine » sont le vocabulaire de l'AVION ; les franchises (23 et 12 kg)
    // sont des produits vendus, figés dans le contrat, et elles existent en
    // train comme en voiture. `bagLabelKey` choisit, cette table nomme.
    bagLabel: (key: string) => {
      const mots: Record<string, [string, string]> = {
        "checked.neutral": ["Bagage 23 kg", "23 kg bag"],
        "checked.PLANE": ["Soute (23 kg)", "Hold (23 kg)"],
        "checked.TRAIN": ["Grande valise (23 kg)", "Large suitcase (23 kg)"],
        "checked.CAR": ["Coffre (23 kg)", "Boot (23 kg)"],
        "cabin.neutral": ["Bagage 12 kg", "12 kg bag"],
        "cabin.PLANE": ["Cabine (12 kg)", "Cabin (12 kg)"],
        "cabin.TRAIN": ["Bagage à main (12 kg)", "Hand luggage (12 kg)"],
        "cabin.CAR": ["Habitacle (12 kg)", "Cabin space (12 kg)"],
      };
      const paire = mots[key] ?? mots["checked.neutral"];
      return isFr ? paire[0] : paire[1];
    },
    prohibitedLink: isFr ? "Ce qui est interdit, quoi qu'il arrive" : "What is never allowed",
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
    surchargeInMoney: (amount: string, kg: number) =>
      isFr
        ? `Soit ${amount} de plus pour un colis de ${kg} kg.`
        : `That is ${amount} more for a ${kg} kg parcel.`,
    bagConsumes: (kg: number) =>
      isFr ? `consomme ${kg} kg de ta capacité` : `uses ${kg} kg of your capacity`,
    netGain: isFr ? "Tu gagnes" : "You earn",
    // ── Refonte UX step 2 : accordéons, popovers, familles en mots ──
    yourOffer: isFr ? "Ton offre" : "Your offer",
    whyThisPrice: isFr ? "Pourquoi ce prix ?" : "Why this price?",
    factorBase: (v: string, corridor: string) =>
      isFr ? `Base du corridor${corridor ? ` ${corridor}` : ""} : ${v}` : `Corridor base${corridor ? ` ${corridor}` : ""}: ${v}`,
    domesticLabel: isFr ? "trajet intérieur (même pays)" : "domestic trip (same country)",
    zoneLabel: (zone: string) =>
      ((isFr
        ? { EUROPE: "Europe (UE, Royaume-Uni, Suisse…)", RUSSIA: "Russie", MAGHREB: "Maghreb", WEST_AFRICA: "Afrique de l'Ouest", CENTRAL_AFRICA: "Afrique centrale", EAST_SOUTH_AFRICA: "Afrique de l'Est/australe", MIDDLE_EAST: "Moyen-Orient", SOUTH_ASIA: "Asie du Sud", EAST_ASIA: "Asie de l'Est", SOUTHEAST_ASIA: "Asie du Sud-Est", CENTRAL_ASIA: "Asie centrale", NORTH_AMERICA: "Amérique du Nord", LATAM_CARIBBEAN: "Amérique latine/Caraïbes", DOM_TOM: "DOM-TOM", OCEANIA: "Océanie", UNKNOWN: "zone inconnue" }
        : { EUROPE: "Europe (UE, Royaume-Uni, Suisse…)", RUSSIA: "Russie", MAGHREB: "Maghreb", WEST_AFRICA: "West Africa", CENTRAL_AFRICA: "Central Africa", EAST_SOUTH_AFRICA: "East/Southern Africa", MIDDLE_EAST: "Middle East", SOUTH_ASIA: "South Asia", EAST_ASIA: "East Asia", SOUTHEAST_ASIA: "Southeast Asia", CENTRAL_ASIA: "Central Asia", NORTH_AMERICA: "North America", LATAM_CARIBBEAN: "Latin America/Caribbean", DOM_TOM: "Overseas France", OCEANIA: "Oceania", UNKNOWN: "unknown zone" }
      ) as Record<string, string>)[zone] ?? zone,
    factorDirectFlight: isFr ? "Vol direct" : "Direct flight",
    factorDepartureSoon: isFr ? "Départ imminent (moins de temps pour remplir)" : "Departure soon (less time to fill)",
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
    minParcelPrice: (kg: number) =>
      isFr
        ? `Colis léger (enveloppe, passeport, lunettes…) : aucun envoi ne te rapporte moins de ${formatParcelKg(kg, langue)} kg × ton tarif, quel que soit son poids.`
        : `Light parcel (envelope, passport, glasses…): no shipment earns you less than ${formatParcelKg(kg, langue)} kg × your rate, whatever its weight.`,
    priceHint: isFr
      ? "Un seul prix pour tout le trajet : l'Expéditeur paie poids × prix au kilo. La famille du colis ne change pas ce prix."
      : "One price for the whole trip: the sender pays weight × price per kg. The parcel family never changes it.",
    capacityHint: isFr
      ? "Les kilos sont réservés à chaque demande acceptée. Au pickup, un écart de poids ≤ 10 % est toléré ; au-delà, renégociation ou refus sans pénalité."
      : "Kilos get reserved with each accepted request. At pickup a ≤ 10% weight gap is tolerated; beyond that, renegotiation or refusal without penalty.",
    familiesHint: isFr
      ? "Tout est accepté par défaut. Refuse une famille, ou ajoute un supplément (en %) pour couvrir un risque : casse, valeur, douane."
      : "Everything is accepted by default. Refuse a family, or add a surcharge (%) to cover a risk: breakage, value, customs.",
    bagsHint: isFr
      ? "Tu loues ta franchise complète à un prix forfaitaire, hors logique au kilo. Le bagage consomme sa franchise sur ta capacité."
      : "Rent your full allowance at a flat rate, outside the per-kg logic. The bag consumes its allowance from your capacity.",
    // D228 — « Toutes les familles acceptées » ne dit pas CE QU'ON accepte.
    familiesAllAccepted: (count: number) =>
      isFr
        ? `Tu acceptes les ${count} familles autorisées.`
        : `You accept all ${count} allowed families.`,
    accepted: isFr ? "Accepté" : "Accepted",
    refused: isFr ? "Refusé" : "Refused",
    addSurcharge: isFr ? "Ajouter un supplément" : "Add a surcharge",
    surchargeLabel: isFr ? "Supplément" : "Surcharge",
    removeSurcharge: isFr ? "Retirer le supplément" : "Remove surcharge",
    adjust: isFr ? "Ajuster" : "Adjust",
    add: isFr ? "Ajouter" : "Add",
    bagsNone: isFr ? "Aucun forfait proposé" : "No flat rate offered",
    bagsSummary: (n: number) => (isFr ? `${n} forfait${n > 1 ? "s" : ""} proposé${n > 1 ? "s" : ""}` : `${n} flat rate${n > 1 ? "s" : ""} offered`),
    bagNeedsCapacity: (kg: number) =>
      isFr ? `Monte ta capacité à ${kg} kg pour proposer ce forfait` : `Raise your capacity to ${kg} kg to offer this`,
    bagEquivalent: (v: string) => `≈ ${v}`,
    netGainTitle: (kg: number) => (isFr ? `Si tes ${kg} kg partent` : `If your ${kg} kg get booked`),
    netGainPaid: isFr ? "net, versé à J+4 après livraison" : "net, paid D+4 after delivery",
    optionsAndMessage: isFr ? "Options & message" : "Options & message",
    responseWithin24h: isFr
      ? "Chaque demande passe par ton accord — tu réponds sous 24 h."
      : "Every request needs your approval — you answer within 24 h.",
    surchargeShort: (pct: number) => `+${pct} %`,

    reviewPricing: isFr ? "Prix & capacité" : "Price & capacity",
    perKgUnit: "€/kg",
    kgUnit: "kg",
    availableKg: (kg: number) => (isFr ? `${kg} kg dispo` : `${kg} kg available`),


    // ── Locations ─────────────────────────
    pickupLocations: isFr ? "Lieux de remise" : "Pickup locations",
    pickupLocationsSub: isFr ? "Où on te remet le colis" : "Where the parcel is handed to you",
    deliveryLocations: isFr ? "Lieux de livraison" : "Delivery locations",
    deliveryLocationsSub: isFr ? "Où on le récupère" : "Where it is collected",
    atAirport: isFr ? "À l'aéroport" : "At the airport",
    atTrainStation: isFr ? "À la gare" : "At the train station",
    inTheCity: isFr ? "Dans la ville" : "In the city",
    locationDetailsPlaceholder: isFr
      ? "Précisions (ex. T2E hall départ, café de la gare…)"
      : "Details (e.g. T2E departures hall, café at the station…)",
    flexibility: isFr ? "Flexibilité" : "Flexibility",
    // D231 (3b) — un lieu principal, un lieu alternatif qui s'AJOUTE.
    addAlternatePlace: isFr ? "Ajouter un autre lieu" : "Add another place",
    // D232 (3c) — un champ qui ne dit pas qui le lira est un champ qu'on
    // remplit à l'aveugle. L'ancien texte libre était SERVI DANS L'ANNONCE.
    locationLabelPlaceholder: isFr ? "Nom du lieu — ex. Terminal 2E" : "Place name — e.g. Terminal 2E",
    // D233 (3d) — l'adresse se CHOISIT, via le relais serveur.
    pickAddress: isFr ? "Choisir l'adresse" : "Pick the address",
    pickAddressPlaceholder: isFr
      ? "Gare, aéroport, commerce, adresse…"
      : "Station, airport, shop, address…",
    pickAddressNoResult: isFr ? "Aucun lieu ne correspond." : "No place matches.",
    pickAddressUnavailable: isFr
      ? "La recherche de lieux est indisponible. Tu peux nommer le lieu à la main."
      : "Place search is unavailable. You can name the place by hand.",
    // D233 (3d) — un AVERTISSEMENT, jamais un refus : un aéroport est souvent
    // dans une autre commune que la ville qu'il dessert.
    otherCity: (city: string, expected: string) =>
      isFr
        ? `Ce lieu est à ${city}, et ton trajet passe par ${expected}. C'est peut-être voulu — un aéroport est souvent dans une autre commune.`
        : `This place is in ${city}, and your trip goes through ${expected}. That may be on purpose — an airport is often in another town.`,
    locationLabelScope: isFr
      ? "Visible sur ton annonce, par tout le monde."
      : "Shown on your listing, to everyone.",
    locationDetailsScope: isFr
      ? "Visible seulement une fois la réservation acceptée."
      : "Shown only once the booking is accepted.",
    removePlace: isFr ? "Retirer ce lieu" : "Remove this place",
    duplicatePlaces: isFr
      ? "Tes deux lieux sont les mêmes : choisis-en un autre, ou retire-le."
      : "Your two places are the same: pick another one, or remove it.",
    flexExact: isFr ? "Exact" : "Exact",
    // D230 (3a) — UNE fonction au lieu de quatre clés figées. C'est la cause
    // structurelle de la divergence : ajouter un rayon coûtait une clé ici et
    // rien sur le téléphone, qui avait déjà un libellé paramétré. *Un libellé
    // qui demande une clé par valeur fait diverger les listes qu'il nomme.*
    flexRadius: (km: number) => (isFr ? `Rayon ${km} km` : `${km} km radius`),
    flexCityWide: isFr ? "Ville entière" : "Whole city",
    locationsCount: (n: number) =>
      isFr ? `${n} lieu${n > 1 ? "x" : ""}` : `${n} location${n > 1 ? "s" : ""}`,

    options: isFr ? "Options" : "Options",
    handOnly: isFr ? "Main propre uniquement" : "Hand delivery only",

    notes: isFr ? "Message (optionnel)" : "Note (optional)",
    notesPlaceholder: isFr
      ? "Détails supplémentaires pour les expéditeurs..."
      : "Additional details for senders...",

    reviewMode: isFr ? "Transport" : "Transport",
    reviewRoute: isFr ? "Itinéraire" : "Route",
    reviewSchedule: isFr ? "Dates" : "Dates",
    reviewCategoryConditions: isFr ? "Catégories & prix" : "Categories & pricing",
    reviewLocations: isFr ? "Lieux de remise & livraison" : "Pickup & delivery",
    reviewDocuments: isFr ? "Justificatifs" : "Documents",
    edit: isFr ? "Modifier" : "Edit",

    publicPreview: isFr ? "Aperçu public" : "Public preview",
    asSeenByShippers: isFr
      ? "Tel que vu par les expéditeurs"
      : "As seen by senders",

    almostDone: isFr ? "Tu es presque au bout !" : "You're almost done!",
    almostDoneSub: isFr
      ? "Ton trajet est presque prêt à être publié."
      : "Your trip is almost ready to publish.",
    stayAndFinish: isFr ? "Terminer" : "Finish",
    leave: isFr ? "Quitter" : "Leave",

    publishedTitle: isFr ? "Ton trajet est en ligne" : "Your trip is live",
    publishedReturnTitle: isFr ? "Et le retour ?" : "And the way back?",
    publishedReturnBody: isFr
      ? "Mêmes kilos, mêmes conditions. Il ne reste que les dates."
      : "Same kilos, same conditions. Only the dates are left.",
    publishedReturnCta: isFr ? "Publier le retour" : "Publish the return",
    publishedTripsCta: isFr ? "Voir mes trajets" : "See my trips",
  };
}

export function getCategoryOptions(isFr: boolean): CategoryOption[] {
  return [
    { key: "clothes", label: isFr ? "Vêtements" : "Clothes" },
    { key: "shoes", label: isFr ? "Chaussures" : "Shoes" },
    { key: "fashionAccessories", label: isFr ? "Accessoires de mode" : "Fashion accessories" },
    { key: "otherAccessories", label: isFr ? "Autres accessoires" : "Other accessories" },
    { key: "books", label: isFr ? "Livres" : "Books" },
    { key: "documents", label: isFr ? "Documents" : "Documents" },
    { key: "smallToys", label: isFr ? "Petits jouets" : "Small toys" },
    { key: "phone", label: isFr ? "Téléphone" : "Phone" },
    { key: "computer", label: isFr ? "Ordinateur" : "Computer" },
    { key: "otherElectronics", label: isFr ? "Électronique" : "Electronics" },
    { key: "checkedBag23kg", label: isFr ? "Valise soute 23 kg" : "Checked bag 23 kg" },
    { key: "cabinBag12kg", label: isFr ? "Valise cabine 12 kg" : "Cabin bag 12 kg" },
  ];
}
