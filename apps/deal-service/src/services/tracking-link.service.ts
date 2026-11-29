/**
 * tracking-link.service.ts — page destinataire (D69)
 * ===================================================
 * `issue` : l'Expéditeur obtient (ou crée) le lien de suivi de sa réservation — jeton CSPRNG,
 * un seul par réservation. `publicView` : ce que le destinataire lit, sans session, contenu minimal.
 * 404 uniforme : lien inconnu, révoqué, réservation supprimée ou tiers effacé (D63 5A).
 */
import { randomBytes } from "crypto";
import prisma from "@packages/libs/prisma";
import { AppError, ForbiddenError, NotFoundError } from "@packages/error-handler";
import type { PublicTrackingResponse, TrackingLinkResponse, TrackingLinkRevocationResponse } from "@packages/api-contracts";
import {
  TRACKING_PATH_PREFIX,
  canIssueTrackingLink,
  isTrackingVisible,
  publicMilestones,
  publicTrackingUrl,
  resolveSiteBaseUrl,
} from "../lib/tracking-link.rules";

type Row = Record<string, unknown>;
export type TrackingDb = {
  booking: { findUnique(args: Row): Promise<Row | null> };
  trackingLink: {
    findUnique(args: Row): Promise<Row | null>;
    create(args: Row): Promise<Row>;
    update(args: Row): Promise<Row>;
  };
  user: { findMany(args: Row): Promise<Row[]> };
  trip: { findUnique(args: Row): Promise<Row | null> };
};

/** Réexporté depuis la règle pure : un préfixe, un domicile (D137 1A). */
export { TRACKING_PATH_PREFIX };
const iso = (d: unknown) => (d && typeof (d as Date).toISOString === "function" ? (d as Date).toISOString() : null);

