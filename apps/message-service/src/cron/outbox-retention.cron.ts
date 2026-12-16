/**
 * outbox-retention.cron.ts — purge des événements publiés (C-PR8c, D64 6A) ; un parqué n'est
 * jamais supprimé.
 *
 * ── UN SEUL BATTEMENT, UN OU PLUSIEURS AGRÉGATS (D340) ──────────────────────
 * Il prenait UN `aggregateType`. Le message-service en a **deux** depuis D340 (`conversation` et
 * `direct_thread`), et le remède n'est **pas** un second cron : deux instances partageraient le
 * nom `outbox-retention`, donc **la même clé de battement** (`yamba:cron:<service>:<name>`) et le
 * même horaire — l'une écraserait le battement de l'autre, et la page d'état admin mentirait.
 * *Un cron qui partage son nom avec un autre n'est pas deux crons, c'est un cron qui clignote.*
 *
 * Il accepte donc une LISTE, et un appelant qui lui passe `"booking"` ou `"conversation"` seul
 * n'a pas changé d'un caractère — *un élargissement, pas une réécriture* (A178 reste satisfaite :
 * un fichier de cron, une entrée au `CRON_CATALOGUE`).
 *
 * ── ⚠️ DETTE NOMMÉE, NON CORRIGÉE ICI : CE FICHIER EXISTE EN DEUX COPIES ────
 * `apps/deal-service/src/cron/outbox-retention.cron.ts` en était **la copie identique à l'octet**
 * jusqu'à ce lot (mesuré par `diff` avant d'écrire une ligne), et elle ne l'est plus : seule
 * celle-ci accepte une liste. **Les deux divergent donc à partir d'aujourd'hui.**
 *
 * *Nommer une divergence qu'on crée vaut mieux que la découvrir* : aligner la copie du
 * deal-service serait un geste sans besoin — il n'a qu'un agrégat — et la factoriser dans
 * `@packages` est un lot à part (il faudrait y déplacer `cutoffFor`, le battement et le
 * catalogue de crons). **Ce n'est donc ni fait ni oublié : c'est écrit.**
 */
import cron, { type ScheduledTask } from "node-cron";
import type { Logger } from "pino";
import prisma from "@packages/libs/prisma";
import redis from "@packages/libs/redis";
import { withHeartbeat } from "@packages/libs/redis/cron-heartbeat";
import { cutoffFor } from "@packages/libs/retention";
import { platformSettings } from "@packages/libs/settings/default";

export const OUTBOX_RETENTION_CRON_SCHEDULE = "55 3 * * *";

export async function purgePublishedOutbox(
  aggregateType: string | readonly string[],
  now: Date = new Date()
): Promise<number> {
  const days = (await platformSettings().get())["retention.outboxPublishedDays"];
  // ANO-CRON-05 — `publishedAt: { lt: <date> }` attrape AUSSI les événements dont `publishedAt`
  // vaut `null` : dans l'ordre des types BSON, `null` précède les dates, donc `null < n'importe
  // quelle date` est VRAI. La purge supprimait donc tout événement non publié, à n'importe quel
  // âge — y compris ceux qu'un relais arrêté n'avait pas encore eu le temps de publier, et les
  // événements PARQUÉS que la piste d'audit doit conserver indéfiniment. Le `not: null` explicite
  // rétablit ce que dit la règle pure `isOutboxEventPurgeable` : « publié ET ancien ».
  // Un seul agrégat ou plusieurs : la même requête, parce que `in` sur une liste d'un élément
  // vaut l'égalité. *Deux chemins pour une même question finissent par diverger.*
  const cible = typeof aggregateType === "string" ? { in: [aggregateType] } : { in: [...aggregateType] };
  const r = await prisma.outboxEvent.deleteMany({
    where: { aggregateType: cible, AND: [{ publishedAt: { not: null } }, { publishedAt: { lt: cutoffFor(now, days) } }] },
  });
  return r.count;
}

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
