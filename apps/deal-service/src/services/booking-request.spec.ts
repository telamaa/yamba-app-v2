/**
 * booking-request.spec.ts — la naissance du deal, règle par règle (B2)
 */
import { QuoteError } from "@packages/pricing";
import { LEGAL_VERSIONS } from "@packages/legal/versions"; // R41.6 ③ (D343)
import {
  ACCEPTANCE_WINDOW_HOURS,
  BookingRequestError,
  FAMILY_DEFAULT_CATEGORY,
  assertQuoteMatches,
  buildBookingSnapshots,
  buildQuoteInput,
  capacityReservationWhere,
  checkCapacity,
  checkProtectionOfferte,
  checkTripBookable,
  kgToReserve,
  quoteForTrip,
  remainingKg,
  resolveFamilySurcharge,
  type TripForBooking,
} from "./booking-request";
import {
  CreateBookingRequestSchema,
  PROTECTION_TIERS_SOUSCRIPTIBLES,
  ProtectionTierSchema,
  protectionSouscriptible,
  type CreateBookingRequest,
} from "@packages/api-contracts";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const NOW = new Date("2026-09-01T10:00:00.000Z");

const trip = (over: Partial<TripForBooking> = {}): TripForBooking => ({
  id: "64b000000000000000000001",
  userId: "64b000000000000000000010",
  status: "PUBLISHED",
  isDeleted: false,
  departureAt: new Date("2026-09-10T08:00:00.000Z"),
  originCity: "Paris",
  originCountryCode: "FR",
  originTimezone: "Europe/Paris",
  destinationCity: "Brazzaville",
  destinationCountryCode: "CG",
  destinationTimezone: "Africa/Brazzaville",
  transportMode: "PLANE",
  pricePerKgCents: 1200,
  checkedBag23PriceCents: 18000,
  cabinBag12PriceCents: null,
  capacityKg: 20,
  reservedKg: 5,
  familyConditions: [
    { familyKey: "ELECTRONICS_DEVICES", mode: "SURCHARGE", surchargePct: 20 },
    { familyKey: "FOOD_DRY_SEALED", mode: "REFUSE", surchargePct: null },
  ],
  ...over,
});

const input = (over: Partial<CreateBookingRequest> = {}): CreateBookingRequest => ({
  tripId: "64b000000000000000000001",
  paymentIntentId: "pi_fake_1",
  product: "PARCEL",
  family: "CLOTHES_TEXTILE",
  sizeClass: "M",
  weightKg: 2,
  protection: "BASIC",
  expectedTotalCents: 0,
  description: "Vêtements enfants, sac fermé",
  declaredValueCents: 12000,
  photoUrls: [],
  recipient: { firstName: "Aminata", lastName: "N.", phoneE164: "+242061234567", email: "a@x.io" },
  pickupPlace: { kind: "AIRPORT", details: "CDG T2" },
  deliveryPlace: null,
  // R41.6 ③ (D343) — les deux booléens `literal(true)` ont été REMPLACÉS par les
  // trois versions acceptées. Jest restait vert (une propriété en trop ne gêne
  // aucune fonction pure) ; `TypeScript (fiches de test)` l'a dit — *le seul des
  // neuf contrôles qui voie un `.spec.ts`.*
  acceptedLegalVersions: {
    salesTerms: LEGAL_VERSIONS.sales_terms,
    transportContract: LEGAL_VERSIONS.transport_contract,
    shipperCharter: LEGAL_VERSIONS.shipper_charter,
  },
  ...over,
});

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof BookingRequestError ? e.code : `not-a-booking-error:${String(e)}`;
  }
  return "no-error";
};

describe("resolveFamilySurcharge (CAT-03)", () => {
  it("famille sans condition → 0 %", () => {
    expect(resolveFamilySurcharge(trip(), "CLOTHES_TEXTILE")).toBe(0);
  });
  it("SURCHARGE → le pourcentage du Voyageur", () => {
    expect(resolveFamilySurcharge(trip(), "ELECTRONICS_DEVICES")).toBe(20);
  });
  it("REFUSE → FAMILY_REFUSED", () => {
    expect(code(() => resolveFamilySurcharge(trip(), "FOOD_DRY_SEALED"))).toBe("FAMILY_REFUSED");
  });
});

