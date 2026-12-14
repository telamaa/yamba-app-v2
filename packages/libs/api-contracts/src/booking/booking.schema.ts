import { z } from "zod";
import { ObjectIdSchema } from "../common";
import { PublicReputationSchema } from "../auth/member-auth.schema"; // D327 — la MÊME réputation que le profil public
import { LocationKindSchema, ParcelCategorySchema } from "../trip/trip.enums";
import {
  BookingStatusSchema,
  BookingActorSchema,
  BookingViewerRoleSchema,
  BookingTransitionActionSchema,
  PricingModelSchema,
  TrackingStepSchema,
  PayoutStatusSchema,
  DisputeCategorySchema,
} from "./booking.enums";
import { CarrierDisputeViewSchema, RetentionDecisionViewSchema, ShipperDisputeViewSchema } from "./booking-settlement.schema";

/**
 * @packages/api-contracts — booking schemas (surface deal, PR3)
 * =============================================================
 * Snapshots (miroirs des composites Prisma) + DTOs PAR RÔLE.
 *
 * Règle de sécurité cardinale (spec §9, A13) : les vues sont des
 * LISTES BLANCHES construites champ par champ — jamais de spread
 * du document Prisma. `deliveryCodeHash` n'apparaît dans AUCUNE vue ;
 * le code n'apparaît que côté Shipper.
 *
 * `allowedActions` = getAllowedActions(booking, role) — le front
 * reflète, ne décide jamais (même contrat moral que TripWithActions).
 */

/* ══ Snapshots (miroirs Prisma, figés à la création) ══════════ */

export const BookingTripSnapshotSchema = z
  .object({
    originCity: z.string(),
    originCountryCode: z.string().nullish().meta({ example: "FR" }),
    originTimezone: z.string().nullish().meta({ example: "Europe/Paris" }),
    destinationCity: z.string(),
    destinationCountryCode: z.string().nullish().meta({ example: "CG" }),
    destinationTimezone: z.string().nullish().meta({ example: "Africa/Brazzaville" }),
    departureAt: z.iso.datetime().meta({ description: "UTC — local rendering uses the two IANA timezones (D24)" }),
    transportMode: z.string().nullish(),
  })
  .meta({
    id: "BookingTripSnapshot",
    description: "Trip facts frozen at booking creation — the deal stays readable even if the trip changes",
  });

export const BookingParcelSnapshotSchema = z
  .object({
    category: ParcelCategorySchema,
    categoryFamily: z.string().nullish().meta({ description: "D14 risk-family mapping, frozen at creation" }),
    description: z.string(),
    declaredValueCents: z.number().int().nonnegative(),
    photoUrls: z.array(z.string()).meta({ description: "Shipper declaration photos (R2, timestamped)" }),
  })
  .meta({ id: "BookingParcelSnapshot" });

export const BookingRecipientSnapshotSchema = z
  .object({
    firstName: z.string(),
    lastName: z.string(),
    phoneE164: z.string().meta({ example: "+242061234567" }),
    email: z.string().nullable().meta({ description: "Optional at request time" }),
  })
  .meta({
    id: "BookingRecipientSnapshot",
    description: "Recipient contact as the shipper entered it — SHIPPER view only",
  });

/**
 * ANO-API-15 — ce que le VOYAGEUR voit du destinataire. Le destinataire est un tiers : ses
 * coordonnées ont été confiées par l'Expéditeur pour la seule remise du colis. Le Voyageur
 * reçoit donc le nom dès l'acceptation, le téléphone à partir de la prise en charge, et
 * **jamais** l'email — qui ne sert à aucun moment à remettre un colis.
 */
export const CarrierRecipientViewSchema = z
  .object({
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
    phoneE164: z
      .string()
      .nullable()
      .meta({ description: "Opens at PICKED_UP — null before the parcel is in transit" }),
  })
  .meta({
    id: "CarrierRecipientView",
    description: "Recipient as shown to the carrier: what delivering requires, when it requires it",
  });

