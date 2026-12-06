/**
 * backfill-comparable-price.ts — D33 : calcule `comparablePriceCents` pour
 * tous les trajets existants (idempotent, relançable).
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/backfill-comparable-price.ts
 *
 * D235 — CE SCRIPT RÉPARAIT VERS LA MAUVAISE VALEUR.
 * ==================================================
 * Il portait sa propre copie de la formule : `max(round(perKg × 2), 800)`.
 * Deux écarts avec la règle réelle (`@packages/pricing`), et tous deux
 * silencieux :
 *   · le plancher D81 de **2,3 kg** manquait (`× 2` au lieu de
 *     `× max(référence, plancher)`) ;
 *   · le minimum de **800 cents** est exactement celui que D81 a SUPPRIMÉ en
 *     le remplaçant par le plancher en kilos — le script appliquait donc encore
 *     une règle retirée du produit.
 *
 * Or c'est ce script que le commentaire de la recherche citait comme la
 * garantie qu'« un trajet visible porte toujours sa valeur » (ANO-API-11).
 *
 * *Un script de réparation qui RE-DÉRIVE la règle au lieu de l'importer répare
 * vers la mauvaise valeur — et il le fait avec l'autorité d'un correctif.*
 *
 * Il importe désormais la règle, comme le seed et le service.
 */
import { PrismaClient } from "@prisma/client";

import { computeComparablePriceCents } from "../../pricing/src/prix-comparable";

const prisma = new PrismaClient();

(async () => {
  const trips = await prisma.trip.findMany({
    select: { id: true, pricePerKgCents: true, minPriceCents: true, comparablePriceCents: true },
  });
  let updated = 0;
  for (const t of trips) {
    const next = computeComparablePriceCents(t);
    if (next !== t.comparablePriceCents) {
      await prisma.trip.update({ where: { id: t.id }, data: { comparablePriceCents: next } });
      updated++;
    }
  }
  console.log(`backfill comparablePriceCents : ${trips.length} trips lus, ${updated} mis à jour`);
  await prisma.$disconnect();
})();
