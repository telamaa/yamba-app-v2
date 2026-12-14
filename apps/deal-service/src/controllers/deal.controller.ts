import { NextFunction, Response } from "express";
import prisma from "@packages/libs/prisma";
import {
  ValidationError,
  NotFoundError,
  ForbiddenError,
} from "@packages/error-handler";
import type { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";
import {
  ObjectIdSchema,
  MyBookingsQuerySchema,
  TripDealsQuerySchema,
  type BookingViewerRole,
} from "@packages/api-contracts";
import { revealDeliveryCode } from "@packages/delivery-code";
import { platformSettings } from "@packages/libs/settings/default";
import {
  toBookingView,
  toShipperBookingView,
  toCarrierBookingView,
  viewParamsFromSettings,
  type BookingRecord,
  type CounterpartRecord,
} from "../services/booking-view.mapper";
import { activeTrackingLinkDates } from "../services/tracking-link.queries"; // D138 2A
import { ORDRE_DES_RESERVATIONS } from "../lib/ordre-des-listes"; // D236

/**
 * deal.controller.ts — lecture seule (PR3, périmètre B1)
 * ======================================================
 * Emplacement : apps/deal-service/src/controllers/deal.controller.ts
 *
 * A21 — sémantique d'erreurs PROPRE dès le jour 1 (contrairement au
 * trip-service, dette fix/error-semantics) :
 *   400 ValidationError  → requête malformée uniquement
 *   403 ForbiddenError   → authentifié mais pas partie prenante
 *   404 NotFoundError    → ressource inexistante ou soft-deleted
 *
 * A12 — ownership du trip par lecture Prisma DIRECTE read-only
 * (même base, même monorepo) ; l'écriture reste chez trip-service.
 *
 * Validation Zod (D3) : les MÊMES schémas qui génèrent l'OAS valident
 * les query strings à l'exécution — une seule source de vérité.
 */

/* ══ Jointure contrepartie (Booking sans relations Prisma) ════ */

async function loadCounterparts(
  userIds: string[]
): Promise<Map<string, CounterpartRecord>> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return new Map();

  const users = await prisma.user.findMany({
    where: { id: { in: unique } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      publicSlug: true,
      avatar: { select: { url: true } },
      /**
       * D327 — la réputation PUBLIQUE de la contrepartie, dans le MÊME `select`.
       * Les faits sont déjà dénormalisés par `reputation.service.ts` : aucune
       * requête de plus, même doctrine que D326.
       */
      shipperReputationLevel: true,
      shipperRatingsAvg: true,
      shipperRatingsCount: true,
      shipperCompletedDealsCount: true,
      shipperLateCancellationsCount: true,
      carrierPage: {
        select: {
          reputationLevel: true,
          ratingsAvg: true,
          ratingsCount: true,
          completedDealsCount: true,
          lateCancellationsCount: true,
        },
      },
    },
  });

  return new Map(
    users.map((u) => [
      u.id,
      {
        id: u.id,
        firstName: u.firstName ?? null,
        lastName: u.lastName ?? null,
        avatarUrl: u.avatar?.url ?? null,
        publicSlug: u.publicSlug ?? null,
        // D327 — `null` côté Voyageur quand le membre n'a pas de page Voyageur :
        // ce n'est pas un trou, c'est quelqu'un qui n'a jamais transporté.
        carrierReputation: u.carrierPage
          ? {
              level: u.carrierPage.reputationLevel,
              ratingsAvg: u.carrierPage.ratingsAvg,
              ratingsCount: u.carrierPage.ratingsCount,
              completedDealsCount: u.carrierPage.completedDealsCount,
              lateCancellationsCount: u.carrierPage.lateCancellationsCount,
            }
          : null,
        shipperReputation: {
          level: u.shipperReputationLevel,
          ratingsAvg: u.shipperRatingsAvg,
          ratingsCount: u.shipperRatingsCount,
          completedDealsCount: u.shipperCompletedDealsCount,
          lateCancellationsCount: u.shipperLateCancellationsCount,
        },
      },
    ])
  );
}

