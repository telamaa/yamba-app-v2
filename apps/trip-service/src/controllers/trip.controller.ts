import type { Response, NextFunction, RequestHandler } from "express";
import prisma from "@packages/libs/prisma";
import { blocagePose, type BlocageDb } from "@packages/libs/blocage/load"; // D245 / BLO-07
import { recordTripView, tripViews, viewerKey } from "@packages/libs/redis/trip-stats";
import redis from "@packages/libs/redis";
import { AppError, AuthError, ForbiddenError, NotFoundError, ValidationError } from "@packages/error-handler";
import { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";
import { favoriteTripIds } from "../services/trip-favorite.service";
import imagekit from "../lib/imagekit";
import {
  computeMinPriceCents,
  computeHourLocal,
} from "../lib/trip-mappers";
import { triggerTripPublishedNotifications } from "../services/trigger-trip-notifications";
import {
  createTripSchema,
  updateTripSchema,
  formatZodError,
  completerLesCodesPays, // D140 1A
} from "../schemas/trip.schema";
import { codePaysAEcrire } from "@packages/country"; // D140 2A
// ⭐ Lot 2 — State machine : source de vérité des transitions
import {
  canPerform,
  getAllowedActions,
  getCarrierStatDeltas,
  clampedCarrierStats,
  type TripStatus,
} from "../services/trip-state-machine";
import { countActiveBookings, hasActiveBookings, tripIdsWithActiveBookings } from "../services/booking-queries";
// ⭐ A28 — gate de publication bi-moteur (D13/D14)
import {
  resolvePricingEngine,
  PRICING_GATE_MESSAGE,
  checkBagCapacity,
  pickPerKgFields,
} from "../services/pricing-gate";
import { chunkUpdateData } from "../lib/mongo-update-chunks";
import { publicTripWhere } from "../lib/public-visibility.rules";
import { lieuxPourLePublic } from "../lib/place-privacy.rules";
// ⭐ D128 — ce qui sort vers le propriétaire est DÉRIVÉ du contrat, jamais recopié
import { toOwnerTrip } from "../lib/owner-trip.dto";
import { changedTicketFacts, tripTicketRejectionReason, tripTicketStatusFromDocuments } from "../lib/ticket-status.rules";
import { computeComparablePriceCents, comparableParamsFromSettings, DEFAULT_COMPARABLE_PARAMS, type ComparableParams } from "@packages/pricing";
import { platformSettings } from "@packages/libs/settings/default";
import { withWriteConflictRetry } from "@packages/libs/prisma/write-conflict-retry";

// ─────────────────────────────────────────────
// A196 — une transition s'écrit sur l'état qu'elle a LU
// ─────────────────────────────────────────────
/**
 * La machine à états est la source de vérité des transitions (« un miroir exécutable de la spec »).
 * Mais `canPerform(trip, …)` juge l'état **lu**, et l'écriture qui suivait ne le rappelait pas :
 * `prisma.trip.update({ where: { id } })` écrit quel que soit l'état devenu. Deux gestes simultanés
 * (le Voyageur qui met en pause dans un onglet et annule dans l'autre, un double clic sur « Publier »)
 * passaient tous deux la garde, et le dernier écrivait — une transition jouée depuis un état qui
 * n'existait plus. Les compteurs publics suivaient deux fois.
 *
 * La condition porte donc sur le statut LU (et sur `isDeleted: false` : un brouillon supprimé entre-temps
 * ne se réveille pas). Quand la réservation du trajet est connue, elle est ajoutée : une réservation née
 * entre la garde et l'écriture fait échouer la condition — c'est ce qui tient D72 (on n'annule pas un
 * trajet dont un deal vient de naître). Le champ `reservedKg` peut être ABSENT sur un trajet d'avant
 * B2-PR1 (pitfall A34) : dans ce cas on ne l'ajoute pas au filtre, faute de quoi la transition serait
 * refusée pour toujours (le remède est `backfill-reserved-kg.ts`, pas un filtre qui ne matche jamais).
 */
async function ecrireTransition(
  trip: { id: string; status: string; reservedKg?: number | null },
  data: Record<string, unknown>,
  options: { surReservation?: boolean } = {}
): Promise<number> {
  const where: Record<string, unknown> = { id: trip.id, status: trip.status, isDeleted: false };
  if (options.surReservation && typeof trip.reservedKg === "number") where.reservedKg = trip.reservedKg;
  const ecrit = await withWriteConflictRetry(() => prisma.trip.updateMany({ where: where as never, data: data as never }));
  return ecrit.count;
}

/** Le refus quand la course est perdue : le front recharge le trajet et ses `allowedActions`. */
const trajetChange = () =>
  new AppError("This trip changed while you were acting on it. Reload it.", 409, true, {
    type: "trip",
    code: "TRIP_STATE_CHANGED",
  });

// ─────────────────────────────────────────────
// Helper interne : recalcule les champs dénormalisés
// ─────────────────────────────────────────────

function computeDenormalizedFields(input: {
  categoryConditions?: Array<{ priceAmountCents: number }>;
  pricePerKgCents?: number | null;
  departureAt?: Date | null;
  originTimezone?: string | null;
}, comparable: ComparableParams = DEFAULT_COMPARABLE_PARAMS): { minPriceCents: number | null; comparablePriceCents: number | null; departureHourLocal: number | null } {
  const minPriceCents = computeMinPriceCents(
    (input.categoryConditions ?? []) as any
  );
  // D33 — prix comparable (colis de référence 2 kg), PER_KG prime
  const comparablePriceCents = computeComparablePriceCents({
    pricePerKgCents: input.pricePerKgCents,
    minPriceCents,
  }, comparable);
  const departureHourLocal =
    input.departureAt && input.originTimezone
      ? computeHourLocal(input.departureAt, input.originTimezone)
      : input.departureAt
        ? computeHourLocal(input.departureAt, "Europe/Paris")
        : null;
  return { minPriceCents, comparablePriceCents, departureHourLocal };
}

// ─────────────────────────────────────────────
// ⭐ Lot 2 — Helpers lifecycle
// ─────────────────────────────────────────────

/**
 * Charge un trip et vérifie : existence, non-supprimé, ownership.
 * Un trip soft-deleted est traité comme inexistant (même message,
 * pour ne pas révéler son existence).
 */
async function findOwnedTrip(id: string, userId: string) {
  const trip = await prisma.trip.findUnique({ where: { id } });
  if (!trip || trip.isDeleted) {
    return { trip: null, error: "Trip not found.", code: "TRIP_NOT_FOUND" } as const;
  }
  if (trip.userId !== userId) {
    return { trip: null, error: "You do not own this trip.", code: "NOT_TRIP_OWNER" } as const;
  }
  return { trip, error: null, code: null } as const;
}

/**
 * Dette D-4 / D-2 de la recette API (08/09/2026) — ces deux refus partaient en **400** avec une
 * phrase anglaise et sans code : le client ne pouvait ni distinguer « ce trajet n'existe pas » de
 * « ce trajet n'est pas le vôtre », ni traduire le message. Ils prennent leur statut exact
 * (404 / 403, règle non négociable de la sémantique) et leur code.
 */
function ownershipError(code: "TRIP_NOT_FOUND" | "NOT_TRIP_OWNER", message: string) {
  return code === "TRIP_NOT_FOUND"
    ? new NotFoundError(message, { code })
    : new ForbiddenError(message, { code });
}

/**
 * Contexte lifecycle pour la state machine.
 * `hasActiveBookings`
 * // PR3 : requête réelle (booking-queries) — DISPUTED inclus (A20).)
 * n'existe pas — le branchement se fera dans trip-state-machine.ts.
 */
async function buildLifecycleCtx(tripId: string) {
  return { hasActiveBookings: await hasActiveBookings(tripId) };
}

/**
 * Applique les deltas de stats carrier calculés sur la TRANSITION
 * (from → to) — jamais sur le statut courant. Corrige le bug du
 * chemin PAUSED (publish +1 puis pause → cancel qui ne décrémentait pas).
 */
async function applyCarrierStatDeltas(
  userId: string,
  from: TripStatus,
  to: TripStatus | null
) {
  const deltas = getCarrierStatDeltas(from, to);
  if (!deltas) return;

  // A196 — lire les compteurs puis écrire une valeur absolue, c'est perdre l'un des deux gestes quand
  // deux transitions tombent ensemble (publier deux trajets à la même seconde). L'écriture est donc
  // conditionnée aux valeurs LUES, et relue tant qu'un autre est passé devant — trois tours au plus,
  // après quoi on renonce : un compteur public d'affichage ne vaut pas de faire échouer la transition,
  // qui, elle, est déjà écrite. Le cron de cohérence des statistiques repasse derrière.
  for (let essai = 0; essai < 3; essai++) {
    const carrierPage = await prisma.carrierPage.findUnique({
      where: { userId },
      select: { id: true, totalTripsPublished: true, totalTripsCancelled: true },
    });
    if (!carrierPage) return;

    // ANO-CRON-01 — on écrit une VALEUR bornée à zéro, pas un delta : un compteur public ne
    // descend jamais sous zéro, et un `{ increment }` sur un champ absent rendrait `null`.
    const valeurs = clampedCarrierStats(carrierPage, deltas);
    if (!valeurs) return;

    const ecrit = await withWriteConflictRetry(() =>
      prisma.carrierPage.updateMany({
        where: { id: carrierPage.id, totalTripsPublished: carrierPage.totalTripsPublished, totalTripsCancelled: carrierPage.totalTripsCancelled },
        data: valeurs,
      })
    );
    if (ecrit.count === 1) return;
  }
}

// ─────────────────────────────────────────────
// POST /api/trips
// ─────────────────────────────────────────────

export const createTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    // ── Zod validation (shape + intra-payload rules) ──
    const parsed = createTripSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new ValidationError(formatZodError(parsed.error)));
    }
    // D140 1A — le serveur complète le code pays à partir du nom. Le client
    // n'a plus à bien faire : 17 trajets sur 45 n'avaient que le nom.
    const data = completerLesCodesPays(parsed.data);
    const userId = req.user.id;
    const shouldPublish = data.publish === true;

    // ⭐ D31 — le gate profil/Stripe a MIGRÉ vers l'ACCEPTATION d'un deal
    // (deal-service, B2-PR2) : publier n'exige plus le KYC — on le demande
    // au moment où l'argent est réel. Le carrierPage ne sert plus ici qu'au
    // snapshot de note.
    const carrierPage = await prisma.carrierPage.findUnique({
      where: { userId },
      select: { id: true, ratingsAvg: true, ratingsCount: true },
    });

    if (shouldPublish) {
      // ⭐ A28 — UN moteur de pricing COMPLET est exigé pour publier, sur ce
      // chemin aussi (POST /trips + publish: true) — même vérité que
      // publishTrip et updateTrip.
      if (
        resolvePricingEngine({
          pricePerKgCents: data.pricePerKgCents,
          capacityKg: data.capacityKg,
          categoryConditions: data.categoryConditions as unknown[] | undefined,
        }) === null
      ) {
        return next(new ValidationError(PRICING_GATE_MESSAGE, { code: "PRICING_INCOMPLETE" }));
      }
      const bagIssue = checkBagCapacity(data);
      if (bagIssue) {
        return next(new ValidationError(bagIssue, { code: "BAGGAGE_INVALID" }));
      }
    }

    const { minPriceCents, comparablePriceCents, departureHourLocal } = computeDenormalizedFields({
      categoryConditions: data.categoryConditions,
      pricePerKgCents: data.pricePerKgCents,
      departureAt: data.departureAt ?? null,
      originTimezone: data.originTimezone ?? null,
    }, comparableParamsFromSettings(await platformSettings().get())); // D62

    const carrierRatingSnapshot =
      shouldPublish && carrierPage && carrierPage.ratingsCount > 0
        ? carrierPage.ratingsAvg
        : null;

    const trip = await prisma.trip.create({
      data: {
        userId,
        carrierPageId: carrierPage?.id ?? null,
        status: shouldPublish ? "PUBLISHED" : "DRAFT",
        currentStep: shouldPublish ? 3 : 1,
        transportMode: data.transportMode,
        tripType: data.tripType ?? "ONE_WAY",

        // ── Origin (Zod already trimmed + ISO uppercased) ──
        originLabel: data.originLabel ?? null,
        originPlaceId: data.originPlaceId ?? null,
        originCity: data.originCity,
        originCityCode: data.originCityCode ?? null,
        originRegion: data.originRegion ?? null,
        originRegionCode: data.originRegionCode ?? null,
        originCountry: data.originCountry ?? null,
        originCountryCode: data.originCountryCode ?? null,
        originLat: data.originLat ?? null,
        originLng: data.originLng ?? null,
        originTimezone: data.originTimezone ?? null,

        // ── Destination ──
        destinationLabel: data.destinationLabel ?? null,
        destinationPlaceId: data.destinationPlaceId ?? null,
        destinationCity: data.destinationCity,
        destinationCityCode: data.destinationCityCode ?? null,
        destinationRegion: data.destinationRegion ?? null,
        destinationRegionCode: data.destinationRegionCode ?? null,
        destinationCountry: data.destinationCountry ?? null,
        destinationCountryCode: data.destinationCountryCode ?? null,
        destinationLat: data.destinationLat ?? null,
        destinationLng: data.destinationLng ?? null,
        destinationTimezone: data.destinationTimezone ?? null,

        // ── Dates ──
        departureDateLocal: data.departureDateLocal ?? null,
        arrivalDateLocal: data.arrivalDateLocal ?? null,
        departureTimeLocal: data.departureTimeLocal ?? null,
        arrivalTimeLocal: data.arrivalTimeLocal ?? null,
        departureAt: data.departureAt ?? null,
        arrivalAt: data.arrivalAt ?? null,
        returnDepartureAt: data.returnDepartureAt ?? null,
        returnArrivalAt: data.returnArrivalAt ?? null,

        // ── Mode-specific ──
        flightType: data.flightType ?? null,
        trainTripType: data.trainTripType ?? null,
        carTripFlexibility: data.carTripFlexibility ?? null,
        flightLayoverCities: data.flightLayoverCities ?? [],
        trainStopCities: data.trainStopCities ?? [],
        travelReference: data.travelReference ?? null,

        // ── Conditions (legacy PER_CATEGORY) ──
        acceptedCategories: data.acceptedCategories ?? [],
        categoryConditions: data.categoryConditions ?? [],

        // ⭐ Moteur PER_KG (D13/D14/D19) — helper pur, testé : ces champs
        // avaient été oubliés ici en PR-B (trip publié à 0 €)
        ...pickPerKgFields(data),

        // ⭐ Lieux de remise / livraison
        pickupLocations: data.pickupLocations ?? [],
        deliveryLocations: data.deliveryLocations ?? [],

        handDeliveryOnly: data.handDeliveryOnly ?? false,
        instantBooking: data.instantBooking ?? false,
        currencyCode: data.currencyCode ?? "EUR",
        maxSlots: data.maxSlots ?? null,
        notes: data.notes ?? null,

        minPriceCents,
        comparablePriceCents,
        departureHourLocal,
        carrierRatingSnapshot,
        publishedAt: shouldPublish ? new Date() : null,
      },
      include: { documents: true },
    });

    if (shouldPublish && carrierPage) {
      await prisma.carrierPage.update({
        where: { id: carrierPage.id },
        data: { totalTripsPublished: { increment: 1 } },
      });
    }

    if (shouldPublish) {
      triggerTripPublishedNotifications(trip);
    }

    return res.status(201).json({
      success: true,
      message: shouldPublish ? "Trip published!" : "Draft saved.",
      trip: toOwnerTrip(trip),
    });
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// PUT /api/trips/:id
// ─────────────────────────────────────────────