export const BookingPlaceSnapshotSchema = z
  .object({
    kind: LocationKindSchema,
    /** D232 (3c) — le NOM du lieu : servi dès la demande, aux deux parties. */
    label: z.string().nullish(),
    /**
     * D232 (3c) — la PRÉCISION : servie **à partir d'ACCEPTED** seulement.
     * `null` avant, jamais absente — *un client n'a pas à gérer deux formes
     * pour le même champ.*
     */
    details: z.string().nullish(),
  })
  .meta({ id: "BookingPlaceSnapshot", description: "Meeting point chosen at booking (frozen). D232: `details` is served from ACCEPTED onwards." });

export const BookingPickupInfoSchema = z
  .object({
    confirmedAt: z.iso.datetime(),
    photoUrls: z.array(z.string()).meta({ description: "Carrier pickup photos (ImageKit URLs — D42, 1..5, server-timestamped)" }),
    notes: z.string().nullish(),
    checklist: z
      .array(z.string())
      .default([])
      .meta({ description: "The 5 inspection items ticked at pickup (CNF-04 attestation, frozen — B3). Empty on pre-B3 records." }),
  })
  .meta({ id: "BookingPickupInfo" });

export const BookingTrackingEventSchema = z
  .object({
    step: TrackingStepSchema,
    confirmedAt: z.iso.datetime(),
  })
  .meta({ id: "BookingTrackingEvent" });

/* ══ Pricing — vue Shipper (complète) vs vue Carrier (gains) ══ */

export const ShipperPricingSchema = z
  .object({
    pricingModel: PricingModelSchema,
    weightKg: z.number(),
    categoryPriceCents: z.number().int().nullish().meta({ description: "PER_CATEGORY engine" }),
    pricePerKgCents: z.number().int().nullish().meta({ description: "PER_KG engine (D13)" }),
    sizeClass: z.string().nullish().meta({ example: "M" }),
    transportCents: z.number().int().meta({ description: "Carrier net (COM-03)" }),
    commissionPct: z.number().meta({ description: "Frozen at creation (COM-04)" }),
    commissionCents: z.number().int().meta({ description: "Floor already applied (D16)" }),
    protectionProvider: z.string().nullish(),
    protectionTier: z.string().nullish(),
    premiumCents: z.number().int().meta({ description: "Protection premium, separate flow (D22)" }),
    totalShipperCents: z.number().int().meta({ description: "Total charged to the shipper" }),
    currencyCode: z.string().meta({ example: "EUR" }),
    // D34 (B2) — frozen quote details; absent on pre-B2 snapshots
    product: z.string().nullish().meta({ description: "PARCEL | CHECKED_BAG_23KG | CABIN_BAG_12KG" }),
    billableWeightKg: z.number().nullish().meta({ description: "max(weight, 0.5) — D32" }),
    sizeCoef: z.number().nullish(),
    familySurchargePct: z.number().nullish(),
    rawTransportCents: z.number().int().nullish().meta({ description: "Before the 8 € floor" }),
    minimumApplied: z.boolean().nullish(),
    serviceCents: z.number().int().nullish().meta({ description: "commission + premium (COM-03)" }),
  })
  .meta({
    id: "ShipperPricing",
    description: "Full pricing snapshot — shipper view only (all amounts in integer cents, A2)",
  });

export const CarrierPricingSchema = z
  .object({
    pricingModel: PricingModelSchema,
    weightKg: z.number(),
    categoryPriceCents: z.number().int().nullish(),
    pricePerKgCents: z.number().int().nullish(),
    sizeClass: z.string().nullish(),
    transportCents: z.number().int().meta({ description: "Carrier net earnings for this deal (COM-03)" }),
    currencyCode: z.string().meta({ example: "EUR" }),
  })
  .meta({
    id: "CarrierPricing",
    description:
      "Earnings-only pricing view — commission and shipper total are never exposed to the carrier",
  });

/* ══ Contrepartie (jointure explicite, privacy PublicTripper) ═ */