describe("checkTripBookable", () => {
  it("trajet publié, futur, d'un autre → OK", () => {
    expect(code(() => checkTripBookable(trip(), "64b000000000000000000020", NOW))).toBe("no-error");
  });
  it("son propre trajet → OWN_TRIP", () => {
    expect(code(() => checkTripBookable(trip(), "64b000000000000000000010", NOW))).toBe("OWN_TRIP");
  });
  it("brouillon / masqué / supprimé → TRIP_NOT_BOOKABLE", () => {
    expect(code(() => checkTripBookable(trip({ status: "DRAFT" }), "x", NOW))).toBe("TRIP_NOT_BOOKABLE");
    expect(code(() => checkTripBookable(trip({ status: "PAUSED" }), "x", NOW))).toBe("TRIP_NOT_BOOKABLE");
    expect(code(() => checkTripBookable(trip({ isDeleted: true }), "x", NOW))).toBe("TRIP_NOT_BOOKABLE");
  });
  it("masqué par Yamba (C-PR4, D57 3A) → TRIP_NOT_BOOKABLE même PUBLISHED, même par appel direct", () => {
    expect(code(() => checkTripBookable(trip({ hiddenByAdminAt: new Date("2026-08-30") }), "x", NOW))).toBe("TRIP_NOT_BOOKABLE");
    expect(() => checkTripBookable(trip({ hiddenByAdminAt: null }), "x", NOW)).not.toThrow();
  });
  it("ANO-ADM-08 — Voyageur suspendu → TRIP_NOT_BOOKABLE ; restreint, ou suspension échue → réservable", () => {
    expect(code(() => checkTripBookable(trip({ user: { accountStatus: "SUSPENDED", suspensionUntil: null } }), "x", NOW))).toBe("TRIP_NOT_BOOKABLE");
    expect(code(() => checkTripBookable(trip({ user: { accountStatus: "SUSPENDED", suspensionUntil: new Date("2026-09-05") } }), "x", NOW))).toBe("TRIP_NOT_BOOKABLE");
    expect(code(() => checkTripBookable(trip({ user: { accountStatus: "SUSPENDED", suspensionUntil: new Date("2026-08-31") } }), "x", NOW))).toBe("no-error");
    expect(code(() => checkTripBookable(trip({ user: { accountStatus: "RESTRICTED", suspensionUntil: null } }), "x", NOW))).toBe("no-error");
  });
  it("déjà parti → TRIP_NOT_BOOKABLE", () => {
    expect(code(() => checkTripBookable(trip({ departureAt: new Date("2026-08-01") }), "x", NOW))).toBe(
      "TRIP_NOT_BOOKABLE"
    );
  });
});

describe("buildQuoteInput + quoteForTrip (D34 : le même moteur que le front)", () => {
  it("D81 — colis 2 kg M, 12 €/kg : facturé 3 kg (le minimum de M) → 36 € transport, 4,32 € commission", () => {
    const q = quoteForTrip(trip(), input());
    expect(q.billableWeightKg).toBe(3);
    expect(q.billableReason).toBe("SIZE_MIN");
    expect(q.transportCents).toBe(3600);
    expect(q.commissionCents).toBe(432);
    expect(q.totalShipperCents).toBe(4032);
    // CAP-01 (D81) : on RÉSERVE ce qu'on facture — la place, pas la masse.
    expect(q.capacityKgConsumed).toBe(3);
  });
  it("le supplément de famille du Voyageur entre dans le devis, sur le poids FACTURÉ", () => {
    const q = quoteForTrip(trip(), input({ family: "ELECTRONICS_DEVICES" }));
    expect(q.familySurchargePct).toBe(20);
    expect(q.transportCents).toBe(Math.round(1200 * 3 * 1.2));
  });
  it("bagage 23 kg → forfait, poids/sizeClass ignorés, 23 kg consommés", () => {
    const qi = buildQuoteInput(trip(), input({ product: "CHECKED_BAG_23KG", weightKg: 2, sizeClass: "M" }));
    expect(qi.weightKg).toBeNull();
    expect(qi.sizeClass).toBeNull();
    const q = quoteForTrip(trip(), input({ product: "CHECKED_BAG_23KG" }));
    expect(q.pricingModel).toBe("FLAT_BAG");
    expect(q.transportCents).toBe(18000);
    expect(q.capacityKgConsumed).toBe(23);
  });
  it("bagage cabine non proposé par le Voyageur → QuoteError du moteur (→ 400)", () => {
    expect(() => quoteForTrip(trip(), input({ product: "CABIN_BAG_12KG" }))).toThrow(QuoteError);
  });
});