export const updateTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { id } = req.params;
    const userId = req.user.id;

    // ── Zod validation (shape only — DB rules below) ──
    const parsed = updateTripSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new ValidationError(formatZodError(parsed.error)));
    }
    // D140 1A — même règle qu'à la création : le serveur complète le code pays
    // des côtés que le patch touche, et ne réveille pas ceux qu'il ignore.
    const { publish, ...data } = completerLesCodesPays(parsed.data);

    const { trip, error, code } = await findOwnedTrip(id, userId);
    if (!trip) return next(ownershipError(code, error));

    // ⭐ Lot 2 — La machine remplace le check ad hoc "CANCELLED".
    // Bloque désormais aussi COMPLETED / ARCHIVED, et (à terme) les
    // trips PUBLISHED/PAUSED avec réservations actives.
    const ctx = await buildLifecycleCtx(trip.id);
    const editCheck = canPerform(trip, "edit", ctx);
    if (!editCheck.allowed) {
      return next(new ValidationError(editCheck.reason, { code: "TRIP_NOT_EDITABLE" }));
    }

    // Build update payload: only include fields that were actually sent
    // (Zod has already trimmed strings and uppercased ISO codes).
    const updateData: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) updateData[key] = value;
    }

    const willRecomputePrice =
      "categoryConditions" in updateData || "pricePerKgCents" in updateData;
    const willRecomputeHour = "departureAt" in updateData || "originTimezone" in updateData;

    if (willRecomputePrice || willRecomputeHour) {
      const recomputed = computeDenormalizedFields({
        categoryConditions: updateData.categoryConditions ?? (trip.categoryConditions as any),
        pricePerKgCents: updateData.pricePerKgCents ?? trip.pricePerKgCents,
        departureAt: updateData.departureAt ?? trip.departureAt,
        originTimezone: updateData.originTimezone ?? trip.originTimezone,
      }, comparableParamsFromSettings(await platformSettings().get())); // D62
      if (willRecomputePrice) {
        updateData.minPriceCents = recomputed.minPriceCents;
        updateData.comparablePriceCents = recomputed.comparablePriceCents;
      }
      if (willRecomputeHour) updateData.departureHourLocal = recomputed.departureHourLocal;
    }

    if (publish === true && trip.status === "DRAFT") {
      // ⭐ Lot 2 — Guard machine (statut + date de départ non passée)
      const publishCheck = canPerform(trip, "publish", ctx);
      if (!publishCheck.allowed) {
        return next(new ValidationError(publishCheck.reason, { code: "TRIP_NOT_PUBLISHABLE" }));
      }

      // ⭐ D31 — plus de gate profil/Stripe à la publication (déplacé vers
      // l'acceptation, deal-service B2-PR2) ; seul le snapshot de note reste.
      const carrierPage = await prisma.carrierPage.findUnique({
        where: { userId },
        select: { ratingsAvg: true, ratingsCount: true },
      });

      // Locations gate: at least 1 pickup + 1 delivery
      const effectivePickup = updateData.pickupLocations ?? trip.pickupLocations ?? [];
      const effectiveDelivery = updateData.deliveryLocations ?? trip.deliveryLocations ?? [];
      if (effectivePickup.length === 0) {
        return next(new ValidationError("At least one pickup location is required to publish.", { code: "PUBLISH_PICKUP_REQUIRED" }));
      }
      if (effectiveDelivery.length === 0) {
        return next(new ValidationError("At least one delivery location is required to publish.", { code: "PUBLISH_DELIVERY_REQUIRED" }));
      }

      // ⭐ A28 — gate bi-moteur sur les valeurs EFFECTIVES (payload ?? trip).
      if (
        resolvePricingEngine({
          pricePerKgCents: updateData.pricePerKgCents ?? trip.pricePerKgCents,
          capacityKg: updateData.capacityKg ?? trip.capacityKg,
          categoryConditions: (updateData.categoryConditions ??
            trip.categoryConditions) as unknown[],
        }) === null
      ) {
        return next(new ValidationError(PRICING_GATE_MESSAGE, { code: "PRICING_INCOMPLETE" }));
      }
      const bagIssue = checkBagCapacity({
        capacityKg: updateData.capacityKg ?? trip.capacityKg,
        checkedBag23PriceCents: updateData.checkedBag23PriceCents ?? trip.checkedBag23PriceCents,
        cabinBag12PriceCents: updateData.cabinBag12PriceCents ?? trip.cabinBag12PriceCents,
      });
      if (bagIssue) {
        return next(new ValidationError(bagIssue, { code: "BAGGAGE_INVALID" }));
      }

      updateData.status = "PUBLISHED";
      updateData.publishedAt = new Date();
      updateData.currentStep = 3;
      updateData.carrierRatingSnapshot =
        carrierPage && carrierPage.ratingsCount > 0 ? carrierPage.ratingsAvg : null;

      // ⭐ Lot 2 — Deltas sur la transition DRAFT → PUBLISHED
      await applyCarrierStatDeltas(userId, trip.status, "PUBLISHED");
    }

    // ⭐ Atlas (tiers partagés) : « Pipeline length greater than 50 » — Prisma
    // émet une étape $set par champ quand des types composites sont présents.
    // On écrit par paquets ; la transition d'état part dans le dernier.
    const chunks = chunkUpdateData(updateData);
    let updated = trip as typeof trip & { documents: unknown[] };
    for (let i = 0; i < chunks.length; i++) {
      updated = (await prisma.trip.update({
        where: { id },
        data: chunks[i],
        include: { documents: true },
      })) as typeof updated;
    }

    // ANO-ADM-21 (A158, recette 02-ADMIN § 5.8) — la vérification d'un billet atteste des FAITS (date, villes) :
    // les changer rouvre la vérification. Les billets vérifiés repassent en attente, le badge tombe, la file les reprend.
    const factsChanged = changedTicketFacts(
      { departureAt: trip.departureAt, originCity: trip.originCity, destinationCity: trip.destinationCity },
      updateData
    );
    if (factsChanged.length > 0) {
      const reopened = await prisma.tripDocument.updateMany({
        where: { tripId: id, type: "TICKET_PROOF", status: "VERIFIED" },
        data: { status: "PENDING", verifiedAt: null, reviewedByAdminId: null },
      });
      if (reopened.count > 0) {
        await syncTripTicketStatus(id);
        updated = (await prisma.trip.findUnique({ where: { id }, include: { documents: true } })) as typeof updated;
      }
    }

    if (publish === true && trip.status === "DRAFT") {
      triggerTripPublishedNotifications(updated);
    }

    return res.status(200).json({
      success: true,
      message: "Trip updated.",
      trip: toOwnerTrip(updated),
    });
  } catch (error) {
    return next(error);
  }
};

