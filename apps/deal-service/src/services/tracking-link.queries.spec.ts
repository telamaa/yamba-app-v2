/**
 * tracking-link.queries.spec.ts — « un lien est-il actif ? », posé une fois (D138 2A).
 * ======================================================================================
 * Ce que ces fiches tiennent :
 *   ① une liste vide ne pose AUCUNE question à la base ;
 *   ② un lien coupé est absent du résultat — pour le produit, « coupé » et
 *     « jamais créé » sont le même état ;
 *   ③ le filtre supporte un `revokedAt` ABSENT, pas seulement `null` : le
 *     piège Prisma+Mongo que ce dépôt a payé six fois ;
 *   ④ UNE lecture pour toute la liste, jamais une par ligne (D128 3A).
 */
import { activeTrackingLinkDates } from "./tracking-link.queries";

const d = (s: string) => new Date(s);

function fakeDb(lignes: Record<string, unknown>[]) {
  const appels: Record<string, unknown>[] = [];
  return {
    appels,
    trackingLink: {
      async findMany(args: Record<string, unknown>) {
        appels.push(args);
        const where = args.where as { bookingId: { in: string[] }; OR: unknown[] };
        return lignes
          .filter((l) => where.bookingId.in.includes(l.bookingId as string))
          .filter((l) => l.revokedAt == null) // le faux Prisma applique le OR : null OU absent
          .map((l) => ({ bookingId: l.bookingId, createdAt: l.createdAt }));
      },
    },
  };
}

describe("D138 ① — une liste vide ne pose aucune question", () => {
  it("aucun appel à la base", async () => {
    const db = fakeDb([]);
    expect(await activeTrackingLinkDates([], db)).toEqual(new Map());
    expect(db.appels).toHaveLength(0);
  });
});

describe("D138 ② et ③ — coupé, absent, et jamais créé valent pareil", () => {
  const lignes = [
    { bookingId: "b1", createdAt: d("2026-11-20T10:00:00Z"), revokedAt: null },
    { bookingId: "b2", createdAt: d("2026-11-21T10:00:00Z"), revokedAt: d("2026-11-22T10:00:00Z") },
    { bookingId: "b3", createdAt: d("2026-11-22T10:00:00Z") }, // `revokedAt` ABSENT
  ];

  it("rend la date des seuls liens actifs", async () => {
    const actifs = await activeTrackingLinkDates(["b1", "b2", "b3", "b4"], fakeDb(lignes));
    expect([...actifs.keys()].sort()).toEqual(["b1", "b3"]);
    expect(actifs.get("b1")).toEqual(d("2026-11-20T10:00:00Z"));
  });

  it("un envoi sans lien est simplement absent de la carte", async () => {
    const actifs = await activeTrackingLinkDates(["b4"], fakeDb(lignes));
    expect(actifs.get("b4")).toBeUndefined();
  });

  it("le filtre prévoit le champ ABSENT, pas seulement `null`", async () => {
    // Prisma+Mongo : `revokedAt: null` dans un `where` manque les documents où
    // le champ n'existe pas. Payé six fois dans ce dépôt (readAt, reservedKg,
    // outbox, trackingEvents, Dispute.resolvedAt, profilePublic). La fiche lit
    // la requête RÉELLEMENT posée.
    const db = fakeDb(lignes);
    await activeTrackingLinkDates(["b1"], db);
    const where = db.appels[0].where as { OR: Record<string, unknown>[] };
    expect(where.OR).toEqual([{ revokedAt: null }, { revokedAt: { isSet: false } }]);
  });
});

describe("D138 ④ — une lecture, pas une par ligne", () => {
  it("cent envois, un seul appel", async () => {
    const ids = Array.from({ length: 100 }, (_, i) => `b${i}`);
    const db = fakeDb(ids.map((bookingId) => ({ bookingId, createdAt: d("2026-11-20T10:00:00Z"), revokedAt: null })));
    const actifs = await activeTrackingLinkDates(ids, db);
    expect(actifs.size).toBe(100);
    expect(db.appels).toHaveLength(1);
  });
});