export const BookingCounterpartSchema = z
  .object({
    id: ObjectIdSchema,
    firstName: z.string().nullish(),
    lastInitial: z.string().meta({ description: "Last-name initial, '' if absent (privacy)" }),
    avatarUrl: z.string().nullable(),
    publicSlug: z.string().nullable().meta({ description: "Public profile slug (/u/[slug]) — null for accounts without one (A45)" }),

    /**
     * D327 — LA RÉPUTATION DU RÔLE JOUÉ DANS CE DEAL.
     *
     * Elle est servie parce qu'une décision appartient à l'Expéditeur :
     * `confirmEarly` paie le Voyageur sur-le-champ et ferme son propre droit de
     * signaler. Il décidait jusqu'ici sur un prénom, une initiale, un avatar et
     * un lien — alors que la réputation est **publique** sur le profil que ce
     * lien ouvre. *Quand une décision appartient à quelqu'un, on l'informe ; on
     * ne décide pas à sa place par un barème* (c'est ce qui a fait écarter
     * R41.14 ④, qui aurait raccourci la fenêtre de l'Expéditeur).
     *
     * **Celle du RÔLE joué ici** : la réputation de Voyageur dans la vue
     * Expéditeur, celle d'Expéditeur dans la vue Voyageur. Beaucoup de membres
     * sont les deux, et servir la mauvaise serait un vrai bug.
     *
     * `null` quand le compte a été purgé (RGPD) ou n'a pas de page Voyageur.
     */
    reputation: PublicReputationSchema.nullable().meta({
      description:
        "Public reputation of the counterpart IN THE ROLE THEY PLAY IN THIS DEAL (D29 ①, REP-03) — level plus the " +
        "four facts, exactly as the public profile serves them. null when the account was erased or has no carrier page.",
    }),
  })
  .meta({
    id: "BookingCounterpart",
    description: "Minimal profile of the other party (explicit join — Booking has no Prisma relations)",
  });

/* ══ Jalons partagés par les deux vues ════════════════════════ */

const milestoneFields = {
  requestedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime().meta({ description: "requestedAt + 24h acceptance deadline" }),
  acceptedAt: z.iso.datetime().nullish(),
  pickedUpAt: z.iso.datetime().nullish(),
  deliveredAt: z.iso.datetime().nullish(),
  payoutDueAt: z.iso.datetime().nullish().meta({ description: "deliveredAt + D+4 (verification window end)" }),
  completedAt: z.iso.datetime().nullish(),
  completedBy: BookingActorSchema.nullish().meta({
    description: "SHIPPER = early confirmation, SYSTEM = D+4 auto-complete, ADMIN = mediation decision (D55) — the tracker wording depends on it (ANO-WEB-04)",
  }),
  closedAt: z.iso.datetime().nullish().meta({ description: "Set on DECLINED / EXPIRED / CANCELLED" }),
  closedBy: BookingActorSchema.nullish(),
  declineReason: z.string().nullish(),
  pickupRefusalReason: z.string().nullish().meta({ description: "Set when the carrier refused the parcel at pickup (PickupRefusalReason — B3/A40)" }),
  disputeTicket: z.string().nullish().meta({ example: "YAM-2041" }),
  disputedAt: z.iso.datetime().nullish(),
  payoutStatus: PayoutStatusSchema.nullish().meta({
    description: "Carrier payout state (B4/A68) — both roles read it; the transfer id is served to nobody",
  }),
  payoutSentAt: z.iso.datetime().nullish(),
  deliveryPhotoUrls: z.array(z.string()).meta({
    description: "Optional handover photos taken by the carrier at delivery (B4-PR3/A76) — served to both parties",
  }),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
};

/** B5/D53 — l'état de notation vu par CE rôle (le front reflète : bouton, « note envoyée », révélé). */
export const BookingRatingStateSchema = z
  .object({
    windowEndsAt: z.iso.datetime().nullable().meta({ description: "completedAt + 14 days" }),
    ratedByMe: z.boolean(),
    counterpartHasRated: z.boolean(),
    revealedAt: z.iso.datetime().nullable(),
    canRate: z.boolean().meta({ description: "COMPLETED, window open, not rated by me — the state machine verdict (canRate)" }),
  })
  .meta({ id: "BookingRatingState" });
export type BookingRatingState = z.infer<typeof BookingRatingStateSchema>;

/* ══ Prévisualisation d'annulation (ANN-01 — servie, jamais
      recalculée par le front : « le front reflète, ne décide
      jamais »). Présente quand `cancel` ∈ allowedActions. ═══════ */