/** ANO-ADM-19 — recalcule `ticketVerificationStatus` depuis les billets du trajet (source : `ticket-status.rules.ts`). */
async function syncTripTicketStatus(tripId: string): Promise<void> {
  const billets = await prisma.tripDocument.findMany({ where: { tripId, type: "TICKET_PROOF" }, select: { type: true, status: true } });
  const synthese = tripTicketStatusFromDocuments(billets.map((b) => ({ type: String(b.type), status: String(b.status) })));
  await prisma.trip.updateMany({ where: { id: tripId, NOT: { ticketVerificationStatus: synthese } }, data: { ticketVerificationStatus: synthese } });
}

// ─────────────────────────────────────────────
// POST /api/trips/:id/documents
// ─────────────────────────────────────────────

export const addTripDocuments = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { id } = req.params;
    const userId = req.user.id;

    const trip = await prisma.trip.findUnique({
      where: { id },
      include: { documents: { select: { id: true, fileId: true } } },
    });

    // ⭐ Lot 2 — soft-deleted = introuvable
    if (!trip || trip.isDeleted) return next(new NotFoundError("Trip not found.", { code: "TRIP_NOT_FOUND" }));
    if (trip.userId !== userId) return next(new ForbiddenError("You do not own this trip.", { code: "NOT_TRIP_OWNER" }));

    const { documents } = req.body as {
      documents: Array<{
        type: string;
        fileId: string;
        url: string;
        originalName?: string;
        mimeType?: string;
        sizeBytes?: number;
        title?: string;
        description?: string;
      }>;
    };

    if (!documents || !Array.isArray(documents) || documents.length === 0) {
      return next(new ValidationError("At least one document is required.", { code: "DOCUMENT_REQUIRED" }));
    }

    const existingFileIds = new Set(trip.documents.map((d) => d.fileId));
    const newDocuments = documents.filter((d) => !existingFileIds.has(d.fileId));

    if (newDocuments.length === 0) {
      const updatedTrip = await prisma.trip.findUnique({
        where: { id },
        include: { documents: true },
      });
      return res.status(200).json({
        success: true,
        message: "No new documents to add.",
        trip: updatedTrip === null ? null : toOwnerTrip(updatedTrip),
      });
    }

    const settings = await platformSettings().get(); // D62 — ex-SiteConfig
    const maxDocs = settings["documents.maxDocsPerTrip"];
    const currentCount = trip.documents.length;

    if (currentCount + newDocuments.length > maxDocs) {
      return next(new ValidationError(`Maximum ${maxDocs} documents per trip. Currently ${currentCount}.`, { code: "DOCUMENT_LIMIT_REACHED" }));
    }

    const maxSizeMb = settings["documents.maxDocSizeMb"];
    for (const doc of newDocuments) {
      if (!doc.type || !doc.fileId || !doc.url) {
        return next(new ValidationError("Each document must have type, fileId, and url.", { code: "DOCUMENT_INCOMPLETE" }));
      }
      if (doc.sizeBytes && doc.sizeBytes > maxSizeMb * 1024 * 1024) {
        return next(new ValidationError(`Document "${doc.originalName}" exceeds ${maxSizeMb}MB limit.`, { code: "DOCUMENT_TOO_LARGE" }));
      }
    }

    const created = await prisma.tripDocument.createMany({
      data: newDocuments.map((doc) => ({
        tripId: id,
        uploadedByUserId: userId,
        type: doc.type as any,
        fileId: doc.fileId,
        url: doc.url,
        originalName: doc.originalName ?? null,
        mimeType: doc.mimeType ?? null,
        sizeBytes: doc.sizeBytes ?? null,
        title: doc.title?.trim() ?? null,
        description: doc.description?.trim() ?? null,
        status: "PENDING",
      })),
    });

    const hasTicket = newDocuments.some((d) => d.type === "TICKET_PROOF");
    // C-PR4 (D57 1A) — un billet rejeté peut être redéposé : le trajet repasse en attente de vérification.
    // ANO-ADM-19 (recette 02-ADMIN § 5.8) — le statut est la synthèse des billets : un nouveau dépôt sur un trajet
    // déjà vérifié le laisse vérifié, sur un trajet rejeté ou sans billet le passe en attente.
    if (hasTicket) await syncTripTicketStatus(id);

    const updatedTrip = await prisma.trip.findUnique({
      where: { id },
      include: { documents: true },
    });

    return res.status(201).json({
      success: true,
      message: `${created.count} document(s) added.`,
      trip: updatedTrip === null ? null : toOwnerTrip(updatedTrip),
    });
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// DELETE /api/trips/:id/documents/:documentId
// ─────────────────────────────────────────────