describe("assertQuoteMatches (D17)", () => {
  it("même total → OK ; total différent → QUOTE_DIVERGENCE avec les deux montants", () => {
    const q = quoteForTrip(trip(), input());
    expect(code(() => assertQuoteMatches(q, q.totalShipperCents))).toBe("no-error");
    try {
      assertQuoteMatches(q, q.totalShipperCents - 100);
      fail("should throw");
    } catch (e) {
      const err = e as BookingRequestError;
      expect(err.code).toBe("QUOTE_DIVERGENCE");
      expect(err.statusCode).toBe(409);
      expect(err.details).toMatchObject({ type: "booking", code: "QUOTE_DIVERGENCE", actualTotalCents: q.totalShipperCents });
    }
  });
});

describe("capacité (CAP-01)", () => {
  it("remainingKg = capacité − réservé ; null sans capacité déclarée", () => {
    expect(remainingKg(trip())).toBe(15);
    expect(remainingKg(trip({ capacityKg: null }))).toBeNull();
  });
  /**
   * D81 — le défaut § 4.2 du livrable 12, en non-régression : AVANT, on réservait
   * le poids DÉCLARÉ, donc un colis « demi-valise » d'1 kg ne prenait qu'1 kg de
   * capacité. Dix colis comme celui-là et le Voyageur n'avait plus de place, sans
   * qu'aucune règle ne s'en aperçoive. On réserve désormais ce qu'on facture.
   */
  it("D81 — kg à réserver = poids FACTURÉ du colis / franchise du bagage", () => {
    // 0,2 kg en M : ni le poids réel ni le plancher (2,3) ne gagnent — M vaut 3 kg.
    expect(kgToReserve(quoteForTrip(trip(), input({ weightKg: 0.2 })))).toBe(3);
    // en S, c'est le plancher qui décide : 2,3 kg réservés pour 0,2 kg déclaré.
    expect(kgToReserve(quoteForTrip(trip(), input({ weightKg: 0.2, sizeClass: "S" })))).toBe(2.3);
    expect(kgToReserve(quoteForTrip(trip(), input({ product: "CHECKED_BAG_23KG" })))).toBe(23);
  });
  it("dépassement → CAPACITY_EXCEEDED ; exactement le reste → OK", () => {
    expect(code(() => checkCapacity(trip(), 15))).toBe("no-error");
    expect(code(() => checkCapacity(trip(), 15.5))).toBe("CAPACITY_EXCEEDED");
    expect(code(() => checkCapacity(trip({ capacityKg: null }), 100))).toBe("no-error");
  });
  it("A34 — WHERE de réservation : condition dans le filtre, aucune sans capacité déclarée", () => {
    expect(capacityReservationWhere(trip(), 2)).toEqual({
      id: "64b000000000000000000001",
      status: "PUBLISHED",
      reservedKg: { lte: 18 },
    });
    expect(capacityReservationWhere(trip(), 25)).toEqual({
      id: "64b000000000000000000001",
      status: "PUBLISHED",
      reservedKg: { lte: -5 },
    });
    // pas de capacité déclarée : aucune condition de kg
    expect(capacityReservationWhere(trip({ capacityKg: null }), 2)).toEqual({
      id: "64b000000000000000000001",
      status: "PUBLISHED",
    });
  });
});

