/**
 * retention.cron.ts — purge nocturne d'auth-service (D158 1G, RGP-01)
 * ====================================================================
 * 03:45 : le journal d'authentification des membres (`MemberAuthEvent`), avec la durée
 * lue dans les paramètres (`retention.memberAuthEventsDays`, défaut 180 jours — la CNIL
 * retient six mois pour un journal de connexion). Un `deleteMany` borné par date, jamais
 * de boucle.
 *
 * **POURQUOI CE CRON EXISTE ALORS QUE D158 1H EN REFUSE UN AUTRE** — la distinction vaut
 * d'être lue, parce qu'elle a l'air contradictoire et ne l'est pas. Les CODES n'ont pas de
 * cron : ils vivent en Redis avec un TTL, donc ils se purgent seuls, et un cron qui ne
 * purge rien s'afficherait sur la page d'état admin sans objet. Le JOURNAL, lui,
 * s'accumule en base : sans purge, il garderait l'historique de connexion d'un membre
 * pour toujours. *Un mécanisme inutile qu'on surveille coûte plus cher que l'absence de
 * mécanisme ; une accumulation que personne ne borne coûte plus cher que le mécanisme.*
 *
 * **Pourquoi ici et pas dans le cron de notification-service** qui purge déjà trois
 * collections : chaque service purge SES collections (règle écrite dans
 * `@packages/libs/retention`). `MemberAuthEvent` appartient à auth-service — c'est lui qui
 * l'écrit, c'est lui qui le lira, c'est lui qui le purge. La base Mongo est partagée, donc
 * l'autre service POURRAIT le faire : c'est précisément pour cela que la règle est écrite.
 */
import cron, { type ScheduledTask } from "node-cron";
import prisma from "@packages/libs/prisma";
import redis from "@packages/libs/redis";
import { withHeartbeat } from "@packages/libs/redis/cron-heartbeat";
import { cutoffFor } from "@packages/libs/retention";
import { platformSettings } from "@packages/libs/settings/default";
import type { SettingsReader } from "@packages/libs/settings";

export const RETENTION_CRON_SCHEDULE = "45 3 * * *";

/** Le strict minimum de Prisma dont la purge a besoin. Un objet suffit en fiche. */
export type DepotAPurger = {
  deleteMany(args: { where: { createdAt: { lt: Date } } }): Promise<{ count: number }>;
};

export function makeRetentionService(
  clock: () => Date = () => new Date(),
  settings: SettingsReader = platformSettings(),
  journal: DepotAPurger = prisma.memberAuthEvent
) {
  return {
    async runOnce(now: Date = clock()): Promise<{ memberAuthEvents: number }> {
      const v = await settings.get();
      const supprimes = await journal.deleteMany({ where: { createdAt: { lt: cutoffFor(now, v["retention.memberAuthEventsDays"]) } } });
      return { memberAuthEvents: supprimes.count };
    },
  };
}
export type RetentionService = ReturnType<typeof makeRetentionService>;

export function startRetentionCron(service: RetentionService = makeRetentionService()): ScheduledTask {
  const task = cron.schedule(RETENTION_CRON_SCHEDULE, async () => {
    try {
      const r = await withHeartbeat(
        redis,
        { service: "auth-service", name: "retention", schedule: RETENTION_CRON_SCHEDULE },
        () => service.runOnce(),
        (r) => `${r.memberAuthEvents} événement(s) d'authentification`
      );
      if (r.memberAuthEvents) console.log(`[auth-service] Retention purge (D158 1G) : ${r.memberAuthEvents} événement(s)`);
    } catch (err) {
      console.error("[auth-service] Retention cron failed:", err);
    }
  });
  console.log(`[auth-service] Retention cron started (${RETENTION_CRON_SCHEDULE})`);
  return task;
}