/** Contrepartie de secours si le compte a été purgé (RGPD). */
const GHOST_COUNTERPART = (id: string): CounterpartRecord => ({
  id,
  firstName: null,
  lastName: null,
  avatarUrl: null,
  publicSlug: null,
  // D327 — un compte purgé n'a pas de réputation : `null` des deux côtés, et
  // surtout pas un `NEW` à zéro deal, qui ferait passer un effacement RGPD pour
  // un débutant.
  carrierReputation: null,
  shipperReputation: null,
});

/* ══ GET /deals/:id — vue par rôle ════════════════════════════ */

export const getDeal = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsedId = ObjectIdSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return next(new ValidationError("Invalid deal id."));
    }

    const booking = (await prisma.booking.findUnique({
      where: { id: parsedId.data },
    })) as BookingRecord | null;

    if (!booking || booking.isDeleted) {
      return next(new NotFoundError("Deal not found.", { code: "DEAL_NOT_FOUND" }));
    }

    const userId: string = req.user.id;
    let viewerRole: BookingViewerRole;
    if (booking.shipperId === userId) {
      viewerRole = "SHIPPER";
    } else if (booking.carrierId === userId) {
      viewerRole = "CARRIER";
    } else {
      // 403 et non 404 : le deal existe, le lecteur n'y est pas partie.
      return next(new ForbiddenError("You are not a party to this deal.", { code: "NOT_A_PARTY" }));
    }

    const counterpartId =
      viewerRole === "SHIPPER" ? booking.carrierId : booking.shipperId;
    const counterparts = await loadCounterparts([counterpartId]);
    const counterpart =
      counterparts.get(counterpartId) ?? GHOST_COUNTERPART(counterpartId);

    // D43 — le code en clair n'existe que pour l'Expéditeur, en PICKED_UP,
    // sur cette route (jamais dans les listes) ; null si indéchiffrable.
    const deliveryCode = viewerRole === "SHIPPER" ? revealDeliveryCode(booking) : null;

    // B4/A68 — le dossier de litige n'est lu qu'en DISPUTED ; le mapper
    // n'en sert que ce que le rôle a le droit de voir.
    // C-PR2 (D55) — le dossier est servi pendant le litige ET après la décision (résolution).
    const dispute =
      booking.status === "DISPUTED" || booking.disputeTicket
        ? await prisma.dispute.findUnique({
            where: { bookingId: booking.id },
            select: {
              ticketNumber: true,
              category: true,
              description: true,
              desiredOutcome: true,
              photoUrls: true,
              createdAt: true,
              status: true,
              carrierRespondedAt: true,
              responseDueAt: true, // ANO-ADM-52
              resolutionOutcome: true,
              resolutionRefundCents: true,
              resolutionCarrierPayoutCents: true,
              resolutionReason: true,
              resolvedAt: true,
            },
          })
        : null;

    const viewParams = viewParamsFromSettings(await platformSettings().get()); // D62
    // D138 2A — qu'un lien de suivi soit actif est un FAIT servi, et il est
    // attaché AUX DEUX points de service : un `null` qui voudrait dire « pas
    // de lien » ici et « on n'a pas regardé » là est le piège de D106.
    const liensActifs = await activeTrackingLinkDates([booking.id]);
    const dealAvecLien = { ...booking, trackingLinkIssuedAt: liensActifs.get(booking.id) ?? null };
    return res.status(200).json({
      success: true,
      viewerRole,
      deal: toBookingView(dealAvecLien, viewerRole, counterpart, deliveryCode, dispute, viewParams),
    });
  } catch (error) {
    return next(error);
  }
};

/* ══ GET /me/bookings — Mes envois (vue Shipper) ══════════════ */