describe("buildBookingSnapshots (D17 : figé tel quel)", () => {
  it("colis : snapshots trip/pricing/parcel/recipient/lieux + fenêtre 24 h", () => {
    const q = quoteForTrip(trip(), input({ protection: "EXTENDED_500" }));
    const s = buildBookingSnapshots({ trip: trip(), input: input({ protection: "EXTENDED_500" }), quote: q, now: NOW });
    expect(s.trip).toMatchObject({ originCity: "Paris", destinationCountryCode: "CG", transportMode: "PLANE" });
    expect(s.pricing).toMatchObject({
      pricingModel: "PER_KG",
      product: "PARCEL",
      weightKg: 2,
      billableWeightKg: 3,
      sizeClass: "M",
      pricePerKgCents: 1200,
      transportCents: 3600,
      commissionPct: 0.12,
      commissionCents: 432,
      protectionProvider: "YAMBA_GUARANTEE",
      protectionTier: "EXTENDED_500",
      premiumCents: 600,
      serviceCents: 1032,
      totalShipperCents: 4632,
      // D81 — la photographie dit POURQUOI le poids facturé diffère du réel.
      billingFloorKg: 2.3,
      sizeMinKg: 3,
      billableReason: "SIZE_MIN",
      currencyCode: "EUR",
    });
    // D81 (6A) — les deux champs du régime précédent ne sont PLUS écrits : on ne
    // réinterprète jamais un champ historique, on cesse de l'alimenter.
    expect(s.pricing).not.toHaveProperty("sizeCoef");
    expect(s.pricing).not.toHaveProperty("minimumApplied");
    expect(s.parcel).toMatchObject({ category: "CLOTHES", categoryFamily: "CLOTHES_TEXTILE", declaredValueCents: 12000 });
    // A85 — les listes EXISTENT dès la création (pitfall Mongo : une liste absente n'est matchée par aucun filtre).
    expect(s.trackingEvents).toEqual([]);
    expect(s.deliveryPhotoUrls).toEqual([]);
    expect(s.recipient.phoneE164).toBe("+242061234567");
    // D232 (3c) — le snapshot fige aussi le NOM du lieu : il est servi aux deux
    // parties DÈS la demande, là où la précision attend l'acceptation.
    expect(s.pickupPlace).toEqual({ kind: "AIRPORT", label: null, details: "CDG T2" });
    expect(s.deliveryPlace).toBeNull();
    expect(s.expiresAt.getTime() - s.requestedAt.getTime()).toBe(ACCEPTANCE_WINDOW_HOURS * 3600_000);
  });
  it("bagage 23 kg : catégorie legacy = CHECKED_BAG_23KG, poids = 23", () => {
    const i = input({ product: "CHECKED_BAG_23KG" });
    const s = buildBookingSnapshots({ trip: trip(), input: i, quote: quoteForTrip(trip(), i), now: NOW });
    expect(s.parcel.category).toBe("CHECKED_BAG_23KG");
    expect(s.pricing.weightKg).toBe(23);
    expect(s.pricing.pricePerKgCents).toBeNull();
  });
  it("A29 — chaque famille a une catégorie legacy", () => {
    expect(Object.keys(FAMILY_DEFAULT_CATEGORY)).toHaveLength(8);
  });
  it("A34 — email destinataire optionnel : vide/absent → null figé, jamais une chaîne vide", () => {
    const snap = (email: string | null | undefined) => {
      const i = input({ recipient: { ...input().recipient, email } });
      return buildBookingSnapshots({ trip: trip(), input: i, quote: quoteForTrip(trip(), i), now: NOW }).recipient.email;
    };
    expect(snap("a@x.io")).toBe("a@x.io");
    expect(snap("  a@x.io  ")).toBe("a@x.io");
    expect(snap("")).toBeNull();
    expect(snap(null)).toBeNull();
    expect(snap(undefined)).toBeNull();
  });
});

describe("A34 — contrat CreateBookingRequest aligné sur le wizard", () => {
  // le fixture partagé a expectedTotalCents: 0 (hors contrat) — ici on parse le contrat, donc un corps valide
  const valid = (over: Partial<CreateBookingRequest> = {}) => input({ expectedTotalCents: 2834, ...over });
  it("description : min 5 (le plancher du wizard), 4 → refus", () => {
    expect(CreateBookingRequestSchema.safeParse(valid({ description: "Livre" })).success).toBe(true);
    expect(CreateBookingRequestSchema.safeParse(valid({ description: "Sac" })).success).toBe(false);
  });
  it("email destinataire optionnel (spec É1) : null/absent OK, invalide → refus", () => {
    const withEmail = (email: unknown) => ({ ...valid(), recipient: { ...valid().recipient, email } });
    expect(CreateBookingRequestSchema.safeParse(withEmail(null)).success).toBe(true);
    expect(CreateBookingRequestSchema.safeParse(withEmail(undefined)).success).toBe(true);
    expect(CreateBookingRequestSchema.safeParse(withEmail("a@x.io")).success).toBe(true);
    expect(CreateBookingRequestSchema.safeParse(withEmail("pas-un-email")).success).toBe(false);
  });
});