export const CancellationPreviewSchema = z
  .object({
    refundCents: z.number().int().meta({
      description:
        "Amount returned to the shipper if they cancel NOW (full total while PENDING; ANN-01 scale once ACCEPTED)",
    }),
    retentionCents: z.number().int().meta({
      description: "totalShipperCents - refundCents (0 while full refund applies)",
    }),
    retentionPct: z.number().meta({
      description: "Retention percentage applied after the full-refund deadline (server parameter §13)",
    }),
    fullRefundUntil: z.iso.datetime().meta({
      description: "departureAt - 48h — cancelling before this instant refunds 100% (ANN-01/D39)",
    }),
    currencyCode: z.string(),
  })
  .meta({
    id: "CancellationPreview",
    description:
      "Server-computed ANN-01 preview shown before the shipper confirms a cancellation. " +
      "Informative snapshot at read time — the refund is recomputed at the actual cancel.",
  });
export type CancellationPreview = z.infer<typeof CancellationPreviewSchema>;

/* ══ Vues par rôle (listes blanches — A13) ════════════════════ */

export const ShipperBookingViewSchema = z
  .object({
    id: ObjectIdSchema,
    tripId: ObjectIdSchema,
    carrierId: ObjectIdSchema,
    status: BookingStatusSchema,

    trip: BookingTripSnapshotSchema,
    pricing: ShipperPricingSchema,
    parcel: BookingParcelSnapshotSchema,
    recipient: BookingRecipientSnapshotSchema,
    pickupPlace: BookingPlaceSnapshotSchema.nullish(),
    deliveryPlace: BookingPlaceSnapshotSchema.nullish(),
    carrier: BookingCounterpartSchema,

    ...milestoneFields,

    deliveryCode: z.string().nullable().meta({
      description:
        "6-digit delivery code, revealed to the shipper ONLY while the parcel is in transit (PICKED_UP) and only on " +
        "GET /deals/:id (never in lists — D43, AES-256-GCM at rest). null otherwise. Never present in any carrier payload.",
    }),
    codeRegenerationsLeft: z.number().int().meta({
      description: "MAX_CODE_REGENERATIONS (5) minus regenerations used — server is the only judge",
    }),

    pickup: BookingPickupInfoSchema.nullish(),
    trackingEvents: z.array(BookingTrackingEventSchema),

    allowedActions: z.array(BookingTransitionActionSchema).meta({
      description: "getAllowedActions(booking, 'SHIPPER') — drives the frontend CTAs",
    }),

    cancellationPreview: CancellationPreviewSchema.nullable().meta({
      description: "Non-null exactly when 'cancel' is in allowedActions (PENDING or ACCEPTED)",
    }),

    capturedAt: z.iso.datetime().nullish().meta({ description: "When the shipper's card was actually charged (at acceptance, D39)" }),
    refundedAt: z.iso.datetime().nullish(),
    refundAmountCents: z.number().int().nullish().meta({ description: "Amount returned (ANN-01 scale, plus a mediation refund or restitution); null when nothing was refunded" }),
    retentionDecision: RetentionDecisionViewSchema.nullish().meta({ description: "C-PR2 (D55 3A): how a held retention was arbitrated" }),
    retentionCents: z.number().int().nullish().meta({ description: "Late cancellation: amount retained (ANN-01), null otherwise" }),

    dispute: ShipperDisputeViewSchema.nullish().meta({
      description: "The dispute file — shipper only (A68); served while DISPUTED and after the decision (resolution), absent otherwise",
    }),

    rating: BookingRatingStateSchema.nullable().meta({ description: "null unless COMPLETED (B5)" }),

    disputeOpensAt: z.iso.datetime().nullable().meta({
      description:
        "PICKED_UP only: when the 'not delivered' dispute becomes possible (trip departure + 48h — B4/D51). " +
        "Served, never computed by the front (A72). null otherwise.",
    }),

    /**
     * D325 — LA FENÊTRE DE VÉRIFICATION, EN JOURS, TELLE QUE LE SERVEUR LA CONNAÎT.
     *
     * `payoutDueAt` juste au-dessus donne la DATE, et elle n'existe qu'APRÈS la
     * remise. Avant cela, cinq écrans Expéditeur énoncent la RÈGLE (« tu as N
     * jours pour t'assurer que tout va bien ») et l'écrivaient en toutes
     * lettres — **« trois jours » quand la fenêtre en valait quatre**, pendant
     * que le Voyageur lisait « J+4 » servi par `CarrierBookingView`.
     *
     * *Servir un nombre à un seul des deux côtés d'un même deal, c'est garantir
     * qu'ils liront deux choses.* Même champ, même source, les deux rôles.
     */
    payoutDelayDays: z.number().int().min(1).meta({
      description:
        "Days after handover during which the shipper can dispute; the payout waits for the end of that window (B4). " +
        "Served because it is a RULE the screen states before any date exists — after handover, payoutDueAt is the truth.",
    }),

    /**
     * D137 2A — LE DROIT DE PARTAGER LE SUIVI, SERVI.
     *
     * `TRACKING_ISSUABLE_STATUSES` garde l'endpoint côté deal-service ; les
     * fronts le DÉDUISAIENT du statut, et le site plus étroitement que le
     * serveur. Une troisième déduction sur le téléphone aurait donné trois
     * réponses à une question qui n'en a qu'une. Même raison que
     * `disputeOpensAt` juste au-dessus : servi, jamais calculé par le front.
     */
    canShareTracking: z.boolean().meta({
      description: "Whether POST /deals/:id/tracking-link would succeed for this deal — served, never deduced by a front (D137)",
    }),

    /**
     * D138 2A — QU'UN LIEN SOIT ACTIF EST UN FAIT, PAS UNE DÉDUCTION.
     *
     * Proposer « couper le lien » sans savoir s'il y a quelque chose à couper
     * serait une porte qui ne mène nulle part (D134). Le NOM dit la vérité :
     * le serveur sait qu'un lien a été CRÉÉ, jamais que le membre l'a envoyé —
     * la feuille de partage peut être refermée.
     *
     * Nul quand aucun lien n'est actif (jamais créé, ou coupé). Servi au
     * détail ET en liste : un même `null` qui voudrait dire « pas de lien »
     * ici et « on n'a pas regardé » là est le piège de D106.
     */
    trackingLinkIssuedAt: z.iso.datetime().nullable().meta({
      description: "When the currently ACTIVE tracking link was created; null when none is active (never issued, or revoked) — D138",
    }),
  })
  .meta({
    id: "ShipperBookingView",
    description: "Deal as seen by the shipper ('Mes envois')",
  });