export function makeTrackingLinkService(
  deps: { db?: TrackingDb; token?: () => string; siteBase?: () => string | null } = {}
) {
  const db = deps.db ?? (prisma as unknown as TrackingDb);
  const newToken = deps.token ?? (() => randomBytes(32).toString("base64url"));
  // A199 — l'hôte est INJECTABLE : une fiche qui lirait `process.env` passerait
  // ou non selon le `.env` du poste (mesuré : la fiche de D69 a rougi sur
  // l'adresse LAN du Mac). La lecture d'environnement reste le défaut.
  const siteBase =
    deps.siteBase ?? (() => resolveSiteBaseUrl({ raw: process.env.USER_APP_URL, nodeEnv: process.env.NODE_ENV }));

  return {
    /** POST /deals/:id/tracking-link — Expéditeur seul (403 Voyageur), 409 TRACKING_NOT_AVAILABLE hors statuts. */
    async issue(userId: string, bookingId: string): Promise<TrackingLinkResponse> {
      const booking = await db.booking.findUnique({ where: { id: bookingId }, select: { id: true, shipperId: true, carrierId: true, status: true, isDeleted: true, recipient: true } });
      if (!booking || booking.isDeleted) throw new NotFoundError("Deal not found.", { code: "DEAL_NOT_FOUND" });
      if (booking.shipperId !== userId) {
        if (booking.carrierId === userId) throw new ForbiddenError("Only the shipper shares the tracking link.", { code: "SHIPPER_ONLY" });
        throw new ForbiddenError("You are not a party to this deal.", { code: "NOT_A_PARTY" });
      }
      if (!canIssueTrackingLink(booking.status as string)) throw new AppError("Tracking is not available for this deal.", 409, true, { type: "booking", code: "TRACKING_NOT_AVAILABLE" });
      // D138 0B — UN LIEN COUPÉ NE SE REPARTAGE PAS, IL SE REFAIT.
      //
      // Cette lecture rendait le jeton existant QUEL QUE SOIT `revokedAt` :
      // après une coupure, l'Expéditeur aurait repartagé le même jeton mort en
      // croyant envoyer un lien qui marche, et le destinataire aurait reçu un
      // 404. Livrer la révocation sans réparer ceci aurait livré un mensonge
      // au lieu d'un trou.
      //
      // La table porte `bookingId @unique` : un seul lien vivant par envoi,
      // donc on MET À JOUR la ligne — jamais une seconde.
      let link = await db.trackingLink.findUnique({ where: { bookingId: booking.id }, select: { token: true, revokedAt: true } });
      if (!link) {
        link = await db.trackingLink.create({ data: { bookingId: booking.id, token: newToken(), revokedAt: null }, select: { token: true, revokedAt: true } });
      } else if (link.revokedAt) {
        link = await db.trackingLink.update({
          where: { bookingId: booking.id },
          data: { token: newToken(), revokedAt: null, createdAt: new Date() },
          select: { token: true, revokedAt: true },
        });
      }
      const recipient = (booking.recipient as { firstName?: string; phoneE164?: string | null } | null) ?? {};
      const token = link.token as string;
      // D137 1A/1C — l'hôte vient du serveur. En production sans
      // `USER_APP_URL`, on REFUSE : un lien vers localhost partagé à un
      // destinataire est un lien mort, et un échec franc se corrige, un lien
      // mort se constate chez le destinataire.
      const base = siteBase();
      // Pas de `details` : un 500 de configuration n'a aucun code qu'un client
      // puisse exploiter, et la règle du dépôt interdit de ranger à côté d'un
      // code ce qui n'est pas destiné au client. Sentry reçoit le message.
      if (!base) throw new AppError("Public site URL is not configured.", 500, false);
      return {
        token,
        path: `${TRACKING_PATH_PREFIX}${token}`,
        url: publicTrackingUrl(base, token),
        recipientFirstName: recipient.firstName ?? "",
        recipientPhoneE164: recipient.phoneE164 ?? null,
      };
    },

    /**
     * DELETE /deals/:id/tracking-link — D138 1A/1B/1C.
     *
     * L'Expéditeur SEUL (403 `SHIPPER_ONLY` au Voyageur, comme pour la
     * création). Mais **pas la même porte que la création** : `canIssueTrackingLink`
     * ferme hors des cinq statuts partageables, alors que la page publique ne
     * regarde pas le statut du deal — un lien SURVIT à la fin de l'envoi, donc
     * le pouvoir de le couper doit lui survivre aussi.
     *
     * Idempotent : couper deux fois, ou couper sans lien, n'est pas une
     * erreur — le membre demande que plus personne ne voie, et c'est vrai dans
     * les trois cas. La réponse dit seulement ce qui s'est réellement passé.
     */
    async revoke(userId: string, bookingId: string): Promise<TrackingLinkRevocationResponse> {
      const booking = await db.booking.findUnique({ where: { id: bookingId }, select: { id: true, shipperId: true, carrierId: true, isDeleted: true } });
      if (!booking || booking.isDeleted) throw new NotFoundError("Deal not found.", { code: "DEAL_NOT_FOUND" });
      if (booking.shipperId !== userId) {
        if (booking.carrierId === userId) throw new ForbiddenError("Only the shipper shares the tracking link.", { code: "SHIPPER_ONLY" });
        throw new ForbiddenError("You are not a party to this deal.", { code: "NOT_A_PARTY" });
      }
      const link = await db.trackingLink.findUnique({ where: { bookingId: booking.id }, select: { revokedAt: true } });
      if (!link || link.revokedAt) return { revoked: false };
      await db.trackingLink.update({ where: { bookingId: booking.id }, data: { revokedAt: new Date() }, select: { revokedAt: true } });
      return { revoked: true };
    },

    /** GET /track/:token — sans session. Contenu minimal, 404 uniforme. */
    async publicView(token: string): Promise<PublicTrackingResponse> {
      const link = await db.trackingLink.findUnique({ where: { token }, select: { bookingId: true, revokedAt: true } });
      if (!link) throw new NotFoundError("Tracking link not found.", { code: "TRACKING_LINK_NOT_FOUND" });
      const booking = await db.booking.findUnique({
        where: { id: link.bookingId as string },
        select: { id: true, status: true, isDeleted: true, recipientRedactedAt: true, recipient: true, shipperId: true, carrierId: true, tripId: true, acceptedAt: true, pickedUpAt: true, deliveredAt: true, closedAt: true, trackingEvents: true },
      });
      if (!booking || !isTrackingVisible({ isDeleted: !!booking.isDeleted, recipientRedactedAt: (booking.recipientRedactedAt as Date | null) ?? null, revokedAt: (link.revokedAt as Date | null) ?? null })) {
        throw new NotFoundError("Tracking link not found.", { code: "TRACKING_LINK_NOT_FOUND" });
      }
      const [users, trip] = await Promise.all([
        db.user.findMany({ where: { id: { in: [booking.shipperId as string, booking.carrierId as string] } }, select: { id: true, firstName: true, lastName: true } }),
        db.trip.findUnique({ where: { id: booking.tripId as string }, select: { originCity: true, destinationCity: true, departureAt: true, arrivalAt: true } }),
      ]);
      const byId = new Map(users.map((u) => [u.id as string, u]));
      const shipper = byId.get(booking.shipperId as string);
      const carrier = byId.get(booking.carrierId as string);
      const steps = publicMilestones({
        status: booking.status as string,
        acceptedAt: (booking.acceptedAt as Date | null) ?? null,
        pickedUpAt: (booking.pickedUpAt as Date | null) ?? null,
        deliveredAt: (booking.deliveredAt as Date | null) ?? null,
        closedAt: (booking.closedAt as Date | null) ?? null,
        // ANO-API-13 — `Booking` n'a PAS de `cancelledAt` (le seul champ d'annulation est
        // `cancelReason`) : le demander faisait échouer la requête, donc la page du
        // destinataire répondait 500. La date d'annulation, quand elle existe, est celle de
        // clôture — c'est déjà le repli suivant dans la règle de tri.
        cancelledAt: null,
        trackingEvents: ((booking.trackingEvents as { step: string; confirmedAt: Date }[] | null) ?? []),
      });
      const recipient = (booking.recipient as { firstName?: string } | null) ?? {};
      return {
        milestone: steps.length ? steps[steps.length - 1].key : "ACCEPTED",
        steps: steps.map((s) => ({ key: s.key, at: s.at.toISOString() })),
        recipientFirstName: recipient.firstName ?? "",
        shipperFirstName: (shipper?.firstName as string) ?? "",
        carrier: { firstName: (carrier?.firstName as string) ?? "", lastInitial: ((carrier?.lastName as string) ?? "").charAt(0).toUpperCase() },
        corridor: { originCity: (trip?.originCity as string) ?? "", destinationCity: (trip?.destinationCity as string) ?? "" },
        departureAt: iso(trip?.departureAt),
        arrivalAt: iso(trip?.arrivalAt),
      };
    },
  };
}
export type TrackingLinkService = ReturnType<typeof makeTrackingLinkService>;