export const removeTripDocument = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { id, documentId } = req.params;
    const userId = req.user.id;

    const trip = await prisma.trip.findUnique({
      where: { id },
      include: { documents: { select: { id: true, type: true } } },
    });
    // ⭐ Lot 2 — soft-deleted = introuvable
    if (!trip || trip.isDeleted) return next(new NotFoundError("Trip not found.", { code: "TRIP_NOT_FOUND" }));
    if (trip.userId !== userId) return next(new ForbiddenError("You do not own this trip.", { code: "NOT_TRIP_OWNER" }));

    const doc = await prisma.tripDocument.findUnique({ where: { id: documentId } });
    // Dette D-3 (recette API 08/09/2026, fiche API-TRIP-18) — une suppression est IDEMPOTENTE :
    // rejouée, elle répond 200 « déjà supprimé » au lieu d'un 400. Le second clic d'un Voyageur,
    // ou un rejeu réseau, ne doit pas ressembler à une erreur de saisie. C'est déjà la convention
    // de la route voisine (`DELETE /uploads/imagekit/:fileId` → « File was already deleted. »).
    // Un document appartenant à un AUTRE trajet est traité comme absent : l'appelant ne peut pas
    // distinguer « n'a jamais existé » de « déjà supprimé », et rien n'est touché.
    if (!doc || doc.tripId !== id) {
      return res.status(200).json({ success: true, message: "Document was already removed." });
    }

    // La base d'abord : elle est la source de vérité. Si l'appel à ImageKit échoue, il reste un
    // fichier orphelin chez le fournisseur (sans conséquence) plutôt qu'une ligne qui pointe vers
    // un fichier disparu — l'inverse de l'ordre précédent.
    await prisma.tripDocument.delete({ where: { id: documentId } });

    if (doc.fileId) {
      try {
        await imagekit.deleteFile(doc.fileId);
      } catch (err: any) {
        console.warn(`[ImageKit] Failed to delete file ${doc.fileId}:`, err?.message);
      }
    }

    // ANO-ADM-19 — supprimer le billet vérifié retire le badge, même si d'autres billets (en attente, rejetés) restent :
    // avant, le trajet ne revenait à « non soumis » que sans AUCUN billet, et gardait « vérifié » sinon.
    if (doc.type === "TICKET_PROOF") await syncTripTicketStatus(id);

    return res.status(200).json({ success: true, message: "Document removed." });
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// ⭐ Lot 2 — Internes : cancel et soft delete
// ─────────────────────────────────────────────