export type ShipperBookingView = z.infer<typeof ShipperBookingViewSchema>;

export const CarrierBookingViewSchema = z
  .object({
    id: ObjectIdSchema,
    tripId: ObjectIdSchema,
    shipperId: ObjectIdSchema,
    status: BookingStatusSchema,

    trip: BookingTripSnapshotSchema,
    pricing: CarrierPricingSchema,
    parcel: BookingParcelSnapshotSchema,
    recipient: CarrierRecipientViewSchema,
    pickupPlace: BookingPlaceSnapshotSchema.nullish(),
    deliveryPlace: BookingPlaceSnapshotSchema.nullish(),
    shipper: BookingCounterpartSchema,

    ...milestoneFields,

    deliveryAttemptsLeft: z.number().int().meta({
      description: "MAX_DELIVERY_ATTEMPTS (3) minus attempts used — the code itself is NEVER exposed here",
    }),
    deliveryLockedUntil: z.iso.datetime().nullish().meta({
      description: "Anti brute-force lock (15 min after 3 failed attempts, server-side)",
    }),

    pickup: BookingPickupInfoSchema.nullish(),
    trackingEvents: z.array(BookingTrackingEventSchema),

    disputeCategory: DisputeCategorySchema.nullish().meta({
      description: "Why the shipper disputed (status DISPUTED) — the carrier sees the category, never the file (A68)",
    }),
    dispute: CarrierDisputeViewSchema.nullish().meta({
      description: "C-PR2 (D55): the carrier's view of the dispute — statement state, deadline, decision. Served while DISPUTED and after the decision.",
    }),
    retentionDecision: RetentionDecisionViewSchema.nullish().meta({ description: "C-PR2 (D55 3A): how a held retention was arbitrated" }),

    payoutAmountCents: z.number().int().nullish().meta({
      description: "Amount paid out to the carrier: the net at COMPLETED, the ANN-01 compensation at late CANCELLED (D50/A82)",
    }),
    retentionDisposition: z.enum(["CARRIER", "SHIPPER", "HELD_FOR_MEDIATION"]).nullish().meta({
      description: "Late cancellation only: the retention went to the carrier (compensation), back to the shipper (mediation, C-PR2) or is held for mediation (cancelled after departure, A81)",
    }),

    rating: BookingRatingStateSchema.nullable().meta({ description: "null unless COMPLETED (B5)" }),

    payoutBlocker: z.enum(["ACCOUNT_NOT_READY", "RETRYING"]).nullable().meta({
      description:
        "Coarse cause when payoutStatus = FAILED (A75): ACCOUNT_NOT_READY → finish the Stripe onboarding (CTA) · " +
        "RETRYING → provider-side error, retried automatically, nothing to do. Never the raw provider message. null otherwise.",
    }),

    /**
     * R41.14 / D323 — the verification window, in days, as the SERVER knows it.
     * The carrier front used to declare its own copy of `4` and show it on four
     * screens; the day an admin changes the setting, those screens would lie.
     * Where a DATE exists (after handover), read `payoutDueAt` instead.
     */
    payoutDelayDays: z.number().int().min(1).meta({
      description:
        "Days after handover during which the shipper can dispute; the payout waits for the end of that window (B4). " +
        "Served because it is a RULE the screen states before any date exists — after handover, payoutDueAt is the truth.",
    }),

    allowedActions: z.array(BookingTransitionActionSchema).meta({
      description: "getAllowedActions(booking, 'CARRIER') — drives the frontend CTAs",
    }),
  })
  .meta({
    id: "CarrierBookingView",
    description:
      "Deal as seen by the carrier — no delivery code, no code hash, no regeneration counter, no shipper total",
  });
