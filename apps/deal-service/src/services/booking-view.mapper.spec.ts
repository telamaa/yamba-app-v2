import {
  toShipperBookingView,
  toCarrierBookingView,
  toBookingView,
  type BookingRecord,
  type CounterpartRecord,
} from "./booking-view.mapper";
import { canIssueTrackingLink } from "../lib/tracking-link.rules"; // D137 2A

/**
 * booking-view.mapper.spec.ts — la frontière de sécurité, prouvée (D30)
 * =====================================================================
 * Emplacement : apps/deal-service/src/services/booking-view.mapper.spec.ts
 *
 * Le test cardinal (V3) : on INJECTE volontairement des champs secrets
 * (deliveryCodeHash, deliveryCode en clair) dans le record d'entrée —
 * comme le ferait un document Prisma complet — et on prouve qu'AUCUN ne
 * traverse la vue Carrier. C'est la preuve que le mapper est une liste
 * blanche (résistante au spread), pas un filtre par soustraction.
 *
 * Aucun mock Prisma : le mapper est pur (types structurels), on le
 * teste à nu comme les state machines.
 */

/* ══ Fixtures ═════════════════════════════════════════════════ */

const FUTURE = new Date("2027-01-01T00:00:00.000Z");
const T0 = new Date("2026-07-01T10:00:00.000Z");

const SECRET_HASH = "$2b$10$SECRETHASHSECRETHASHSECRETHASH";
const SECRET_CODE = "482913";