async function performCancel(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

  const { id } = req.params;
  const userId = req.user.id;

  const { trip, error, code } = await findOwnedTrip(id, userId);
  if (!trip) return next(ownershipError(code, error));

  const ctx = await buildLifecycleCtx(trip.id);
  const check = canPerform(trip, "cancel", ctx);
  if (!check.allowed) {
    // D72 — le refus dû à un deal vivant est un conflit métier typé : le front
    // affiche « annule d'abord tes deals » avec leur nombre, pas une erreur de saisie.
    if (ctx.hasActiveBookings) {
      const activeDeals = await countActiveBookings(trip.id);
      return next(
        new AppError(check.reason ?? "This trip still has active deals.", 409, true, {
          type: "trip",
          code: "TRIP_HAS_ACTIVE_DEALS",
          activeDeals,
        })
      );
    }
    return next(new ValidationError(check.reason, { code: "TRIP_TRANSITION_NOT_ALLOWED" }));
  }

  const ecrit = await ecrireTransition(trip, { status: "CANCELLED", cancelledAt: new Date() }, { surReservation: true });
  if (ecrit !== 1) {
    // A196 — course perdue. Si c'est un deal qui vient de naître, le refus reste celui de D72 (avec son
    // décompte) ; sinon le trajet a changé d'état. Dans les deux cas, une réponse métier, jamais un 500.
    const vivants = await countActiveBookings(trip.id);
    if (vivants > 0) {
      return next(new AppError("This trip still has active deals.", 409, true, { type: "trip", code: "TRIP_HAS_ACTIVE_DEALS", activeDeals: vivants }));
    }
    return next(trajetChange());
  }

  // ⭐ Deltas sur la transition (corrige le chemin PAUSED → cancel)
  await applyCarrierStatDeltas(userId, trip.status as TripStatus, "CANCELLED");

  return res.status(200).json({ success: true, message: "Trip cancelled." });
}

async function performSoftDelete(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

  const { id } = req.params;
  const userId = req.user.id;

  const { trip, error, code } = await findOwnedTrip(id, userId);
  if (!trip) return next(ownershipError(code, error));

  const ctx = await buildLifecycleCtx(trip.id);
  const check = canPerform(trip, "delete", ctx);
  if (!check.allowed) return next(new ValidationError(check.reason, { code: "TRIP_TRANSITION_NOT_ALLOWED" }));

  // ⭐ Soft delete — le statut reste DRAFT, le trip sort de toutes
  // les listes via le filtre isDeleted. Plus de hard delete : les
  // documents et références (messages, liens) restent cohérents.
  if ((await ecrireTransition(trip, { isDeleted: true, deletedAt: new Date() })) !== 1) return next(trajetChange());

  return res.status(200).json({ success: true, message: "Draft deleted." });
}

// ─────────────────────────────────────────────
// DELETE /api/trips/:id
// ⭐ Lot 2 — Dispatch : ?hard=true → soft delete (brouillons),
// sinon alias backward-compat de cancel (comme resolveSectionKey).
// AVANT : ?hard était ignoré et "Supprimer le brouillon" produisait
// en réalité un trajet CANCELLED visible dans l'Historique.
// ─────────────────────────────────────────────

export const deleteTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.query.hard === "true") {
      return await performSoftDelete(req, res, next);
    }
    return await performCancel(req, res, next);
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// POST /api/trips/:id/cancel
// ⭐ Lot 2 — Endpoint explicite (le DELETE reste en alias)
// ─────────────────────────────────────────────

export const cancelTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    return await performCancel(req, res, next);
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// POST /api/trips/:id/archive
// ⭐ Lot 2 — NOUVEAU. One-way (pas de désarchivage MVP).
// Remplace le toast fake côté front.
// ─────────────────────────────────────────────

export const archiveTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { id } = req.params;
    const userId = req.user.id;

    const { trip, error, code } = await findOwnedTrip(id, userId);
    if (!trip) return next(ownershipError(code, error));

    const ctx = await buildLifecycleCtx(trip.id);
    const check = canPerform(trip, "archive", ctx);
    if (!check.allowed) return next(new ValidationError(check.reason, { code: "TRIP_TRANSITION_NOT_ALLOWED" }));

    if ((await ecrireTransition(trip, { status: "ARCHIVED", archivedAt: new Date() })) !== 1) return next(trajetChange());

    // COMPLETED/CANCELLED → ARCHIVED : hors pool public, aucun delta.

    return res.status(200).json({ success: true, message: "Trip archived." });
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// POST /api/trips/:id/restore
// ─────────────────────────────────────────────

export const restoreTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { id } = req.params;
    const userId = req.user.id;

    const { trip, error, code } = await findOwnedTrip(id, userId);
    if (!trip) return next(ownershipError(code, error));

    // ⭐ Lot 2 — Machine : CANCELLED → DRAFT, date non passée
    const ctx = await buildLifecycleCtx(trip.id);
    const check = canPerform(trip, "restore", ctx);
    if (!check.allowed) return next(new ValidationError(check.reason, { code: "TRIP_TRANSITION_NOT_ALLOWED" }));

    if ((await ecrireTransition(trip, { status: "DRAFT", cancelledAt: null })) !== 1) return next(trajetChange());

    return res.status(200).json({ success: true, message: "Trip restored as draft." });
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// GET /api/trips/:id
// ⭐ Lot 2 — FIX SÉCURITÉ : ownership check (avant, n'importe quel
// utilisateur authentifié pouvait lire le DTO privé d'autrui).
// La route publique filtrée reste GET /trips/:id/public.
// ─────────────────────────────────────────────