export type CarrierBookingView = z.infer<typeof CarrierBookingViewSchema>;

/* ══ Requêtes ═════════════════════════════════════════════════ */

export const MyBookingsQuerySchema = z
  .object({
    status: BookingStatusSchema.optional().meta({ description: "Filter by status (exact match)" }),
  })
  .meta({ id: "MyBookingsQuery" });

export const TripDealsQuerySchema = z
  .object({
    tripId: ObjectIdSchema.meta({ description: "Trip whose deals are requested — must belong to the caller" }),
    status: BookingStatusSchema.optional(),
  })
  .meta({ id: "TripDealsQuery" });

/* ══ Réponses ═════════════════════════════════════════════════ */

/** GET /deals/:id — 200. La forme du deal dépend du rôle du lecteur. */
export const DealResponseSchema = z
  .object({
    success: z.literal(true),
    viewerRole: BookingViewerRoleSchema,
    deal: z.union([ShipperBookingViewSchema, CarrierBookingViewSchema]).meta({
      description: "ShipperBookingView when viewerRole=SHIPPER, CarrierBookingView when viewerRole=CARRIER",
    }),
  })
  .meta({ id: "DealResponse" });

/** GET /me/bookings — 200 (vue Shipper, 'Mes envois'). */
export const MyBookingsResponseSchema = z
  .object({
    success: z.literal(true),
    bookings: z.array(ShipperBookingViewSchema),
    count: z.number().int(),
  })
  .meta({ id: "MyBookingsResponse" });

/** GET /me/deals — 200 (vue Carrier, TOUS ses trajets — A44 : une lecture pour « Mes trajets », l'accueil et le badge). */
export const MyDealsResponseSchema = z
  .object({
    success: z.literal(true),
    deals: z.array(CarrierBookingViewSchema),
    count: z.number().int(),
  })
  .meta({ id: "MyDealsResponse" });

/** GET /deals?tripId= — 200 (vue Carrier, deals d'un de ses trips). */
export const TripDealsResponseSchema = z
  .object({
    success: z.literal(true),
    deals: z.array(CarrierBookingViewSchema),
    count: z.number().int(),
  })
  .meta({ id: "TripDealsResponse" });