function makeBooking(overrides: Partial<BookingRecord> = {}): BookingRecord {
  return {
    id: "665f1c2ab3d4e5f6a7b8c9d0",
    tripId: "665f1c2ab3d4e5f6a7b8c9d1",
    shipperId: "665f1c2ab3d4e5f6a7b8c9d2",
    carrierId: "665f1c2ab3d4e5f6a7b8c9d3",
    status: "ACCEPTED",
    isDeleted: false,
    trip: {
      originCity: "Paris",
      originCountryCode: "FR",
      originTimezone: "Europe/Paris",
      destinationCity: "Brazzaville",
      destinationCountryCode: "CG",
      destinationTimezone: "Africa/Brazzaville",
      departureAt: new Date("2026-08-02T14:00:00.000Z"),
      transportMode: "PLANE",
    },
    pricing: {
      pricingModel: "PER_CATEGORY",
      weightKg: 5,
      categoryPriceCents: 2500,
      pricePerKgCents: null,
      sizeClass: null,
      transportCents: 2500,
      commissionPct: 0.15,
      commissionCents: 500,
      protectionProvider: null,
      protectionTier: null,
      premiumCents: 0,
      totalShipperCents: 3000,
      currencyCode: "EUR",
    },
    parcel: {
      category: "DOCUMENTS",
      categoryFamily: null,
      description: "Dossier administratif",
      declaredValueCents: 10000,
      photoUrls: ["https://r2.example/p1.jpg"],
    },
    recipient: {
      firstName: "Clarisse",
      lastName: "Mabiala",
      phoneE164: "+242061234567",
      email: "clarisse@example.com",
    },
    pickup: null,
    trackingEvents: [],
    requestedAt: T0,
    expiresAt: FUTURE,
    acceptedAt: T0,
    pickedUpAt: null,
    deliveredAt: null,
    payoutDueAt: null,
    completedAt: null,
    closedAt: null,
    closedBy: null,
    declineReason: null,
    codeRegenerations: 0,
    deliveryAttempts: 0,
    deliveryLockedUntil: null,
    disputeTicket: null,
    disputedAt: null,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

/** Record "à la Prisma" : AVEC les secrets, comme en base. */
const SECRET_ENCRYPTED = "v1.aaaaaaaaaaaaaaaa.bbbbbbbbbbbbbbbbbbbbbb.cccccccc";

function makeLeakyBooking(overrides: Partial<BookingRecord> = {}): BookingRecord {
  return {
    ...makeBooking(overrides),
    deliveryCodeHash: SECRET_HASH,
    deliveryCodeEncrypted: SECRET_ENCRYPTED,
    deliveryCode: SECRET_CODE,
  } as unknown as BookingRecord;
}

const SHIPPER: CounterpartRecord = {
  id: "665f1c2ab3d4e5f6a7b8c9d2",
  firstName: "Aminata",
  lastName: "Diallo",
  avatarUrl: "https://r2.example/aminata.jpg",
};

const CARRIER: CounterpartRecord = {
  id: "665f1c2ab3d4e5f6a7b8c9d3",
  firstName: "Thomas",
  lastName: "Nkounkou",
  avatarUrl: null,
};

/* ══ V3 — LE test : rien de secret ne traverse ════════════════ */

describe("frontière carrier — liste blanche résistante au spread (A13)", () => {
  it("le hash et le code injectés dans le record ne traversent JAMAIS la vue Carrier", () => {
    const view = toCarrierBookingView(makeLeakyBooking({ status: "PICKED_UP", pickedUpAt: T0, codeRegenerations: 2 }), SHIPPER);
    const json = JSON.stringify(view);
    expect(json).not.toContain(SECRET_HASH);
    expect(json).not.toContain(SECRET_CODE);
    expect(json).not.toContain(SECRET_ENCRYPTED);
    expect(view).not.toHaveProperty("deliveryCode");
    expect(view).not.toHaveProperty("deliveryCodeEncrypted");
    expect(view).not.toHaveProperty("deliveryCodeHash");
    expect(view).not.toHaveProperty("codeRegenerationsLeft");
    expect(view).not.toHaveProperty("codeRegenerations");
  });

  it("ni le hash ni le chiffré ne traversent la vue Shipper ; sans paramètre, deliveryCode = null (listes)", () => {
    const view = toShipperBookingView(makeLeakyBooking(), CARRIER);
    const json = JSON.stringify(view);
    expect(json).not.toContain(SECRET_HASH);
    expect(json).not.toContain(SECRET_ENCRYPTED);
    expect(view.deliveryCode).toBeNull();
    expect(view).not.toHaveProperty("deliveryCodeEncrypted");
  });

  it("D43 : le code en clair n'apparaît que s'il est PASSÉ par l'appelant (GET /deals/:id, Shipper) — le mapper ne déchiffre rien", () => {
    const view = toShipperBookingView(makeLeakyBooking({ status: "PICKED_UP", pickedUpAt: T0 }), CARRIER, T0, "742891");
    expect(view.deliveryCode).toBe("742891");
    expect(JSON.stringify(view)).not.toContain(SECRET_ENCRYPTED);
    // Le paramètre est ignoré par la vue Carrier (elle ne l'accepte même pas).
    const carrierView = toCarrierBookingView(makeLeakyBooking({ status: "PICKED_UP", pickedUpAt: T0 }), SHIPPER);
    expect(JSON.stringify(carrierView)).not.toContain("742891");
  });

  it("B3 : la checklist du pickup est exposée (vide sur un enregistrement antérieur) et pickupRefusalReason suit les jalons", () => {
    const withChecklist = toShipperBookingView(
      makeBooking({
        status: "PICKED_UP",
        pickedUpAt: T0,
        pickup: { confirmedAt: T0, photoUrls: ["https://ik.imagekit.io/yamba/p.jpg"], notes: null, checklist: ["CONTENT_MATCHES"] },
      }),
      CARRIER
    );
    expect(withChecklist.pickup?.checklist).toEqual(["CONTENT_MATCHES"]);
    const legacy = toCarrierBookingView(
      makeBooking({ status: "PICKED_UP", pickedUpAt: T0, pickup: { confirmedAt: T0, photoUrls: [], notes: null } }),
      SHIPPER
    );
    expect(legacy.pickup?.checklist).toEqual([]);
    const refused = toShipperBookingView(makeBooking({ status: "CANCELLED", pickupRefusalReason: "OVERWEIGHT" }), CARRIER);
    expect(refused.pickupRefusalReason).toBe("OVERWEIGHT");
    expect(toShipperBookingView(makeBooking(), CARRIER).pickupRefusalReason).toBeNull();
  });

  it("B4/A75 : payoutBlocker — ACCOUNT_NOT_READY quand le compte Stripe manque, RETRYING pour toute autre erreur, null sinon ; jamais le message brut", () => {
    const notReady = toCarrierBookingView(
      makeBooking({ status: "COMPLETED", payoutStatus: "FAILED", payoutFailureReason: "CARRIER_ACCOUNT_NOT_READY" } as never),
      SHIPPER
    );
    expect(notReady.payoutBlocker).toBe("ACCOUNT_NOT_READY");
    const provider = toCarrierBookingView(
      makeBooking({ status: "COMPLETED", payoutStatus: "FAILED", payoutFailureReason: "PROVIDER_ERROR:balance_insufficient" } as never),
      SHIPPER
    );
    expect(provider.payoutBlocker).toBe("RETRYING");
    expect(JSON.stringify(provider)).not.toContain("balance_insufficient");
    expect(toCarrierBookingView(makeBooking({ status: "COMPLETED", payoutStatus: "SENT" } as never), SHIPPER).payoutBlocker).toBeNull();
    expect(toCarrierBookingView(makeBooking(), SHIPPER).payoutBlocker).toBeNull();
  });

  it("D50/A82 : payoutAmountCents et retentionDisposition servis au Voyageur (compensation d'annulation tardive), null sinon", () => {
    const late = toCarrierBookingView(
      makeBooking({ status: "CANCELLED", payoutStatus: "SENT", payoutAmountCents: 1200, retentionDisposition: "CARRIER" } as never),
      SHIPPER
    );
    expect(late.payoutAmountCents).toBe(1200);
    expect(late.retentionDisposition).toBe("CARRIER");
    const held = toCarrierBookingView(makeBooking({ status: "CANCELLED", retentionDisposition: "HELD_FOR_MEDIATION" } as never), SHIPPER);
    expect(held.retentionDisposition).toBe("HELD_FOR_MEDIATION");
    expect(held.payoutAmountCents).toBeNull();
    expect(toCarrierBookingView(makeBooking(), SHIPPER).retentionDisposition).toBeNull();
  });

  it("A83 : capturedAt / refundedAt / refundAmountCents servis à l'Expéditeur, JAMAIS au Voyageur (A13)", () => {
    const b = makeBooking({ status: "CANCELLED", capturedAt: T0, refundedAt: T0, refundAmountCents: 1479 } as never);
    const shipper = toShipperBookingView(b, CARRIER);
    expect(shipper.refundAmountCents).toBe(1479);
    expect(shipper.capturedAt).toBe(T0.toISOString());
    const carrier = toCarrierBookingView(b, SHIPPER) as unknown as Record<string, unknown>;
    expect(carrier).not.toHaveProperty("refundAmountCents");
    expect(carrier).not.toHaveProperty("capturedAt");
    expect(toShipperBookingView(makeBooking(), CARRIER).refundAmountCents).toBeNull();
  });

  it("B5/D53 : rating (état par rôle) — null hors COMPLETED ; canRate / ratedByMe / counterpartHasRated selon le rôle", () => {
    const window = new Date(T0.getTime() + 14 * 86_400_000);
    const b = makeBooking({ status: "COMPLETED", ratingWindowEndsAt: window, shipperRatedAt: T0, carrierRatedAt: null, ratingsRevealedAt: null } as never);
    const shipper = toShipperBookingView(b, CARRIER, T0);
    expect(shipper.rating).toEqual({ windowEndsAt: window.toISOString(), ratedByMe: true, counterpartHasRated: false, revealedAt: null, canRate: false });
    const carrier = toCarrierBookingView(b, SHIPPER, null, T0);
    expect(carrier.rating).toMatchObject({ ratedByMe: false, counterpartHasRated: true, canRate: true });
    expect(toShipperBookingView(makeBooking(), CARRIER).rating).toBeNull();
  });

  it("B4/A76 : deliveryPhotoUrls servies aux deux vues, [] quand absentes (enregistrements antérieurs)", () => {
    const withPhotos = makeBooking({ status: "DELIVERED", deliveryPhotoUrls: ["https://ik.imagekit.io/yamba/deals/delivery/a.jpg"] } as never);
    expect(toShipperBookingView(withPhotos, CARRIER).deliveryPhotoUrls).toEqual(["https://ik.imagekit.io/yamba/deals/delivery/a.jpg"]);
    expect(toCarrierBookingView(withPhotos, SHIPPER).deliveryPhotoUrls).toEqual(["https://ik.imagekit.io/yamba/deals/delivery/a.jpg"]);
    expect(toShipperBookingView(makeBooking(), CARRIER).deliveryPhotoUrls).toEqual([]);
  });

  it("B4/A72 : disputeOpensAt = départ + 48 h en PICKED_UP seulement (servi, jamais calculé par le front)", () => {
    const inTransit = toShipperBookingView(makeLeakyBooking({ status: "PICKED_UP", pickedUpAt: T0 }), CARRIER, T0);
    const departure = makeBooking().trip.departureAt.getTime();
    expect(inTransit.disputeOpensAt).toBe(new Date(departure + 48 * 3_600_000).toISOString());
    expect(toShipperBookingView(makeBooking(), CARRIER).disputeOpensAt).toBeNull();
    expect(toShipperBookingView(makeBooking({ status: "DELIVERED" }), CARRIER).disputeOpensAt).toBeNull();
  });

  it("la vue Carrier n'expose ni commission ni total Expéditeur", () => {
    const view = toCarrierBookingView(makeBooking(), SHIPPER);
    expect(view.pricing).not.toHaveProperty("commissionPct");
    expect(view.pricing).not.toHaveProperty("commissionCents");
    expect(view.pricing).not.toHaveProperty("totalShipperCents");
    expect(view.pricing).not.toHaveProperty("premiumCents");
    expect(view.pricing.transportCents).toBe(2500);
  });
});

/* ══ Compteurs dérivés (le serveur est seul juge) ═════════════ */

describe("compteurs dérivés", () => {
  it("codeRegenerationsLeft = MAX(5) − utilisées, côté Shipper", () => {
    const view = toShipperBookingView(makeBooking({ codeRegenerations: 2 }), CARRIER);
    expect(view.codeRegenerationsLeft).toBe(3);
  });

  it("codeRegenerationsLeft est clampé à 0 (jamais négatif)", () => {
    const view = toShipperBookingView(makeBooking({ codeRegenerations: 9 }), CARRIER);
    expect(view.codeRegenerationsLeft).toBe(0);
  });

  it("deliveryAttemptsLeft = MAX(3) − tentatives, côté Carrier, avec lock exposé", () => {
    const lock = new Date("2026-07-01T10:15:00.000Z");
    const view = toCarrierBookingView(
      makeBooking({ deliveryAttempts: 2, deliveryLockedUntil: lock }),
      SHIPPER
    );
    expect(view.deliveryAttemptsLeft).toBe(1);
    expect(view.deliveryLockedUntil).toBe(lock.toISOString());
  });

  it("le Shipper ne voit pas les compteurs de livraison du Carrier", () => {
    const view = toShipperBookingView(makeBooking({ deliveryAttempts: 2 }), CARRIER);
    expect(view).not.toHaveProperty("deliveryAttemptsLeft");
    expect(view).not.toHaveProperty("deliveryLockedUntil");
  });
});

/* ══ allowedActions = machine, par rôle ═══════════════════════ */

describe("allowedActions — le front reflète, ne décide jamais", () => {
  it("PENDING : Shipper [cancel], Carrier [accept, decline]", () => {
    const pending = makeBooking({ status: "PENDING", acceptedAt: null });
    expect(toShipperBookingView(pending, CARRIER).allowedActions).toEqual(["cancel"]);
    expect(toCarrierBookingView(pending, SHIPPER).allowedActions.sort()).toEqual(["accept", "decline"]);
  });

  it("DELIVERED (fenêtre J+4 ouverte) : Shipper [confirmEarly, dispute], Carrier []", () => {
    const delivered = makeBooking({
      status: "DELIVERED",
      pickedUpAt: T0,
      deliveredAt: T0,
      payoutDueAt: FUTURE,
    });
    expect(toShipperBookingView(delivered, CARRIER).allowedActions.sort()).toEqual(["confirmEarly", "dispute"]);
    expect(toCarrierBookingView(delivered, SHIPPER).allowedActions).toEqual([]);
  });
});

/* ══ canShareTracking — D137 2A : servi, jamais déduit par un front ═ */

describe("canShareTracking — le droit de partager le suivi est servi (D137)", () => {
  /**
   * Les deux fronts déduisaient ce droit du statut, et le site plus
   * étroitement que le serveur. La fiche compare le drapeau servi à la règle
   * qui GARDE l'endpoint : si l'une bouge sans l'autre, elle rougit.
   */
  const partageable = ["ACCEPTED", "PICKED_UP", "DELIVERED", "COMPLETED", "DISPUTED"] as const;
  const fermes = ["PENDING", "DECLINED", "EXPIRED", "CANCELLED"] as const;

  it.each(partageable)("%s : le lien se partage", (status) => {
    const view = toShipperBookingView(makeBooking({ status, pickedUpAt: T0, deliveredAt: T0 }), CARRIER);
    expect(view.canShareTracking).toBe(true);
  });

  it.each(fermes)("%s : pas de lien", (status) => {
    const view = toShipperBookingView(makeBooking({ status, acceptedAt: null }), CARRIER);
    expect(view.canShareTracking).toBe(false);
  });

  it("le drapeau SUIT la règle de l'endpoint, il ne la recopie pas", () => {
    for (const status of [...partageable, ...fermes]) {
      const view = toShipperBookingView(makeBooking({ status, acceptedAt: status === "PENDING" ? null : T0 }), CARRIER);
      expect(view.canShareTracking).toBe(canIssueTrackingLink(status));
    }
  });

  it("le Voyageur ne reçoit pas ce droit : partager est le geste de l'Expéditeur (403 SHIPPER_ONLY)", () => {
    const view = toCarrierBookingView(makeBooking({ status: "PICKED_UP", pickedUpAt: T0 }), SHIPPER);
    expect(view).not.toHaveProperty("canShareTracking");
  });
});

describe("trackingLinkIssuedAt — un lien actif est un fait servi (D138 2A)", () => {
  it("absent du record : null, et surtout pas une date inventée", () => {
    const view = toShipperBookingView(makeBooking({ status: "PICKED_UP", pickedUpAt: T0 }), CARRIER);
    expect(view.trackingLinkIssuedAt).toBeNull();
  });

  it("attaché par l'appelant : servi en ISO", () => {
    const record = { ...makeBooking({ status: "PICKED_UP", pickedUpAt: T0 }), trackingLinkIssuedAt: new Date("2026-11-20T10:00:00.000Z") };
    expect(toShipperBookingView(record, CARRIER).trackingLinkIssuedAt).toBe("2026-11-20T10:00:00.000Z");
  });

  it("le mapper ne lit AUCUNE base : c'est l'appelant qui attache", () => {
    // La table `TrackingLink` n'a aucune relation Prisma vers `Booking`, donc
    // pas d'`include` possible. Le mapper reste pur (A13) et la lecture se
    // fait groupée, côté contrôleur (D128 3A).
    const record = { ...makeBooking({ status: "ACCEPTED" }), trackingLinkIssuedAt: null };
    expect(toShipperBookingView(record, CARRIER).trackingLinkIssuedAt).toBeNull();
  });

  it("le Voyageur ne le reçoit pas : ce n'est pas son lien", () => {
    const record = { ...makeBooking({ status: "PICKED_UP", pickedUpAt: T0 }), trackingLinkIssuedAt: new Date("2026-11-20T10:00:00.000Z") };
    expect(toCarrierBookingView(record, SHIPPER)).not.toHaveProperty("trackingLinkIssuedAt");
  });
});

/* ══ cancellationPreview — ANN-01 servie, jamais recalculée front ═ */

describe("cancellationPreview — le serveur annonce le remboursement (ANN-01/D39)", () => {
  // Départ fixture : 2026-08-02T14:00Z → seuil 100 % = 2026-07-31T14:00Z.
  const WELL_BEFORE = new Date("2026-07-20T10:00:00.000Z"); // ≥ 48 h avant
  const LATE = new Date("2026-08-01T10:00:00.000Z"); // < 48 h avant

  it("PENDING : libération intégrale — refund = total, retenue 0", () => {
    const pending = makeBooking({ status: "PENDING", acceptedAt: null });
    const view = toShipperBookingView(pending, CARRIER, LATE); // même tardif : l'empreinte n'est pas capturée
    expect(view.cancellationPreview).toEqual({
      refundCents: 3000,
      retentionCents: 0,
      retentionPct: 50,
      fullRefundUntil: "2026-07-31T14:00:00.000Z",
      currencyCode: "EUR",
    });
  });

  it("A172 — conditions figées à la création : l'aperçu les applique, quels que soient les paramètres courants ; sans snapshot → paramètres courants", () => {
    // LATE = 28 h avant le départ. Courants 48 h / 50 % → 1500 rendus ; figés 24 h / 20 % → 100 % (seuil pas encore franchi).
    const figee = makeBooking({ cancellationTerms: { fullRefundUntilHours: 24, lateRetentionPct: 20 } } as never);
    // R41.14 — `payoutDelayDays` rejoint ViewParams ; cette fiche ne le teste pas,
    // elle le renseigne pour rester un ViewParams COMPLET (le typage l'exige).
    const courants = { cancellation: { fullRefundUntilHours: 48, lateRetentionPct: 50 }, disputeResponseDelayHours: 72, payoutDelayDays: 4 };
    const vue = toShipperBookingView(figee, CARRIER, LATE, null, null, courants);
    expect(vue.cancellationPreview).toMatchObject({ refundCents: 3000, retentionCents: 0, retentionPct: 20, fullRefundUntil: "2026-08-01T14:00:00.000Z" });
    const tardive = toShipperBookingView(figee, CARRIER, new Date("2026-08-02T00:00:00.000Z"), null, null, courants);
    expect(tardive.cancellationPreview).toMatchObject({ refundCents: 2400, retentionCents: 600, retentionPct: 20 });
    const ancienne = toShipperBookingView(makeBooking(), CARRIER, LATE, null, null, { ...courants, cancellation: { fullRefundUntilHours: 12, lateRetentionPct: 30 } });
    expect(ancienne.cancellationPreview).toMatchObject({ refundCents: 3000, retentionPct: 30 });
  });

  it("ACCEPTED à J-2 ou plus : 100 %", () => {
    const view = toShipperBookingView(makeBooking(), CARRIER, WELL_BEFORE);
    expect(view.cancellationPreview?.refundCents).toBe(3000);
    expect(view.cancellationPreview?.retentionCents).toBe(0);
  });

  it("ACCEPTED sous 48 h : retenue 50 %", () => {
    const view = toShipperBookingView(makeBooking(), CARRIER, LATE);
    expect(view.cancellationPreview?.refundCents).toBe(1500);
    expect(view.cancellationPreview?.retentionCents).toBe(1500);
  });

  it("null dès que cancel n'est plus permis (PICKED_UP), et jamais côté Carrier", () => {
    const picked = makeBooking({ status: "PICKED_UP", pickedUpAt: T0 });
    expect(toShipperBookingView(picked, CARRIER, WELL_BEFORE).cancellationPreview).toBeNull();
    const carrierView = toCarrierBookingView(makeBooking(), SHIPPER) as unknown as Record<string, unknown>;
    expect("cancellationPreview" in carrierView).toBe(false);
  });
});

/* ══ Sérialisation & privacy ══════════════════════════════════ */

describe("sérialisation et privacy", () => {
  it("les Date deviennent des ISO strings, les jalons absents restent null", () => {
    const view = toShipperBookingView(makeBooking(), CARRIER);
    expect(view.requestedAt).toBe(T0.toISOString());
    expect(view.acceptedAt).toBe(T0.toISOString());
    expect(view.pickedUpAt).toBeNull();
    expect(view.trip.departureAt).toBe("2026-08-02T14:00:00.000Z");
  });

  it("contrepartie : initiale du nom seulement (privacy PublicTripper)", () => {
    const view = toShipperBookingView(makeBooking(), CARRIER);
    expect(view.carrier).toEqual({
      id: CARRIER.id,
      firstName: "Thomas",
      lastInitial: "N",
      avatarUrl: null,
      publicSlug: null,
    });
    expect(JSON.stringify(view.carrier)).not.toContain("Nkounkou");
  });

  it("A45 : le slug public traverse (lien « Voir profil »), null quand absent", () => {
    const withSlug = toCarrierBookingView(makeBooking(), { ...SHIPPER, publicSlug: "aminata-d" });
    expect(withSlug.shipper.publicSlug).toBe("aminata-d");
    expect(toCarrierBookingView(makeBooking(), SHIPPER).shipper.publicSlug).toBeNull();
  });

  it("contrepartie sans nom : lastInitial = '' (jamais undefined)", () => {
    const view = toShipperBookingView(makeBooking(), { ...CARRIER, lastName: null });
    expect(view.carrier.lastInitial).toBe("");
  });

  // ANO-API-15 — le destinataire reste visible côté Carrier, mais MINIMISÉ : le nom dès
  // l'acceptation, le téléphone seulement à partir de la prise en charge, jamais l'email.
  // C'est un tiers dont les coordonnées ont été confiées pour la seule remise du colis.
  it("le destinataire est visible côté Carrier, mais son téléphone n'ouvre qu'à la prise en charge", () => {
    const avant = toCarrierBookingView(makeBooking({ status: "ACCEPTED" }), SHIPPER);
    expect(avant.recipient.lastName).toBe("Mabiala");
    expect(avant.recipient.phoneE164).toBeNull();

    const pendant = toCarrierBookingView(makeBooking({ status: "PICKED_UP" }), SHIPPER);
    expect(pendant.recipient.phoneE164).toBe("+242061234567");
  });

  it("l'email du destinataire n'est JAMAIS servi au Carrier", () => {
    for (const status of ["ACCEPTED", "PICKED_UP", "DELIVERED", "COMPLETED"]) {
      const view = toCarrierBookingView(makeBooking({ status }), SHIPPER);
      expect(view.recipient).not.toHaveProperty("email");
    }
  });
});

/* ══ Dispatch par rôle ════════════════════════════════════════ */

describe("toBookingView — dispatch", () => {
  it("SHIPPER → vue Shipper (deliveryCode présent), CARRIER → vue Carrier (absent)", () => {
    const b = makeBooking();
    expect(toBookingView(b, "SHIPPER", CARRIER)).toHaveProperty("deliveryCode");
    expect(toBookingView(b, "CARRIER", SHIPPER)).not.toHaveProperty("deliveryCode");
  });
});