export const getMyBookings = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsedQuery = MyBookingsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      return next(new ValidationError("Invalid query: unknown status value."));
    }
    const { status } = parsedQuery.data;

    const bookings = (await prisma.booking.findMany({
      where: {
        shipperId: req.user.id,
        isDeleted: false,
        ...(status ? { status } : {}),
      },
      orderBy: ORDRE_DES_RESERVATIONS, // D236
    })) as unknown as BookingRecord[];

    const counterparts = await loadCounterparts(
      bookings.map((b) => b.carrierId)
    );

    const viewParams = viewParamsFromSettings(await platformSettings().get()); // D62
    // D138 2A — UNE lecture pour toute la liste (D128 3A), jamais une par ligne.
    const liensActifs = await activeTrackingLinkDates(bookings.map((b) => b.id));
    const views = bookings.map((b) =>
      toShipperBookingView(
        { ...b, trackingLinkIssuedAt: liensActifs.get(b.id) ?? null },
        counterparts.get(b.carrierId) ?? GHOST_COUNTERPART(b.carrierId),
        new Date(),
        null,
        null,
        viewParams
      )
    );

    return res.status(200).json({
      success: true,
      bookings: views,
      count: views.length,
    });
  } catch (error) {
    return next(error);
  }
};

/* ══ GET /deals?tripId= — deals d'un trip du Carrier (A12) ════ */

export const getTripDeals = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsedQuery = TripDealsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      return next(
        new ValidationError("Invalid query: tripId (ObjectId) is required.")
      );
    }
    const { tripId, status } = parsedQuery.data;

    // A12 — ownership par lecture Prisma directe, read-only.
    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      select: { id: true, userId: true, isDeleted: true },
    });

    if (!trip || trip.isDeleted) {
      return next(new NotFoundError("Trip not found.", { code: "TRIP_NOT_FOUND" }));
    }
    if (trip.userId !== req.user.id) {
      return next(new ForbiddenError("You do not own this trip.", { code: "NOT_TRIP_OWNER" }));
    }

    const bookings = (await prisma.booking.findMany({
      where: {
        tripId,
        isDeleted: false,
        ...(status ? { status } : {}),
      },
      orderBy: ORDRE_DES_RESERVATIONS, // D236
    })) as unknown as BookingRecord[];

    const counterparts = await loadCounterparts(
      bookings.map((b) => b.shipperId)
    );

    const viewParams = viewParamsFromSettings(await platformSettings().get()); // D62
    const views = bookings.map((b) =>
      toCarrierBookingView(
        b,
        counterparts.get(b.shipperId) ?? GHOST_COUNTERPART(b.shipperId),
        null,
        new Date(),
        viewParams
      )
    );

    return res.status(200).json({
      success: true,
      deals: views,
      count: views.length,
    });
  } catch (error) {
    return next(error);
  }
};

/* ══ GET /me/deals — mes deals reçus (vue Carrier, tous trajets — A44) ══ */

/**
 * Tous les deals dont l'appelant est le VOYAGEUR, tous trajets confondus,
 * les plus récents d'abord (`?status=` optionnel). Vue Carrier stricte
 * (A13 : jamais de code, de hash ni de compteur de régénérations).
 * Le front en dérive la bande « À traiter », les demandes par trajet et
 * le badge de la sidebar — une seule lecture, jamais un appel par trajet.
 */
export const getMyDeals = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsedQuery = MyBookingsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      return next(new ValidationError("Invalid query: unknown status value."));
    }
    const { status } = parsedQuery.data;

    const bookings = (await prisma.booking.findMany({
      where: {
        carrierId: req.user.id,
        isDeleted: false,
        ...(status ? { status } : {}),
      },
      orderBy: ORDRE_DES_RESERVATIONS, // D236
    })) as unknown as BookingRecord[];

    const counterparts = await loadCounterparts(bookings.map((b) => b.shipperId));

    const viewParams = viewParamsFromSettings(await platformSettings().get()); // D62
    const deals = bookings.map((b) =>
      toCarrierBookingView(b, counterparts.get(b.shipperId) ?? GHOST_COUNTERPART(b.shipperId), null, new Date(), viewParams)
    );

    return res.status(200).json({ success: true, deals, count: deals.length });
  } catch (error) {
    return next(error);
  }
};

