import prisma from "@packages/libs/prisma";
import {
  BOOKING_ACTIVE_STATUSES,
  BOOKING_COMPLETION_BLOCKING_STATUSES,
} from "@packages/api-contracts";

/**
 * booking-queries.ts — lectures Booking côté trip-service (PR3)
 * =============================================================
 * Emplacement : apps/trip-service/src/services/booking-queries.ts
 *
 * Remplace le STUB hasActiveBookings de trip-state-machine.ts.
 * La machine reste zéro-dépendance : ces requêtes vivent ici et leurs
 * résultats sont passés dans le contexte (ctx.hasActiveBookings /
 * ctx.hasBookingsInProgress) par les call sites (controller, cron).
 *
 * A19 — les ensembles de statuts sont importés de la source unique
 * (@packages/api-contracts), jamais recopiés.
 *
 * A20 — deux questions distinctes, deux réponses distinctes :
 *   - hasActiveBookings : bookings conservant les kg (CAP-02),
 *     DISPUTED INCLUS → bloque edit / unpublish.
 *   - hasBookingsInProgress : bookings bloquant la COMPLÉTION du trip,
 *     DISPUTED EXCLU (le voyage physique est fini ; le litige gèle le
 *     payout, pas la fin du voyage) → guard du cron complete-trips.
 */

/** Bookings "actifs" (kg réservés — CAP-02). Bloque edit/unpublish. */
export async function hasActiveBookings(tripId: string): Promise<boolean> {
  const count = await prisma.booking.count({
    where: {
      tripId,
      isDeleted: false,
      status: { in: [...BOOKING_ACTIVE_STATUSES] },
    },
  });
  return count > 0;
}

/**
 * D128 3A — la MÊME question, posée pour toute une liste en UNE lecture.
 *
 * `getMyTrips` appelait `hasActiveBookings(t.id)` trajet par trajet, soit un
 * `booking.count` par trajet sur l'écran le plus chaud du Voyageur — le
 * commentaire du contrôleur nommait déjà la dette (« au chantier Booking,
 * remplacer par un count groupé par tripId »). Rend l'ENSEMBLE des trajets
 * qui portent au moins une réservation active ; l'absence d'un id dans
 * l'ensemble vaut « aucune », exactement comme `hasActiveBookings` → false.
 *
 * Liste vide : aucune requête. Un `tripId: { in: [] }` est une lecture qui
 * ne peut rien rendre, et la poser quand même est le genre de détail qui
 * reste dans les logs d'une base partagée.
 */
export async function tripIdsWithActiveBookings(
  tripIds: readonly string[]
): Promise<Set<string>> {
  if (tripIds.length === 0) return new Set();
  const lignes = await prisma.booking.findMany({
    where: {
      tripId: { in: [...tripIds] },
      isDeleted: false,
      status: { in: [...BOOKING_ACTIVE_STATUSES] },
    },
    select: { tripId: true },
  });
  return new Set(lignes.map((ligne) => ligne.tripId));
}

/** D72 — combien de deals vivants sur ce trajet (message de refus de l'annulation). */
export async function countActiveBookings(tripId: string): Promise<number> {
  return prisma.booking.count({
    where: { tripId, isDeleted: false, status: { in: [...BOOKING_ACTIVE_STATUSES] } },
  });
}

/** Bookings bloquant la complétion (A20 : actifs − DISPUTED). */
export async function hasBookingsInProgress(tripId: string): Promise<boolean> {
  const count = await prisma.booking.count({
    where: {
      tripId,
      isDeleted: false,
      status: { in: [...BOOKING_COMPLETION_BLOCKING_STATUSES] },
    },
  });
  return count > 0;
}