export const getTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { id } = req.params;
    const userId = req.user.id;

    const trip = await prisma.trip.findUnique({
      where: { id },
      include: {
        documents: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatar: { select: { url: true } },
          },
        },
        carrierPage: {
          select: {
            id: true,
            name: true,
            ratingsAvg: true,
            ratingsCount: true,
            isVerified: true,
          },
        },
      },
    });

    if (!trip || trip.isDeleted) return next(new NotFoundError("Trip not found.", { code: "TRIP_NOT_FOUND" }));
    if (trip.userId !== userId) return next(new ForbiddenError("You do not own this trip.", { code: "NOT_TRIP_OWNER" }));

    // ⭐ Lot 2 — Le front affichera exactement ce que l'API autorise
    const ctx = await buildLifecycleCtx(trip.id);
    const allowedActions = getAllowedActions(trip, ctx);

    return res.status(200).json({
      success: true,
      trip: toOwnerTrip(trip, {
        allowedActions,
        // ⭐ D129 1A — même règle, même source : la synthèse des billets.
        ticketRejectionReason: tripTicketRejectionReason(
          trip.documents.map((d) => ({
            type: String(d.type),
            status: String(d.status),
            rejectionReason: d.rejectionReason,
            rejectedAt: d.rejectedAt,
          })),
          { status: String(trip.status), isDeleted: trip.isDeleted, departureAt: trip.departureAt },
          new Date()
        ),
      }),
    });
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// GET /api/trips/my
// ─────────────────────────────────────────────

export const getMyTrips = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const userId = req.user.id;
    const { status } = req.query;

    // ⭐ Lot 2 — les trips soft-deleted n'apparaissent plus jamais
    const where: any = { userId, isDeleted: false };
    if (status && typeof status === "string") {
      where.status = status.toUpperCase();
    }

    const trips = await prisma.trip.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        // ⭐ D129 2B — `rejectionReason` et `rejectedAt` ENTRENT dans le select :
        // sans eux, le motif du refus ne pouvait pas arriver jusqu'à l'écran,
        // même déclaré au contrat (troisième forme du même défaut en deux
        // jours — D127 au type, D128 à la déclaration, ici à la REQUÊTE).
        documents: {
          select: { id: true, type: true, status: true, url: true, rejectionReason: true, rejectedAt: true },
        },
      },
    });

    // ⭐ D128 3A — la dette que le commentaire précédent nommait est payée :
    // une seule lecture des réservations pour toute la liste, là où il y avait
    // un `booking.count` par trajet. L'absence d'un id vaut « aucune ».
    const avecReservation = await tripIdsWithActiveBookings(trips.map((t) => t.id));
    // Un SEUL instant pour toute la liste : deux trajets de la même page ne se
    // jugent pas à deux moments différents (A199, le déterminisme).
    const maintenant = new Date();

    // ⭐ D128 1A — ce qui sort est DÉRIVÉ du contrat, jamais l'objet Prisma.
    const withActions = trips.map((t) =>
      toOwnerTrip(t, {
        allowedActions: getAllowedActions(t, {
          hasActiveBookings: avecReservation.has(t.id),
        }),
        // ⭐ D129 1A — le motif accompagne la SYNTHÈSE, et il se calcule ici.
        ticketRejectionReason: tripTicketRejectionReason(
          t.documents.map((d) => ({
            type: String(d.type),
            status: String(d.status),
            rejectionReason: d.rejectionReason,
            rejectedAt: d.rejectedAt,
          })),
          { status: String(t.status), isDeleted: t.isDeleted, departureAt: t.departureAt },
          maintenant
        ),
      })
    );

    return res.status(200).json({ success: true, trips: withActions, count: withActions.length });
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// POST /api/trips/:id/publish
// ─────────────────────────────────────────────

export const publishTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { id } = req.params;
    const userId = req.user.id;

    const { trip, error, code } = await findOwnedTrip(id, userId);
    if (!trip) return next(ownershipError(code, error));

    // ⭐ Lot 2 — Machine : DRAFT uniquement + date de départ future
    const ctx = await buildLifecycleCtx(trip.id);
    const check = canPerform(trip, "publish", ctx);
    if (!check.allowed) return next(new ValidationError(check.reason, { code: "TRIP_TRANSITION_NOT_ALLOWED" }));

    // ⭐ D31 — plus de gate profil/Stripe à la publication (déplacé vers
    // l'acceptation, deal-service B2-PR2) ; seul le snapshot de note reste.
    const carrierPage = await prisma.carrierPage.findUnique({
      where: { userId },
      select: { ratingsAvg: true, ratingsCount: true },
    });

    if (!trip.transportMode) {
      return next(new ValidationError("Transport mode is required to publish.", { code: "PUBLISH_MODE_REQUIRED" }));
    }
    if (!trip.originCity || !trip.destinationCity) {
      return next(new ValidationError("Origin and destination are required to publish.", { code: "PUBLISH_ROUTE_REQUIRED" }));
    }
    if (!trip.departureAt) {
      return next(new ValidationError("Departure date is required to publish.", { code: "PUBLISH_DEPARTURE_REQUIRED" }));
    }
    // D140 2A — ON NE PUBLIE PAS UN TRAJET DONT ON NE SAIT PAS DIRE LE PAYS.
    //
    // La déduction de D140 1A a déjà tourné à l'écriture : ce refus ne tombe
    // donc que si NI le code NI un nom reconnaissable n'existent — c'est-à-dire
    // quand le trajet ne sait réellement pas où il va. Un membre qui a tapé
    // « Brazzaville » sans passer par Places reste publiable.
    const paysOrigine = codePaysAEcrire({ code: trip.originCountryCode, nom: trip.originCountry });
    const paysDestination = codePaysAEcrire({ code: trip.destinationCountryCode, nom: trip.destinationCountry });
    if (!paysOrigine || !paysDestination) {
      return next(new ValidationError("The country of origin and destination are required to publish.", { code: "PUBLISH_COUNTRY_REQUIRED" }));
    }
    // ⭐ A28 — UN moteur de pricing COMPLET est exige pour publier.
    const pricingEngine = resolvePricingEngine({
      pricePerKgCents: trip.pricePerKgCents,
      capacityKg: trip.capacityKg,
      categoryConditions: trip.categoryConditions as unknown[],
    });
    if (pricingEngine === null) {
      return next(new ValidationError(PRICING_GATE_MESSAGE, { code: "PRICING_INCOMPLETE" }));
    }
    const bagIssue = checkBagCapacity(trip);
    if (bagIssue) {
      return next(new ValidationError(bagIssue, { code: "BAGGAGE_INVALID" }));
    }
    // Les categories n'existent que pour le moteur legacy (la famille D14 les remplace)
    if (
      pricingEngine === "PER_CATEGORY" &&
      (!trip.acceptedCategories || trip.acceptedCategories.length === 0)
    ) {
      return next(new ValidationError("At least one parcel category must be accepted.", { code: "PUBLISH_CATEGORY_REQUIRED" }));
    }

    // ⭐ Locations gate
    if (!trip.pickupLocations || trip.pickupLocations.length === 0) {
      return next(new ValidationError("At least one pickup location is required to publish.", { code: "PUBLISH_PICKUP_REQUIRED" }));
    }
    if (!trip.deliveryLocations || trip.deliveryLocations.length === 0) {
      return next(new ValidationError("At least one delivery location is required to publish.", { code: "PUBLISH_DELIVERY_REQUIRED" }));
    }

    const carrierRatingSnapshot =
      carrierPage && carrierPage.ratingsCount > 0 ? carrierPage.ratingsAvg : null;

    // ANO-API-11 (recette API 08/09/2026) — INVARIANT : un trajet publié porte toujours son
    // prix comparable (D33). Le tri par prix s'appuie dessus ; un trajet qui en manquait
    // sortait purement et simplement des résultats, et `totalCount` le cachait. Les champs
    // dénormalisés sont donc recalculés ICI, au moment où le trajet devient visible — même
    // s'il a été créé avant D33, ou par un chemin qui les aurait oubliés.
    const denormalized = computeDenormalizedFields(
      {
        pricePerKgCents: trip.pricePerKgCents,
        categoryConditions: trip.categoryConditions as Array<{ priceAmountCents: number }>,
        departureAt: trip.departureAt,
        originTimezone: trip.originTimezone,
      },
      comparableParamsFromSettings(await platformSettings().get())
    );

    const publie = await ecrireTransition(trip, {
      status: "PUBLISHED",
      publishedAt: new Date(),
      currentStep: 3,
      carrierRatingSnapshot,
      minPriceCents: denormalized.minPriceCents,
      comparablePriceCents: denormalized.comparablePriceCents,
      departureHourLocal: denormalized.departureHourLocal,
    });
    // A196 — un double clic sur « Publier » publiait deux fois : deux incréments du compteur public et
    // DEUX vagues de notifications aux membres abonnés au corridor. Seul le gagnant continue.
    if (publie !== 1) return next(trajetChange());
    const publishedTrip = await prisma.trip.findUniqueOrThrow({ where: { id } });

    // ⭐ Lot 2 — Deltas sur la transition
    await applyCarrierStatDeltas(userId, trip.status as TripStatus, "PUBLISHED");

    triggerTripPublishedNotifications(publishedTrip);

    return res.status(200).json({ success: true, message: "Trip published!" });
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// POST /api/trips/:id/unpublish
// ─────────────────────────────────────────────

