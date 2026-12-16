/**
 * messaging-events.consumer.ts — les messages deviennent des notifications (F-PR2, D61 6A)
 * =========================================================================================
 * Même discipline que le consumer booking (A25) : CLAIM d'abord (l'unique composite
 * `consumerGroup + eventId` fait le verrou), PARSE au contrat réel (échec = définitif, la
 * partition continue d'avancer), MATÉRIALISATION idempotente, PROCESSED.
 *
 * Ce que reçoit le destinataire (D61 6A) : une notification in-app immédiate, une seule par
 * événement. La relance email des messages non lus est arrivée en F-PR3
 * (`unread-reminder.cron.ts`), et **elle ne concerne QUE les conversations de deal**.
 *
 * ── D340 — LE FIL DIRECT NOTIFIE ICI AUSSI, ET N'ENVOIE AUCUN E-MAIL ────────
 * `direct_thread.message_posted` passe par ce même consommateur : *la pastille dit « il y a
 * quelque chose », jamais « Marc t'a écrit »*, et une notification in-app **ne sort pas de
 * l'app** — elle ne peut donc servir de canal de démarchage, et elle s'éteint à la lecture.
 *
 * **Aucun e-mail**, et c'est une décision, pas un reste : aucune préférence de communication par
 * TYPE n'existe dans ce produit (`User` porte `analyticsOptIn` et `emailSuppressedAt`, et ce
 * dernier coupe TOUT), donc *un e-mail transactionnel ne se refuse pas* — donner à un inconnu le
 * pouvoir d'en déclencher un serait lui donner un canal de démarchage. Le plafond
 * `messaging.directThreadsPerDay` borne les PREMIERS fils, **pas l'écriture**. Le refus porte son
 * échéance : il tient tant qu'une préférence par type n'existe pas (D340 § 1D).
 */
import type { Logger } from "pino";
import { Prisma } from "@prisma/client";
import prisma from "@packages/libs/prisma";
import { MessagingDomainEventSchema, type MessagingDomainEvent } from "@packages/api-contracts";
import { CONSUMER_GROUPS, type ConsumedEventMessage } from "@packages/messaging";
import { sinkToAnalytics } from "../lib/analytics-sink";

const GROUP = CONSUMER_GROUPS.MESSAGING_NOTIFICATIONS;

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

async function markFailed(eventId: string, err: unknown, logger: Logger): Promise<void> {
  await prisma.consumedEvent.update({
    where: { consumerGroup_eventId: { consumerGroup: GROUP, eventId } },
    data: { status: "FAILED", lastError: err instanceof Error ? err.message.slice(0, 500) : String(err).slice(0, 500) },
  });
  logger.error({ eventId, err }, "Messaging event FAILED (definitive) — partition kept flowing");
}

/** Le fil ne notifie que l'AUTRE partie : l'auteur sait ce qu'il vient d'écrire. */
export function recipientOf(event: MessagingDomainEvent): string {
  return event.payload.recipientId;
}

/**
 * Le deal auquel rattacher la notification — **`null` pour un fil DIRECT** (D340).
 *
 * ── LE CONTRAT A POSÉ LA QUESTION AVANT MOI ─────────────────────────────────
 * Cette ligne était `bookingId: event.payload.bookingId`, et l'ajout de l'agrégat
 * `direct_thread` l'a fait **refuser par `tsc`** : son payload n'a pas de `bookingId`, parce
 * qu'un fil direct n'a pas de deal. *Un contrat qui force la question au lieu de la laisser
 * passer est un contrat qui fait son travail* — l'alternative aurait été un `as never` et une
 * notification rattachée à un deal inexistant.
 *
 * ⚠️ **`Notification.bookingId` est OPTIONNEL** (`prisma/schema.prisma`), et c'est la mesure qui
 * a débloqué D340 : il n'y a **rien à mentir**. Un champ laissé absent dit la vérité ; un champ
 * rempli d'un identifiant inventé aurait fait pointer la notification vers une réservation qui
 * n'existe pas.
 */
export function bookingOf(event: MessagingDomainEvent): string | null {
  return event.aggregateType === "direct_thread" ? null : event.payload.bookingId;
}

export async function handleMessagingEventMessage(message: ConsumedEventMessage, logger: Logger): Promise<void> {
  const eventId = message.headers["event-id"];
  if (!eventId) {
    logger.error({ topic: message.topic, partition: message.partition, offset: message.offset }, "Message without event-id header — skipped");
    return;
  }

  try {
    await prisma.consumedEvent.create({ data: { consumerGroup: GROUP, eventId } });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    const existing = await prisma.consumedEvent.findUnique({ where: { consumerGroup_eventId: { consumerGroup: GROUP, eventId } } });
    if (existing?.status === "PROCESSED") {
      logger.info({ eventId }, "Duplicate delivery — skipped");
      return;
    }
  }

  let event: MessagingDomainEvent;
  try {
    event = MessagingDomainEventSchema.parse(JSON.parse(message.value ?? ""));
  } catch (err) {
    await markFailed(eventId, err, logger);
    return;
  }

  const userId = recipientOf(event);
  await prisma.notification.upsert({
    where: { eventId_userId: { eventId, userId } },
    create: {
      userId,
      eventId,
      type: event.eventType,
      bookingId: bookingOf(event),
      payload: event.payload as Prisma.InputJsonValue,
      // null EXPLICITE : sur Mongo, absent n'est pas null (pitfall connu).
      readAt: null,
    },
    update: {},
  });

  await prisma.consumedEvent.update({
    where: { consumerGroup_eventId: { consumerGroup: GROUP, eventId } },
    data: { status: "PROCESSED", processedAt: new Date(), lastError: null },
  });

  await sinkToAnalytics({ eventId, eventType: event.eventType, occurredAt: event.occurredAt, payload: event.payload as never }, logger); // D66 4A
  logger.info({ eventId, eventType: event.eventType, userId, correlationId: event.correlationId }, "Messaging event materialized");
}
