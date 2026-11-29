/**
 * tracking-link.queries.ts — « un lien est-il actif ? », posé pour une liste (D138 2A).
 * =======================================================================================
 * `TrackingLink` n'a **aucune relation Prisma déclarée** vers `Booking` (elle
 * porte `bookingId @unique`, rien de plus) : il n'y a pas d'`include` possible,
 * donc la question se pose à part.
 *
 * Et elle se pose **une fois pour toute une liste**, jamais une fois par ligne —
 * c'est la leçon de D128 3A, où « Mes trajets » appelait `booking.count` trajet
 * par trajet sur l'écran le plus chaud du Voyageur.
 *
 * Un lien COUPÉ est absent du résultat : pour tout le reste du produit, « coupé »
 * et « jamais créé » sont le même état — plus personne ne voit.
 */
import prisma from "@packages/libs/prisma";

type Db = { trackingLink: { findMany(args: Record<string, unknown>): Promise<Record<string, unknown>[]> } };

export async function activeTrackingLinkDates(
  bookingIds: readonly string[],
  db: Db = prisma as unknown as Db
): Promise<Map<string, Date>> {
  // Liste vide : aucune requête. Un `in: []` est une lecture qui ne peut rien
  // rendre, et la poser quand même est le genre de détail qui reste dans les
  // journaux d'une base partagée (D128 3A).
  if (bookingIds.length === 0) return new Map();
  const lignes = await db.trackingLink.findMany({
    where: {
      bookingId: { in: [...bookingIds] },
      // Prisma+Mongo : `null` dans un `where` manque les champs ABSENTS —
      // piège payé six fois dans ce dépôt. `revokedAt` est optionnel, donc
      // `isSet: false` est disponible et l'alternative est nécessaire.
      OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }],
    },
    select: { bookingId: true, createdAt: true },
  });
  return new Map(lignes.map((l) => [l.bookingId as string, l.createdAt as Date]));
}
