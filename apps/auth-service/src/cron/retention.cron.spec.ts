/**
 * retention.cron.spec.ts — la purge du journal lit le RÉGLAGE, pas un nombre (D158 1G)
 * =====================================================================================
 * La règle de date est déjà éprouvée ailleurs (`@packages/libs/retention`). Ce qui n'est
 * éprouvé nulle part, et qui est tout l'intérêt d'un réglage de plateforme, c'est que le
 * cron le LISE : un `180` écrit en dur ici rendrait la page d'administration menteuse —
 * on y changerait la valeur sans que rien ne change. *Un réglage qu'aucun consommateur ne
 * lit n'est pas un réglage, c'est une promesse.*
 */
jest.mock("@packages/libs/prisma", () => ({ __esModule: true, default: { memberAuthEvent: { deleteMany: jest.fn() } } }));
jest.mock("@packages/libs/redis", () => ({ __esModule: true, default: { set: jest.fn(), get: jest.fn() } }));
jest.mock("@packages/libs/settings/default", () => ({ platformSettings: () => ({ get: async () => ({}) }) }));

import { cutoffFor } from "@packages/libs/retention";
import { RETENTION_CRON_SCHEDULE, makeRetentionService, type DepotAPurger } from "./retention.cron";

const MAINTENANT = new Date("2026-12-02T03:45:00.000Z");
const reglages = (jours: number) => ({ get: async () => ({ "retention.memberAuthEventsDays": jours }) }) as never;

function faireUnDepot() {
  const appels: Array<{ where: { createdAt: { lt: Date } } }> = [];
  const depot: DepotAPurger = {
    async deleteMany(args) {
      appels.push(args);
      return { count: 7 };
    },
  };
  return { depot, appels };
}

describe("purge du journal d'authentification", () => {
  it("la borne vient du RÉGLAGE : 180 jours et 30 jours ne purgent pas la même chose", async () => {
    const a = faireUnDepot();
    await makeRetentionService(() => MAINTENANT, reglages(180), a.depot).runOnce();
    expect(a.appels[0].where.createdAt.lt).toEqual(cutoffFor(MAINTENANT, 180));

    const b = faireUnDepot();
    await makeRetentionService(() => MAINTENANT, reglages(30), b.depot).runOnce();
    expect(b.appels[0].where.createdAt.lt).toEqual(cutoffFor(MAINTENANT, 30));
    // La preuve que le nombre n'est pas en dur : deux bornes différentes.
    expect(a.appels[0].where.createdAt.lt).not.toEqual(b.appels[0].where.createdAt.lt);
  });

  it("une seule requête bornée par date, jamais une boucle", async () => {
    const { depot, appels } = faireUnDepot();
    const r = await makeRetentionService(() => MAINTENANT, reglages(180), depot).runOnce();
    expect(appels).toHaveLength(1);
    expect(r).toEqual({ memberAuthEvents: 7 });
  });

  it("l'horloge est injectable : la fiche n'attend pas 03:45", async () => {
    const { depot, appels } = faireUnDepot();
    const autreJour = new Date("2027-01-15T03:45:00.000Z");
    await makeRetentionService(() => autreJour, reglages(180), depot).runOnce();
    expect(appels[0].where.createdAt.lt).toEqual(cutoffFor(autreJour, 180));
  });

  it("l'horaire ne percute aucune autre purge nocturne du dépôt", () => {
    // 03:15 trip · 03:30 message · 03:40 deal · 03:50 notification · 03:55 ×2 outbox.
    // Ce Mac fige avec la pile complète : deux purges à la même minute, c'est la machine
    // qui décide laquelle finit.
    expect(RETENTION_CRON_SCHEDULE).toBe("45 3 * * *");
    expect(["15 3 * * *", "30 3 * * *", "40 3 * * *", "50 3 * * *", "55 3 * * *"]).not.toContain(RETENTION_CRON_SCHEDULE);
  });
});
