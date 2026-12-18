/**
 * outbox-retention.cron.ts — purge des événements `booking` déjà publiés (C-PR8c, D64 6A).
 * ========================================================================================
 * **Ce fichier DÉCLARE le cron ; il ne décide plus ce qui est supprimé.** La
 * requête vit dans `@packages/outbox/retention`, partagée avec le
 * message-service (R67) — c'est elle qui porte le correctif **ANO-CRON-05** (un
 * événement PARQUÉ n'est jamais supprimé), et une requête que personne ne
 * compare est une requête qui dérive.
 *
 * Ce qui reste ici est ce qu'**A178 lit textuellement** : le nom du battement et
 * l'expression d'horaire. Sa garde confronte les deux au `CRON_CATALOGUE`, donc
 * le littéral ci-dessous est une **duplication gardée** — *un cron doit montrer
 * son battement dans le fichier qui le déclare*, sinon la page d'état admin ment.
 */
import cron, { type ScheduledTask } from "node-cron";
import type { Logger } from "pino";
import redis from "@packages/libs/redis";
import { withHeartbeat } from "@packages/libs/redis/cron-heartbeat";
import { purgePublishedOutbox } from "@packages/outbox/retention";

export const OUTBOX_RETENTION_CRON_SCHEDULE = "55 3 * * *";

export function startOutboxRetentionCron(
  aggregateType: string | readonly string[],
  service: string,
  logger: Logger
): ScheduledTask {
  const task = cron.schedule(OUTBOX_RETENTION_CRON_SCHEDULE, async () => {
    try {
      const purged = await withHeartbeat(redis, { service, name: "outbox-retention", schedule: OUTBOX_RETENTION_CRON_SCHEDULE }, () => purgePublishedOutbox(aggregateType), (n) => `${n} événement(s) publié(s) purgé(s)`);
      if (purged) logger.info({ purged, aggregateType }, "Outbox retention purge (D64 6A)");
    } catch (err) {
      logger.error({ err }, "Outbox retention cron failed");
    }
  });
  logger.info({ schedule: OUTBOX_RETENTION_CRON_SCHEDULE, aggregateType }, "Outbox retention cron started");
  return task;
}