export const unpublishTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { id } = req.params;
    const userId = req.user.id;

    const { trip, error, code } = await findOwnedTrip(id, userId);
    if (!trip) return next(ownershipError(code, error));

    // ⭐ Lot 2 — Machine : PUBLISHED/PAUSED → DRAFT, interdit avec
    // réservations actives (guard prêt pour le chantier Booking).
    const ctx = await buildLifecycleCtx(trip.id);
    const check = canPerform(trip, "unpublish", ctx);
    if (!check.allowed) return next(new ValidationError(check.reason, { code: "TRIP_TRANSITION_NOT_ALLOWED" }));

    if ((await ecrireTransition(trip, { status: "DRAFT", publishedAt: null, currentStep: 1 })) !== 1) return next(trajetChange());

    // ⭐ Deltas : décrémente aussi depuis PAUSED (corrige le bug stats)
    await applyCarrierStatDeltas(userId, trip.status as TripStatus, "DRAFT");

    return res.status(200).json({ success: true, message: "Trip reverted to draft." });
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// POST /api/trips/:id/pause
// ─────────────────────────────────────────────

export const pauseTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { id } = req.params;
    const userId = req.user.id;

    const { trip, error, code } = await findOwnedTrip(id, userId);
    if (!trip) return next(ownershipError(code, error));

    const ctx = await buildLifecycleCtx(trip.id);
    const check = canPerform(trip, "pause", ctx);
    if (!check.allowed) return next(new ValidationError(check.reason, { code: "TRIP_TRANSITION_NOT_ALLOWED" }));

    if ((await ecrireTransition(trip, { status: "PAUSED" })) !== 1) return next(trajetChange());

    // PUBLISHED → PAUSED : reste dans le pool public, aucun delta.

    return res.status(200).json({ success: true, message: "Trip paused." });
  } catch (error) {
    return next(error);
  }
};

// ─────────────────────────────────────────────
// POST /api/trips/:id/resume
// ─────────────────────────────────────────────

export const resumeTrip = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { id } = req.params;
    const userId = req.user.id;

    const { trip, error, code } = await findOwnedTrip(id, userId);
    if (!trip) return next(ownershipError(code, error));

    // ⭐ Lot 2 — Machine : PAUSED → PUBLISHED, date non passée
    const ctx = await buildLifecycleCtx(trip.id);
    const check = canPerform(trip, "resume", ctx);
    if (!check.allowed) return next(new ValidationError(check.reason, { code: "TRIP_TRANSITION_NOT_ALLOWED" }));

    if ((await ecrireTransition(trip, { status: "PUBLISHED" })) !== 1) return next(trajetChange());

    // PAUSED → PUBLISHED : reste dans le pool public, aucun delta.

    return res.status(200).json({ success: true, message: "Trip resumed." });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /trips/:id/public
 */
/** Compte la vue (une par visiteur et par jour) puis renvoie le total ; undefined si Redis est absent. */
async function countPublicView(req: Parameters<RequestHandler>[0], trip: { id: string; originCity: string | null; destinationCity: string | null }): Promise<number | undefined> {
  try {
    const userId = (req as { user?: { id?: string } }).user?.id ?? null;
    await recordTripView(redis, { tripId: trip.id, originCity: trip.originCity, destinationCity: trip.destinationCity, viewer: viewerKey(userId, req.ip ?? null, req.headers["user-agent"] ?? null), now: new Date() });
    return (await tripViews(redis, [trip.id])).get(trip.id) ?? 0;
  } catch {
    return undefined;
  }
}

