/**
 * outbox-retention.cron.ts — purge des événements publiés du message-service (C-PR8c, D64 6A).
 * ============================================================================================
 * **Ce fichier DÉCLARE le cron ; il ne décide plus ce qui est supprimé.** La
 * requête vit dans `@packages/outbox/retention`, partagée avec le deal-service
 * (R67). Les deux copies étaient identiques à l'octet jusqu'au 16/12/2026, et
 * D340 a élargi celle-ci seule — en **nommant la divergence qu'il créait**, ce
 * qui est la bonne pratique et explique pourquoi la dette était trouvable.
 *
 * ── UN SEUL BATTEMENT, PLUSIEURS AGRÉGATS (D340) ────────────────────────────
 * Ce service en a **deux** (`conversation` et `direct_thread`), et le remède
 * n'est **pas** un second cron : deux instances partageraient le nom
 * `outbox-retention`, donc **la même clé de battement**
 * (`yamba:cron:<service>:<name>`) et le même horaire — l'une écraserait le
 * battement de l'autre, et la page d'état admin mentirait. *Un cron qui partage
 * son nom avec un autre n'est pas deux crons, c'est un cron qui clignote.*
 *
 * La liste est donc passée telle quelle à la requête partagée, qui accepte une
 * chaîne **ou** une liste et n'a **qu'un seul chemin** pour les deux (un `in`
 * sur une liste d'un élément vaut l'égalité) — *deux chemins pour une même
 * question finissent par diverger.*
 *
 * ── CE QUI RESTE ICI, ET POURQUOI ───────────────────────────────────────────
 * Ce qu'**A178 lit textuellement** : le nom du battement et l'expression
 * d'horaire, que sa garde confronte au `CRON_CATALOGUE`. Déplacer le démarrage
 * rendrait `<cron sans battement>` et ferait tomber la garde — et ce n'est pas
 * un accident de son écriture : *un cron doit montrer son battement dans le
 * fichier qui le déclare.* Le littéral ci-dessous est une **duplication gardée**,
 * dont le catalogue est le juge.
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