describe("R41.11 / D321 — le palier payant de garantie n'est plus souscriptible", () => {
  it("BASIC passe", () => {
    expect(code(() => checkProtectionOfferte("BASIC"))).toBe("no-error");
  });

  /**
   * **LE CŒUR DU LOT.** Les deux fronts ont cessé d'AFFICHER l'option ; cela
   * n'empêche personne de la DEMANDER par l'API. *Toute limite est appliquée
   * côté serveur, le front n'est qu'indicatif* — règle non négociable du dépôt.
   */
  it("EXTENDED_500 est REFUSÉ, même si un client l'envoie encore", () => {
    expect(code(() => checkProtectionOfferte("EXTENDED_500"))).toBe("PROTECTION_TIER_NOT_OFFERED");
  });

  /**
   * `protection: input.protection ?? "BASIC"` — l'absence vaut BASIC côté
   * service. Un refus sur l'absence casserait toute requête qui ne nomme pas
   * son niveau, c'est-à-dire la majorité. *« Rien » et « un niveau retiré » ne
   * sont pas le même refus* (D277 ②).
   */
  it("l'absence de niveau n'est PAS un refus : elle vaut BASIC", () => {
    expect(code(() => checkProtectionOfferte(undefined))).toBe("no-error");
    expect(code(() => checkProtectionOfferte(null))).toBe("no-error");
  });

  it("un niveau inconnu est refusé comme un niveau retiré", () => {
    expect(code(() => checkProtectionOfferte("PLATINE"))).toBe("PROTECTION_TIER_NOT_OFFERED");
    expect(code(() => checkProtectionOfferte(""))).toBe("PROTECTION_TIER_NOT_OFFERED");
  });

  /**
   * D83 — le code atteint le client pour qu'il TRADUISE, et le refus dit ce
   * qui EST offert : un refus qui n'indique pas l'issue oblige à deviner.
   */
  it("le refus porte le niveau refusé ET la liste de ce qui est offert", () => {
    try {
      checkProtectionOfferte("EXTENDED_500");
      throw new Error("aurait dû refuser");
    } catch (e) {
      const err = e as BookingRequestError;
      expect(err.code).toBe("PROTECTION_TIER_NOT_OFFERED");
      // `type: "booking"` + `code` sont ajoutés par BookingRequestError : c'est
      // sur ce `type` que le client s'aiguille, et le code qu'il traduit (A146).
      expect(err.details).toEqual({
        type: "booking",
        code: "PROTECTION_TIER_NOT_OFFERED",
        tier: "EXTENDED_500",
        offered: ["BASIC"],
      });
    }
  });

  /**
   * **ON RETIRE L'OFFRE, JAMAIS LE TYPE.** Le snapshot d'une réservation est
   * immuable (PRC-08) : toute réservation passée qui porte `EXTENDED_500` doit
   * continuer à se relire, et GAR-03 veut que la bascule vers une vraie
   * assurance soit « un changement de provider, pas de schéma ».
   */
  it("EXTENDED_500 reste dans l'énumération du contrat — les réservations passées se relisent", () => {
    expect(ProtectionTierSchema.safeParse("EXTENDED_500").success).toBe(true);
    expect(ProtectionTierSchema.safeParse("BASIC").success).toBe(true);
  });

  it("la liste des SOUSCRIPTIBLES est un sous-ensemble strict de l'énumération", () => {
    for (const t of PROTECTION_TIERS_SOUSCRIPTIBLES) {
      expect(ProtectionTierSchema.safeParse(t).success).toBe(true);
    }
    expect(PROTECTION_TIERS_SOUSCRIPTIBLES.length).toBeLessThan(2);
    expect(protectionSouscriptible("EXTENDED_500")).toBe(false);
  });

  /**
   * **LES DEUX PORTES, ET LA PREMIÈRE EST CELLE QUI COMPTE** : *refuser après
   * avoir pré-autorisé une carte, c'est faire payer un refus.* Une fiche de
   * sortie ne dirait pas OÙ l'appel se trouve — on lit donc la source, comme
   * les fiches de parité lisent l'autre front (D93 : jamais un import à
   * travers une frontière de projet).
   */
  it("le garde est appelé AUX DEUX portes du service, et avant le devis", () => {
    const src = readFileSync(join(__dirname, "deal-request.service.ts"), "utf8");
    const appels = src.match(/checkProtectionOfferte\(/g) ?? [];
    expect(appels.length).toBe(2);

    const posGarde = src.indexOf("checkProtectionOfferte(input.protection)");
    const posDevis = src.indexOf("quoteOr400(trip, input");
    expect(posGarde).toBeGreaterThan(-1);
    expect(posDevis).toBeGreaterThan(-1);
    expect(posGarde).toBeLessThan(posDevis);
  });
});