export const getPublicTrip: RequestHandler = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!id || !/^[a-f0-9]{24}$/i.test(id)) {
      next(new ValidationError("Invalid trip id.", { code: "INVALID_ID" }));
      return;
    }

    // ANO-API-02 — la visibilité est DANS la requête : un trajet masqué, dépublié ou
    // supprimé est introuvable au même prix qu'un trajet inexistant (aucune jointure
    // chargée pour rien). `findFirst` car `findUnique` n'accepte pas de critère non unique.
    const trip = await prisma.trip.findFirst({
      where: publicTripWhere(id),
      include: {
        user: {
          select: {
            id: true,
            publicSlug: true,
            firstName: true,
            lastName: true,
            createdAt: true,
            avatar: { select: { url: true } },
            carrierPage: {
              select: {
                id: true,
                name: true,
                bio: true,
                isVerified: true,
                isSuperCarrier: true,
                reputationLevel: true, // D141 1A
                ratingsAvg: true,
                ratingsCount: true,
                totalTripsPublished: true,
                totalParcelsCarried: true,
              },
            },
          },
        },
      },
    });

    if (!trip) {
      // D-5 : un seul corps d'erreur pour toute la plateforme — le 404 passe par le middleware.
      // Les deux branches restent indiscernables en temps (ANO-API-02) : même chemin, même coût.
      return next(new NotFoundError("Trip not found.", { code: "TRIP_NOT_FOUND" }));
    }
    // Ceinture et bretelles : le filtre ci-dessus est la garde (il rend les deux cas
    // indiscernables en temps) ; ce test reste au cas où la requête évoluerait.
    if (trip.isDeleted || trip.status !== "PUBLISHED" || (trip as { hiddenByAdminAt?: Date | null }).hiddenByAdminAt /* C-PR4 (D57) : masqué par Yamba */) {
      // D-5 : un seul corps d'erreur pour toute la plateforme — le 404 passe par le middleware.
      // Les deux branches restent indiscernables en temps (ANO-API-02) : même chemin, même coût.
      return next(new NotFoundError("Trip not found.", { code: "TRIP_NOT_FOUND" }));
    }

    const carrierPage = trip.user.carrierPage;

    const publicDto = {
      id: trip.id,
      status: trip.status,
      transportMode: trip.transportMode,
      tripType: trip.tripType,

      origin: {
        label: trip.originLabel,
        placeId: trip.originPlaceId,
        city: trip.originCity,
        cityCode: trip.originCityCode,
        region: trip.originRegion,
        regionCode: trip.originRegionCode,
        country: trip.originCountry,
        countryCode: trip.originCountryCode,
        lat: trip.originLat,
        lng: trip.originLng,
        timezone: trip.originTimezone,
      },
      destination: {
        label: trip.destinationLabel,
        placeId: trip.destinationPlaceId,
        city: trip.destinationCity,
        cityCode: trip.destinationCityCode,
        region: trip.destinationRegion,
        regionCode: trip.destinationRegionCode,
        country: trip.destinationCountry,
        countryCode: trip.destinationCountryCode,
        lat: trip.destinationLat,
        lng: trip.destinationLng,
        timezone: trip.destinationTimezone,
      },

      dates: {
        departureAt: trip.departureAt,
        arrivalAt: trip.arrivalAt,
        returnDepartureAt: trip.returnDepartureAt,
        returnArrivalAt: trip.returnArrivalAt,
        departureDateLocal: trip.departureDateLocal,
        arrivalDateLocal: trip.arrivalDateLocal,
        departureTimeLocal: trip.departureTimeLocal,
        arrivalTimeLocal: trip.arrivalTimeLocal,
      },

      flightType: trip.flightType,
      trainTripType: trip.trainTripType,
      carTripFlexibility: trip.carTripFlexibility,
      flightLayoverCities: trip.flightLayoverCities,
      trainStopCities: trip.trainStopCities,
      travelReference: trip.travelReference,

      acceptedCategories: trip.acceptedCategories,
      categoryConditions: trip.categoryConditions,

      /**
       * ⭐ Lieux de remise / livraison — D232 (3c) : LE NOM EST PUBLIC, LA
       * PRÉCISION NE L'EST PAS.
       *
       * Ces deux tableaux partaient TELS QUELS, `details` compris — un champ de
       * texte libre de 120 caractères, lisible par n'importe quel visiteur sans
       * compte, avant toute réservation. Un Voyageur qui y écrivait son adresse
       * la publiait sans le savoir.
       */
      pickupLocations: lieuxPourLePublic(trip.pickupLocations),
      deliveryLocations: lieuxPourLePublic(trip.deliveryLocations),

      handDeliveryOnly: trip.handDeliveryOnly,
      instantBooking: trip.instantBooking,
      currencyCode: trip.currencyCode,
      notes: trip.notes,

      maxSlots: trip.maxSlots,
      bookedSlots: trip.bookedSlots,
      remainingSlots:
        trip.maxSlots != null
          ? Math.max(0, trip.maxSlots - trip.bookedSlots)
          : null,

      minPriceCents: trip.minPriceCents,

      // ⭐ Moteur PER_KG (D13/D14/D19) — contrat trip-public.schema.ts
      pricePerKgCents: trip.pricePerKgCents,
      capacityKg: trip.capacityKg,
      reservedKg: trip.reservedKg,
      remainingKg:
        trip.capacityKg != null ? Math.max(0, trip.capacityKg - (trip.reservedKg ?? 0)) : null,
      checkedBag23PriceCents: trip.checkedBag23PriceCents,
      cabinBag12PriceCents: trip.cabinBag12PriceCents,
      familyConditions: trip.familyConditions,

      ticketVerified: trip.ticketVerificationStatus === "VERIFIED",
      // D5 / C-PR6 (D59) — vues dédoublonnées par visiteur et par jour ; absent si Redis indisponible (jamais un 500 pour un compteur)
      viewsCount: await countPublicView(req, trip),

      tripper: {
        id: trip.user.id,
        publicSlug: trip.user.publicSlug,
        firstName: trip.user.firstName,
        lastInitial: trip.user.lastName ? trip.user.lastName.charAt(0).toUpperCase() : "",
        avatarUrl: trip.user.avatar?.url ?? null,
        memberSince: trip.user.createdAt,
        carrier: carrierPage
          ? {
            id: carrierPage.id,
            name: carrierPage.name,
            bio: carrierPage.bio,
            isVerified: carrierPage.isVerified,
            isSuperCarrier: carrierPage.isSuperCarrier,
            // D141 1A — « NEW » quand la dénormalisation n'a pas encore
            // tourné : c'est le niveau de départ, pas une absence.
            reputationLevel: (carrierPage.reputationLevel ?? "NEW") as "NEW" | "CONFIRMED" | "TOP",
            ratingsAvg: carrierPage.ratingsAvg,
            ratingsCount: carrierPage.ratingsCount,
            totalTripsPublished: carrierPage.totalTripsPublished,
            totalParcelsCarried: carrierPage.totalParcelsCarried,
          }
          : null,
      },

      publishedAt: trip.publishedAt,
      // D46 — isOptionallyAuthenticated : connecté → son favori, visiteur → false
      isFavorite: (await favoriteTripIds((req as { user?: { id?: string } }).user?.id, [trip.id])).has(trip.id),

      /**
       * **D245 / BLO-07 — la page reste lisible, le GESTE disparaît.**
       *
       * Un trajet d'un membre bloqué ne sort plus de la recherche (BLO-06),
       * mais il reste atteignable par un lien partagé ou un favori posé avant
       * le blocage. L'écran doit alors retirer la réservation **en le disant** :
       * proposer un bouton dont la réservation répondra 409 est exactement le
       * défaut « un contrôle qui affiche une valeur qu'il n'applique pas »
       * (D99 3C), et le retirer sans un mot laisse chercher (D104).
       *
       * ORIENTÉ, et c'est la règle : seul « j'ai bloqué » est servi. Si c'est
       * l'autre qui m'a bloqué, l'écran ne le sait pas et le refus arrive à la
       * fin, neutre (BLO-02). On accepte un refus tardif plutôt qu'une
       * divulgation.
       *
       * Jumeau de `isFavorite` juste au-dessus : même `isOptionallyAuthenticated`,
       * `false` pour un visiteur.
       */
      blockedByMe: await blocagePose(
        prisma as unknown as BlocageDb,
        (req as { user?: { id?: string } }).user?.id,
        trip.user.id
      ),
    };

    res.status(200).json({ success: true, trip: publicDto });
  } catch (error) {
    next(error);
  }
};
