/**
 * conversation.service.ts — le fil, les rendez-vous, le numéro (chantier F, D61)
 * ==============================================================================
 * Le message-service POSSÈDE Conversation, Message, Meetup et PhoneReveal. Il LIT le Booking,
 * le Trip et le User (base partagée, lectures croisées autorisées) et n'écrit jamais dans le
 * domaine d'un autre service (D54 2A).
 *
 * Invariants tenus ici :
 *  - une conversation par deal, créée à la demande dès que le deal est engagé (D61 2A) ;
 *  - un tiers n'accède à rien (403 explicite, jamais un 404 : le deal existe) ;
 *  - le code de livraison ne voyage jamais (D43 / D61 4A) : un message qui le contient est refusé ;
 *  - aucun changement d'état sans événement outbox dans la MÊME transaction (D2).
 *
 * A195 (passe concurrence MEMBRE, suite de A192) — chaque geste qui écrit tient en UNE transaction,
 * rejouée sur conflit d'écriture. La CONVERSATION est le document partagé de tous ces gestes (son
 * `lastMessageAt` bouge à chaque message) : deux gestes simultanés sur le même fil se disputent donc
 * ce document, MongoDB rejette le perdant (P2034) et le rejeu repart d'une lecture fraîche. Sans lui,
 * deux transactions qui créent chacune leur propre document ne se voient pas : on obtenait deux
 * rendez-vous PROPOSED du même type, et personne ne s'en apercevait.
 */
import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import prisma from "@packages/libs/prisma";
import { withWriteConflictRetry } from "@packages/libs/prisma/write-conflict-retry";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@packages/error-handler";
import {
  MESSAGING_PREVIEW_MAX,
  MessagingDomainEventSchema,
  type ConversationListResponse,
  type ConversationSummary,
  type ConversationThreadResponse,
  type Meetup as MeetupDto,
  type Message as MessageDto,
  type MessagingDomainEvent,
  type PostMessageRequest,
  type ProposeMeetupRequest,
  type ReportMessageRequest,
  type ReportMessageResponse,
  type RevealPhoneResponse,
  type SubmitReceiptsRequest,
  type SubmitReceiptsResponse,
} from "@packages/api-contracts";
import { CONVERSATION_OPEN_STATUSES, accusesServis, conversationAccess, conversationExists, counterpartIdOf, roleOf } from "../lib/conversation.rules";
import { nomDeLaContrepartie } from "../lib/counterpart-label"; // ANO-WEB-83 (D63)
import { detectContactInfo, normalizeBody, sixDigitCandidates } from "../lib/message-guard.rules";
import { canAcceptMeetup, nextMeetupOf, validateMeetupSlot } from "../lib/meetup.rules";
import { phoneRevealWindow } from "../lib/phone-reveal.rules";
import { platformSettings } from "@packages/libs/settings/default";
import type { SettingsReader } from "@packages/libs/settings";
import { canReportMessage } from "../lib/message-report.rules";

export const MESSAGES_PAGE_SIZE = 50;

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/** Sous-ensemble du Booking dont le fil a besoin (lecture seule). */
const BOOKING_SELECT = {
  id: true,
  status: true,
  shipperId: true,
  carrierId: true,
  acceptedAt: true,
  // D124 2A — le repli de tri d'un fil jamais ouvert.
  createdAt: true,
  completedAt: true,
  closedAt: true,
  deliveryCodeHash: true,
  trip: true,
} as const;

type BookingRow = {
  id: string;
  status: string;
  shipperId: string;
  carrierId: string;
  acceptedAt: Date | null;
  createdAt: Date;
  completedAt?: Date | null;
  closedAt?: Date | null;
  deliveryCodeHash: string | null;
  trip: { originCity: string; destinationCity: string; departureAt: Date };
};

type MeetupRow = {
  id: string;
  kind: string;
  status: string;
  proposedByRole: string;
  placeLabel: string;
  placeDetails: string | null;
  startAt: Date;
  endAt: Date;
  acceptedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
};

function toMeetupDto(m: MeetupRow): MeetupDto {
  return {
    id: m.id,
    kind: m.kind as MeetupDto["kind"],
    status: m.status as MeetupDto["status"],
    proposedByRole: m.proposedByRole as "SHIPPER" | "CARRIER",
    placeLabel: m.placeLabel,
    placeDetails: m.placeDetails,
    startAt: m.startAt.toISOString(),
    endAt: m.endAt.toISOString(),
    acceptedAt: iso(m.acceptedAt),
    cancelledAt: iso(m.cancelledAt),
    createdAt: m.createdAt.toISOString(),
  };
}

function toMessageDto(m: {
  id: string;
  kind: string;
  authorRole: string;
  authorId: string | null;
  body: string;
  photoUrls: string[];
  systemKey: string | null;
  systemData: unknown;
  flaggedContact: boolean;
  createdAt: Date;
}): MessageDto {
  return {
    id: m.id,
    kind: m.kind as MessageDto["kind"],
    authorRole: m.authorRole as MessageDto["authorRole"],
    authorId: m.authorId,
    body: m.body,
    photoUrls: m.photoUrls ?? [],
    systemKey: m.systemKey,
    systemData: (m.systemData as Record<string, unknown> | null) ?? null,
    flaggedContact: m.flaggedContact,
    createdAt: m.createdAt.toISOString(),
  };
}

/**
 * A195 — « ce document existe déjà » (Prisma P2002). Deux requêtes simultanées ont lu la MÊME absence
 * puis créé le même document unique : la base tranche, la perdante n'a pas à devenir un 500. Partout
 * ici, la bonne réponse est de relire ce que l'autre vient d'écrire (le geste est idempotent).
 */
const estCollisionUnique = (e: unknown): boolean =>
  typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";

/** Enveloppe d'événement (D2) : validée au contrat AVANT écriture, comme le deal-service. */
function envelopeFor(conversationId: string, now: Date) {
  return { aggregateType: "conversation" as const, aggregateId: conversationId, occurredAt: now.toISOString(), correlationId: null, schemaVersion: 1 as const };
}

/** Les champs du fil dont tous les gestes ont besoin (une seule définition : une seule vérité). */
const CONVERSATION_SELECT = {
  id: true,
  bookingId: true,
  shipperLastReadAt: true,
  carrierLastReadAt: true,
  // D181 — la remise, de la même forme que la lecture : un marqueur par
  // participant et par conversation, jamais un accusé par message.
  shipperLastDeliveredAt: true,
  carrierLastDeliveredAt: true,
} as const;

/**
 * D124 2A — la « dernière activité » d'un fil, pour le tri.
 *
 * Un fil matérialisé la tient de son dernier message ; un fil qui n'a jamais
 * été ouvert n'en a pas, et prend celle du DEAL — `acceptedAt`, à défaut la
 * date de création. C'est le moment où le fil a commencé d'EXISTER, ce qui est
 * exactement la question que la liste pose désormais.
 */
function activiteDuFil(item: ConversationSummary, bookings: BookingRow[]): number {
  if (item.lastMessage) return new Date(item.lastMessage.createdAt).getTime();
  const booking = bookings.find((b) => b.id === item.bookingId);
  const quand = booking?.acceptedAt ?? booking?.createdAt ?? null;
  return quand ? new Date(quand).getTime() : 0;
}

/** Le client Prisma À L'INTÉRIEUR d'une transaction : même API, mais il n'en ouvre pas une seconde. */
type TxClient = Prisma.TransactionClient;

type MessageToWrite = {
  kind: "TEXT" | "SYSTEM" | "MEETUP";
  authorId: string | null;
  authorRole: string;
  body: string;
  photoUrls?: string[];
  systemKey?: string | null;
  systemData?: Record<string, unknown> | null;
  flaggedContact?: boolean;
};

export function makeConversationService(clock: () => Date = () => new Date(), settings: SettingsReader = platformSettings()) {
  /** Charge le deal, la conversation (créée à la demande) et le rôle de l'appelant. */
  async function loadContext(userId: string, by: { bookingId?: string; conversationId?: string }) {
    let bookingId = by.bookingId ?? null;
    let conversation = null as null | {
      id: string;
      bookingId: string;
      shipperLastReadAt: Date | null;
      carrierLastReadAt: Date | null;
      shipperLastDeliveredAt: Date | null;
      carrierLastDeliveredAt: Date | null;
    };
    if (by.conversationId) {
      conversation = await prisma.conversation.findUnique({ where: { id: by.conversationId }, select: CONVERSATION_SELECT });
      if (!conversation) throw new NotFoundError("Conversation not found.", { code: "CONVERSATION_NOT_FOUND" });
      bookingId = conversation.bookingId;
    }
    if (!bookingId) throw new ValidationError("A deal id or a conversation id is required.", { code: "MISSING_IDENTIFIER" });

    const booking = (await prisma.booking.findFirst({ where: { id: bookingId, isDeleted: false }, select: BOOKING_SELECT })) as BookingRow | null;
    if (!booking) throw new NotFoundError("Deal not found.", { code: "DEAL_NOT_FOUND" });
    const role = roleOf(userId, booking);
    // 403 et non 404 : le deal existe, l'appelant n'est pas partie (semantique D-existant).
    if (!role) throw new ForbiddenError("You are not a party to this deal.", { code: "NOT_A_PARTY" });
    if (!conversationExists(booking)) throw new ForbiddenError("This deal has no conversation yet.", { code: "CONVERSATION_NOT_OPEN" });

    if (!conversation) {
      conversation = await prisma.conversation.findUnique({ where: { bookingId }, select: CONVERSATION_SELECT });
      if (!conversation) {
        try {
          conversation = await prisma.conversation.create({
            data: { bookingId, shipperId: booking.shipperId, carrierId: booking.carrierId, lastMessageAt: null, lastMessageAuthorRole: null, shipperRemindedAt: null, carrierRemindedAt: null },
            select: CONVERSATION_SELECT,
          });
        } catch (e) {
          // A195 — l'Expéditeur et le Voyageur ouvrent le fil à la même seconde : `bookingId` est UNIQUE,
          // l'un des deux crée, l'autre relit. Le fil est le même, personne ne voit une erreur.
          if (!estCollisionUnique(e)) throw e;
          conversation = await prisma.conversation.findUniqueOrThrow({ where: { bookingId }, select: CONVERSATION_SELECT });
        }
      }
    }
    return { booking, conversation, role, access: conversationAccess(booking, clock(), (await settings.get())["messaging.writeDaysAfterEnd"]) };
  }

  /**
   * Écrit un message + son événement dans UNE transaction (D2). L'événement est construit
   * APRÈS la création (il porte l'identifiant réel du message) puis validé au contrat avant
   * écriture : un payload invalide est un bug de writer, jamais un poison pour le relais (A24).
   *
   * A195 — deux entrées : `writeMessageIn(tx, …)` REJOINT la transaction du geste appelant (un
   * rendez-vous et son message d'annonce doivent tomber ou passer ensemble), `writeMessage(…)`
   * ouvre la sienne pour un message simple.
   */
  async function writeMessageIn(
    tx: TxClient,
    conversationId: string,
    data: MessageToWrite,
    buildEvent: ((messageId: string) => MessagingDomainEvent) | null,
    now: Date
  ): Promise<{ id: string }> {
    {
      const message = await tx.message.create({
        data: {
          conversationId,
          kind: data.kind as never,
          authorId: data.authorId,
          authorRole: data.authorRole,
          body: data.body,
          // Pitfall Mongo : une liste ABSENTE n'est matchee par aucun filtre — toujours poser [].
          photoUrls: data.photoUrls ?? [],
          systemKey: data.systemKey ?? null,
          systemData: (data.systemData ?? null) as never,
          flaggedContact: data.flaggedContact ?? false,
        },
        select: { id: true },
      });
      // F-PR3 (D61 6A) — l'auteur du dernier message décide QUI reçoit la relance email.
      await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now, lastMessageAuthorRole: data.authorRole } });
      if (buildEvent) {
        const parsed = MessagingDomainEventSchema.parse(buildEvent(message.id));
        await tx.outboxEvent.create({
          data: { aggregateType: parsed.aggregateType, aggregateId: parsed.aggregateId, eventType: parsed.eventType, payload: parsed as never, correlationId: null, occurredAt: now, publishedAt: null, attempts: 0 },
        });
      }
      return message;
    }
  }

  /** Message simple (aucun autre changement d'état) : sa propre transaction, rejouée sur conflit. */
  async function writeMessage(
    conversationId: string,
    data: MessageToWrite,
    buildEvent: ((messageId: string) => MessagingDomainEvent) | null,
    now: Date
  ): Promise<{ id: string }> {
    return withWriteConflictRetry(() => prisma.$transaction((tx) => writeMessageIn(tx as TxClient, conversationId, data, buildEvent, now)));
  }

  function eventBase(booking: BookingRow, conversationId: string, actorRole: "SHIPPER" | "CARRIER" | "SYSTEM", actorId: string | null) {
    return {
      conversationId,
      bookingId: booking.id,
      shipperId: booking.shipperId,
      carrierId: booking.carrierId,
      actorRole,
      actorId,
      recipientId: actorRole === "SHIPPER" ? booking.carrierId : booking.shipperId,
      corridor: { originCity: booking.trip.originCity, destinationCity: booking.trip.destinationCity },
    };
  }

  return {
    /**
     * Mes conversations, la plus active d'abord.
     *
     * D124 — ELLE PART DES DEALS, PAS DES LIGNES. Cette fonction n'interrogeait
     * que la collection `Conversation`, qui n'est écrite qu'à la PREMIÈRE
     * ouverture d'un fil (`loadContext`, création paresseuse assumée). Un
     * membre ayant trois deals engagés et n'ayant jamais ouvert un fil lisait
     * donc « Aucune conversation » — sous la phrase « Un fil s'ouvre dès qu'une
     * demande est acceptée ». Mesuré en base le 28/11/2026 : trois deals
     * (un PICKED_UP, deux COMPLETED), zéro ligne.
     *
     * La règle qui dit si un fil EXISTE est `conversationExists` : elle décidait
     * déjà de l'accès, elle décide maintenant aussi de la liste. Une seule
     * définition, et elle est déjà sous fiche.
     *
     * Et la liste N'ÉCRIT PAS (CQS, D83) : matérialiser les lignes manquantes
     * ici rendrait le nombre de lignes dépendant de qui a ouvert quel écran et
     * ferait d'un GET une opération non idempotente. Le fil se matérialise
     * quand on l'OUVRE, par `by-deal/:bookingId` — d'où un `id` nullable dans
     * le résumé.
     */
    async list(userId: string): Promise<ConversationListResponse> {
      const now = clock();
      // Les deals où JE suis partie et où le fil existe, au sens de la règle.
      const bookings = (await prisma.booking.findMany({
        where: {
          isDeleted: false,
          status: { in: [...CONVERSATION_OPEN_STATUSES] },
          OR: [{ shipperId: userId }, { carrierId: userId }],
        },
        select: BOOKING_SELECT,
        /**
         * **D260 — UN `take` SANS `orderBy` EST UNE TRONCATURE AU HASARD.**
         * Ce `take: 100` n'en avait pas : au-delà de cent deals éligibles,
         * QUELLES conversations entrent dans la liste était décidé par l'ordre
         * naturel de Mongo, et pouvait changer d'un appel à l'autre.
         *
         * La clé choisie est **exactement celle du repli de tri**
         * (`activiteDuFil` : `acceptedAt ?? createdAt`). On garde donc les cent
         * deals les plus récemment engagés — la meilleure approximation
         * disponible **sans joindre les messages**, et elle ne peut pas
         * contredire le tri appliqué juste après.
         */
        orderBy: [{ acceptedAt: 'desc' }, { createdAt: 'desc' }],
        take: 100,
      })) as unknown as BookingRow[];
      if (bookings.length === 0) return { items: [], totalUnread: 0 };

      const bookingIds = bookings.map((b) => b.id);
      const rows = await prisma.conversation.findMany({ where: { bookingId: { in: bookingIds } } });
      const convByBooking = new Map(rows.map((r) => [r.bookingId, r]));
      const convIds = rows.map((r) => r.id);
      const counterpartIds = bookings.map((b) => (b.shipperId === userId ? b.carrierId : b.shipperId));

      const [users, meetups, lastMessages] = await Promise.all([
        prisma.user.findMany({ where: { id: { in: [...new Set(counterpartIds)] } }, select: { id: true, isDeleted: true, firstName: true, avatar: { select: { url: true } } } }),
        convIds.length === 0
          ? Promise.resolve([])
          : prisma.meetup.findMany({ where: { conversationId: { in: convIds }, status: { in: ["PROPOSED", "ACCEPTED"] } } }),
        /**
         * **D260 — LE DERNIER MESSAGE DE CHAQUE FIL, UN FIL À LA FOIS.**
         *
         * C'était **un seul** `findMany({ take: 200 })` portant sur TOUS les
         * fils, dont on gardait le premier message rencontré par conversation.
         * Un budget partagé entre les lignes : **un seul fil bavard consommait
         * les deux cents et affamait les autres** — leur aperçu disparaissait,
         * et `activiteDuFil` retombait alors sur la date du DEAL.
         *
         * > **Un ordre qui dépend de ce que les autres lignes ont consommé
         * > n'est pas un ordre, c'est un tirage.**
         *
         * Le coût est assumé et borné : une lecture par fil, au plus cent,
         * et c'est déjà le régime du comptage des non-lus juste en dessous.
         * *Un budget partagé est le défaut lui-même, pas sa taille* — le
         * monter à mille l'aurait seulement éloigné.
         */
        Promise.all(
          rows.map(async (r) =>
            prisma.message.findFirst({
              where: { conversationId: r.id },
              orderBy: { createdAt: "desc" },
              select: { conversationId: true, body: true, authorRole: true, createdAt: true },
            })
          )
        ),
      ]);
      const userBy = new Map(users.map((u) => [u.id, u]));
      const lastBy = new Map<string, NonNullable<(typeof lastMessages)[number]>>();
      for (const m of lastMessages) if (m) lastBy.set(m.conversationId, m);

      // Un fil non matérialisé n'a aucun message : zéro non-lu, sans requête.
      const unreadByConv = new Map<string, number>(
        await Promise.all(
          rows.map(async (r): Promise<[string, number]> => {
            const since = r.shipperId === userId ? r.shipperLastReadAt : r.carrierLastReadAt;
            const n = await prisma.message.count({
              where: { conversationId: r.id, authorRole: { not: r.shipperId === userId ? "SHIPPER" : "CARRIER" }, ...(since ? { createdAt: { gt: since } } : {}) },
            });
            return [r.id, n];
          })
        )
      );

      const writeDays = (await settings.get())["messaging.writeDaysAfterEnd"]; // D62
      const items: ConversationSummary[] = bookings.map((booking) => {
        const conv = convByBooking.get(booking.id) ?? null;
        const role = booking.shipperId === userId ? "SHIPPER" : "CARRIER";
        const counterpart = userBy.get(role === "SHIPPER" ? booking.carrierId : booking.shipperId);
        const access = conversationAccess(booking, now, writeDays);
        /**
         * D181 — LES MARQUEURS DE L'AUTRE. `unreadCount` dit ce que MOI je n'ai
         * pas lu ; ceux-ci disent jusqu'où l'autre a reçu et lu. Si je suis
         * l'Expéditeur, l'autre est le Voyageur : ce sont donc les champs
         * `carrier*` — l'inversion est le seul endroit où ce lot peut se
         * tromper en silence, d'où une fiche qui la joue dans les deux sens.
         *
         * `accusesServis` les tait sur un fil clos ou en litige (D55) : un
         * accusé coordonne une remise, il ne trace pas une présence. Le fil
         * n'étant alors plus en écriture, personne n'attend de réponse.
         */
        const marqueurs = conv === null || !accusesServis(access)
          ? { livre: null, lu: null }
          : role === "SHIPPER"
            ? { livre: conv.carrierLastDeliveredAt, lu: conv.carrierLastReadAt }
            : { livre: conv.shipperLastDeliveredAt, lu: conv.shipperLastReadAt };
        const last = conv ? lastBy.get(conv.id) : undefined;
        const mine = conv ? (meetups.filter((m) => m.conversationId === conv.id) as unknown as MeetupRow[]) : [];
        const next = nextMeetupOf(mine, now);
        return {
          id: conv?.id ?? null,
          bookingId: booking.id,
          role,
          counterpart: { id: counterpart?.id ?? "", firstName: nomDeLaContrepartie(counterpart), avatarUrl: counterpart?.avatar?.url ?? null },
          corridor: { originCity: booking.trip.originCity, destinationCity: booking.trip.destinationCity, departureAt: iso(booking.trip.departureAt) },
          bookingStatus: booking.status,
          lastMessage: last ? { body: last.body.slice(0, 140), authorRole: last.authorRole as MessageDto["authorRole"], createdAt: last.createdAt.toISOString() } : null,
          unreadCount: conv ? (unreadByConv.get(conv.id) ?? 0) : 0,
          counterpartLastDeliveredAt: iso(marqueurs.livre),
          counterpartLastReadAt: iso(marqueurs.lu),
          nextMeetup: next ? toMeetupDto(next) : null,
          access,
        };
      });

      // D124 2A — un fil sans message n'a pas de dernière activité : il prend
      // celle du DEAL (le moment où il a commencé d'exister). Le plus vivant
      // d'abord, dans les deux cas.
      items.sort((a, b) => activiteDuFil(b, bookings) - activiteDuFil(a, bookings));
      return { items, totalUnread: items.reduce((a, i) => a + i.unreadCount, 0) };
    },

    /** Le fil : messages du plus ancien au plus récent, rendez-vous, état du numéro. */
    async thread(userId: string, conversationId: string, cursor?: string): Promise<ConversationThreadResponse> {
      const now = clock();
      const { booking, conversation, role, access } = await loadContext(userId, { conversationId });
      const [rawMessages, meetupRows, counterpart, reveal, dernier, nonLus] = await Promise.all([
        prisma.message.findMany({
          where: { conversationId: conversation.id },
          orderBy: { createdAt: "desc" },
          take: MESSAGES_PAGE_SIZE + 1,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }),
        prisma.meetup.findMany({ where: { conversationId: conversation.id }, orderBy: { createdAt: "desc" } }),
        prisma.user.findUnique({ where: { id: counterpartIdOf(role, booking) }, select: { id: true, isDeleted: true, firstName: true, phoneE164: true, avatar: { select: { url: true } } } }),
        prisma.phoneReveal.findUnique({ where: { conversationId_revealedToId: { conversationId: conversation.id, revealedToId: userId } } }),
        /**
         * D181 — **DEUX CHAMPS QUI ÉTAIENT SERVIS COMME DES CONSTANTES, et le
         * second avait DÉSACTIVÉ le marquage de lecture du site.**
         *
         * `unreadCount: 0` et `lastMessage: null` étaient écrits en dur ici.
         * Tant que personne ne les lisait, c'était un détail. Mais
         * `ConversationThread.tsx` fait `if (fautIlMarquerLu(data.conversation))
         * markRead.mutate()`, et `fautIlMarquerLu` lit exactement ce
         * `unreadCount` : la condition était **toujours fausse**, donc **le site
         * n'a jamais marqué un fil comme lu**. Conséquences mesurables : la
         * pastille de l'en-tête ne se vidait pas, et le cron de relance
         * (`unread-reminder.service.ts`, qui lit `shipperLastReadAt`) continuait
         * d'envoyer des e-mails pour des messages déjà lus.
         *
         * **Le téléphone, lui, marchait** — il ne lit pas ce compteur, il suit
         * l'identifiant du dernier message. C'est pour cela que personne ne l'a
         * vu : un seul front était atteint, et pas celui qu'on teste au doigt.
         *
         * D117 bis ④ avait corrigé `>= 0` en `> 0` sur le bon raisonnement, et
         * a ainsi changé une condition **toujours vraie** en une condition
         * **toujours fausse** — parce que la valeur lue était une constante.
         * *Une condition corrigée sur une valeur constante est une condition
         * désactivée.* La leçon n'est pas « il fallait écrire autre chose »,
         * c'est que le défaut vivait dans la COMPOSITION de deux fichiers
         * corrects (D104, D105, et la famille entière de ce dépôt).
         *
         * Le dernier message vient d'une lecture dédiée et non de `page` : avec
         * un curseur, `page` porte les messages ANCIENS — le prendre là aurait
         * été une seconde valeur fausse à la place d'une constante fausse.
         */
        prisma.message.findFirst({
          where: { conversationId: conversation.id },
          orderBy: { createdAt: "desc" },
          select: { body: true, authorRole: true, createdAt: true },
        }),
        prisma.message.count({
          where: {
            conversationId: conversation.id,
            authorRole: { not: role },
            ...(role === "SHIPPER"
              ? conversation.shipperLastReadAt
                ? { createdAt: { gt: conversation.shipperLastReadAt } }
                : {}
              : conversation.carrierLastReadAt
                ? { createdAt: { gt: conversation.carrierLastReadAt } }
                : {}),
          },
        }),
      ]);
      // Voir le commentaire de `list()` : si je suis l'Expéditeur, l'autre est le Voyageur.
      const marqueurs = !accusesServis(access)
        ? { livre: null, lu: null }
        : role === "SHIPPER"
          ? { livre: conversation.carrierLastDeliveredAt, lu: conversation.carrierLastReadAt }
          : { livre: conversation.shipperLastDeliveredAt, lu: conversation.shipperLastReadAt };
      const hasMore = rawMessages.length > MESSAGES_PAGE_SIZE;
      const page = hasMore ? rawMessages.slice(0, MESSAGES_PAGE_SIZE) : rawMessages;
      const meetups = meetupRows as unknown as MeetupRow[];
      const acceptedPickup = meetups.find((m) => m.kind === "PICKUP" && m.status === "ACCEPTED") ?? null;
      const window = phoneRevealWindow({ pickupStartAt: acceptedPickup?.startAt ?? null, departureAt: booking.trip.departureAt }, now, (await settings.get())["messaging.phoneRevealLeadHours"]);
      const next = nextMeetupOf(meetups, now);

      return {
        conversation: {
          id: conversation.id,
          bookingId: booking.id,
          role,
          counterpart: { id: counterpart?.id ?? "", firstName: nomDeLaContrepartie(counterpart), avatarUrl: counterpart?.avatar?.url ?? null },
          corridor: { originCity: booking.trip.originCity, destinationCity: booking.trip.destinationCity, departureAt: iso(booking.trip.departureAt) },
          bookingStatus: booking.status,
          lastMessage: dernier ? { body: dernier.body.slice(0, 140), authorRole: dernier.authorRole as MessageDto["authorRole"], createdAt: dernier.createdAt.toISOString() } : null,
          unreadCount: nonLus,
          counterpartLastDeliveredAt: iso(marqueurs.livre),
          counterpartLastReadAt: iso(marqueurs.lu),
          nextMeetup: next ? toMeetupDto(next) : null,
          access,
        },
        messages: page.reverse().map(toMessageDto),
        meetups: meetups.map(toMeetupDto),
        nextCursor: hasMore ? page[0].id : null,
        phone: { revealed: !!reveal, phoneE164: reveal ? counterpart?.phoneE164 ?? null : null, opensAt: iso(window.opensAt) },
      };
    },

    /** Le fil d'un deal : la conversation est créée à la demande au premier accès (D61 2A). */
    async threadByDeal(userId: string, bookingId: string): Promise<ConversationThreadResponse> {
      const { conversation } = await loadContext(userId, { bookingId });
      return this.thread(userId, conversation.id);
    },

    /**
     * Signaler un message de l'autre partie (D61 7A). Un enregistrement de modération, pas une
     * transition du fil : pas d'événement outbox (A140), le support le voit dans sa file et sur l'accueil.
     */
    async reportMessage(userId: string, conversationId: string, messageId: string, input: ReportMessageRequest): Promise<ReportMessageResponse> {
      const { conversation, role } = await loadContext(userId, { conversationId });
      const message = await prisma.message.findFirst({ where: { id: messageId, conversationId: conversation.id }, select: { id: true, kind: true, authorRole: true, flaggedContact: true } });
      if (!message) throw new NotFoundError("Message not found.", { code: "MESSAGE_NOT_FOUND" });
      const existing = await prisma.report.findFirst({ where: { targetType: "MESSAGE", targetId: message.id, reporterUserId: userId }, select: { id: true } });
      const verdict = canReportMessage(role, message, !!existing);
      if (!verdict.allowed) {
        if (verdict.reason === "ALREADY_REPORTED") throw new ConflictError("You already reported this message.", { code: "ALREADY_REPORTED" });
        throw new ValidationError(verdict.reason === "OWN_MESSAGE" ? "You cannot report your own message." : "Only text messages can be reported.", { code: verdict.reason });
      }
      // A198 (g) — la lecture d'unicité ci-dessus ne réserve rien : deux clics simultanés créaient DEUX dossiers
      // de modération. Il n'existe pas d'index unique possible ici (re-signaler un message dont le dossier a été
      // CLOS est légitime : un index simple l'interdirait). On rend donc le conflit DÉTECTABLE en écrivant, dans la
      // même transaction, le message visé — document froid, qu'aucun autre geste n'écrit en continu. Deux
      // transactions concurrentes se disputent alors ce document : MongoDB en rejette une (P2034), le rejeu relit,
      // voit le dossier de l'autre et rend le refus métier. `flaggedContact` est réécrit À SA VALEUR : c'est une
      // écriture, pas un changement — le message n'est pas modifié par le fait d'être signalé.
      const report = await withWriteConflictRetry(() =>
        prisma.$transaction(async (tx) => {
          const deja = await tx.report.findFirst({ where: { targetType: "MESSAGE", targetId: message.id, reporterUserId: userId }, select: { id: true } });
          if (deja) throw new ConflictError("You already reported this message.", { code: "ALREADY_REPORTED" });
          await tx.message.updateMany({ where: { id: message.id }, data: { flaggedContact: message.flaggedContact } });
          return tx.report.create({
            data: { reporterUserId: userId, targetType: "MESSAGE", targetId: message.id, reason: input.reason, details: input.details?.trim() || null, status: "OPEN" },
            select: { id: true, createdAt: true },
          });
        })
      );
      return { reportId: report.id, createdAt: report.createdAt.toISOString() };
    },

    /**
     * Marque le fil comme lu jusqu'à maintenant. A195 — le marqueur n'AVANCE que : deux clients du même
     * membre (onglet et téléphone) qui marquent lu à une seconde d'écart écrivaient sans condition, et le
     * plus lent ramenait le marqueur en arrière — des messages déjà lus redevenaient non lus. Pitfall Mongo :
     * un marqueur ABSENT n'est vu par aucun filtre → OR explicite sur `null` / `isSet: false`.
     */
    async markRead(userId: string, conversationId: string): Promise<{ readAt: string }> {
      const now = clock();
      const { conversation, role } = await loadContext(userId, { conversationId });
      const champ = role === "SHIPPER" ? "shipperLastReadAt" : "carrierLastReadAt";
      await prisma.conversation.updateMany({
        where: { id: conversation.id, OR: [{ [champ]: null }, { [champ]: { isSet: false } }, { [champ]: { lt: now } }] } as never,
        data: { [champ]: now },
      });
      return { readAt: now.toISOString() };
    },

    /**
     * D181 — UN LOT D'ACCUSÉS, et c'est le geste qui écrit « distribué ».
     *
     * ── POURQUOI UNE ROUTE ET PAS LE `GET` DE LA LISTE ──────────────────────
     * Le `GET` sait déjà qui lit : avancer le marqueur en servant la liste
     * n'aurait coûté aucun appel. **Le dépôt l'interdit** — *une fonction qui
     * répond à une question n'écrit jamais* (CQS, D83, payé par un « Cannot
     * update a component while rendering a different component »). Et un `GET`
     * qui écrit n'est plus idempotent : deux onglets ouverts, et la liste
     * devient un geste.
     *
     * ── POURQUOI AUCUNE CLÉ D'IDEMPOTENCE ──────────────────────────────────
     * Le marqueur est l'instant du DERNIER, et l'écriture n'AVANCE que (A195).
     * Un lot rejoué — reprise de réseau, double envoi, file hors-ligne vidée
     * deux fois — est un **no-op par construction**. C'est l'économie que des
     * accusés par message auraient fait payer en clé, en table et en purge.
     *
     * ── QUATRE ÉCRITURES AU PLUS, QUEL QUE SOIT LE NOMBRE DE FILS ──────────
     * Les fils sont groupés par rôle de l'appelant et par marqueur : un
     * `updateMany` par couple, avec le garde monotone. Cent fils tiennent donc
     * dans quatre requêtes et non dans cent.
     *
     * ── UN FIL ÉCARTÉ NE FAIT PAS ÉCHOUER LE LOT ───────────────────────────
     * Un identifiant inconnu, ou un fil dont l'appelant n'est pas participant,
     * est **écarté en silence** et rendu dans `ignored` : *un accusé perdu est
     * un détail, un lot perdu est une interface qui ment.* Le client peut
     * cesser de le redemander. Et c'est un contrôle de participation côté
     * SERVEUR : la liste vient du client, elle ne prouve rien.
     *
     * ── ON ENREGISTRE TOUJOURS, MÊME CE QU'ON NE SERT PAS ──────────────────
     * `accusesServis` tait les marqueurs d'un fil clos ou en litige à la
     * contrepartie. Il ne les empêche pas d'être ÉCRITS : la lecture d'un fil
     * clos efface la pastille de son auteur et arrête les relances. *Taire un
     * fait à l'autre n'est pas une raison de l'oublier pour soi.*
     */
    async submitReceipts(userId: string, input: SubmitReceiptsRequest): Promise<SubmitReceiptsResponse> {
      const now = clock();
      const demandes = [
        ...(input.delivered ?? []).map((id) => ({ id, quoi: "delivered" as const })),
        ...(input.read ?? []).map((id) => ({ id, quoi: "read" as const })),
      ];
      const ids = [...new Set(demandes.map((d) => d.id))];
      if (ids.length === 0) return { at: now.toISOString(), delivered: 0, read: 0, ignored: [] };

      /**
       * Le rôle de l'appelant se lit sur la CONVERSATION (`shipperId` /
       * `carrierId`), pas sur le deal : le fil porte déjà les deux parties, ce
       * qui évite autant de lectures de `Booking` que de fils. Un fil absent de
       * cette réponse est un fil inconnu ; un fil présent où l'appelant n'est
       * ni l'un ni l'autre est un fil qui n'est pas le sien — les deux finissent
       * dans `ignored`, sans distinction servie (semantique 403/404, D-existant :
       * on ne révèle pas l'existence d'une ressource).
       */
      const fils = await prisma.conversation.findMany({
        where: { id: { in: ids } },
        select: { id: true, shipperId: true, carrierId: true },
      });
      const roleParFil = new Map<string, "SHIPPER" | "CARRIER">();
      for (const fil of fils) {
        const role = roleOf(userId, fil);
        if (role) roleParFil.set(fil.id, role);
      }
      const ignored = ids.filter((id) => !roleParFil.has(id));

      // Quatre paniers : (mon rôle) × (remise | lecture). Le champ écrit est
      // TOUJOURS celui de l'appelant — on n'accuse jamais pour l'autre.
      const paniers = {
        shipperLastDeliveredAt: [] as string[],
        carrierLastDeliveredAt: [] as string[],
        shipperLastReadAt: [] as string[],
        carrierLastReadAt: [] as string[],
      };
      for (const demande of demandes) {
        const role = roleParFil.get(demande.id);
        if (!role) continue;
        const champ =
          demande.quoi === "delivered"
            ? role === "SHIPPER"
              ? "shipperLastDeliveredAt"
              : "carrierLastDeliveredAt"
            : role === "SHIPPER"
              ? "shipperLastReadAt"
              : "carrierLastReadAt";
        if (!paniers[champ].includes(demande.id)) paniers[champ].push(demande.id);
      }

      /**
       * Le garde monotone, et il porte DEUX raisons.
       *
       * A195 : deux clients du même membre (un onglet et un téléphone) qui
       * accusent à une seconde d'écart écrivaient sans condition, et le plus
       * lent ramenait le marqueur en arrière — des messages déjà lus
       * redevenaient non lus.
       *
       * Piège Mongo : un marqueur ABSENT n'est vu par AUCUN filtre, `not`
       * compris — d'où l'alternative explicite sur `null` et `isSet: false`.
       * Les deux champs de remise sont ABSENTS sur tous les fils existants, donc
       * ce n'est pas théorique : c'est le cas NORMAL au premier accusé.
       */
      const avancer = async (champ: keyof typeof paniers, cibles: string[]): Promise<number> => {
        if (cibles.length === 0) return 0;
        const ecrit = await prisma.conversation.updateMany({
          where: { id: { in: cibles }, OR: [{ [champ]: null }, { [champ]: { isSet: false } }, { [champ]: { lt: now } }] } as never,
          data: { [champ]: now },
        });
        return ecrit.count;
      };

      const [sd, cd, sr, cr] = await Promise.all([
        avancer("shipperLastDeliveredAt", paniers.shipperLastDeliveredAt),
        avancer("carrierLastDeliveredAt", paniers.carrierLastDeliveredAt),
        avancer("shipperLastReadAt", paniers.shipperLastReadAt),
        avancer("carrierLastReadAt", paniers.carrierLastReadAt),
      ]);

      return { at: now.toISOString(), delivered: sd + cd, read: sr + cr, ignored };
    },

    /** Poster un message : gardes du code de livraison et des coordonnées, puis transaction + outbox. */
    async postMessage(userId: string, conversationId: string, input: PostMessageRequest): Promise<MessageDto> {
      const now = clock();
      const { booking, conversation, role, access } = await loadContext(userId, { conversationId });
      if (!access.canWrite) throw new ValidationError("This conversation is read-only.", { code: "CONVERSATION_READ_ONLY", reason: access.reason });
      const body = normalizeBody(input.body);
      if (!body) throw new ValidationError("The message is empty.", { code: "EMPTY_MESSAGE" });

      // D43 / D61 4A — le code de livraison ne voyage JAMAIS : on compare les groupes de six chiffres au hash.
      if (booking.deliveryCodeHash) {
        for (const candidate of sixDigitCandidates(body)) {
          if (await bcrypt.compare(candidate, booking.deliveryCodeHash)) {
            throw new ValidationError("This message contains the delivery code. Give it in person, never in writing.", { code: "DELIVERY_CODE_IN_MESSAGE" });
          }
        }
      }
      const contact = detectContactInfo(body);
      const created = await writeMessage(
        conversation.id,
        { kind: "TEXT", authorId: userId, authorRole: role, body, photoUrls: input.photoUrls ?? [], flaggedContact: contact.flagged },
        (messageId) =>
          ({
            ...envelopeFor(conversation.id, now),
            eventType: "conversation.message_posted",
            payload: { ...eventBase(booking, conversation.id, role, userId), messageId, preview: body.slice(0, MESSAGING_PREVIEW_MAX) },
          }) as MessagingDomainEvent,
        now
      );
      const message = await prisma.message.findUniqueOrThrow({ where: { id: created.id } });
      return toMessageDto(message as never);
    },

    /** Proposer un rendez-vous : la proposition ouverte du même type est remplacée (contre-proposition). */
    async proposeMeetup(userId: string, conversationId: string, input: ProposeMeetupRequest): Promise<MeetupDto> {
      const now = clock();
      const { booking, conversation, role, access } = await loadContext(userId, { conversationId });
      if (!access.canWrite) throw new ValidationError("This conversation is read-only.", { code: "CONVERSATION_READ_ONLY", reason: access.reason });
      const slot = { startAt: new Date(input.startAt), endAt: new Date(input.endAt) };
      const check = validateMeetupSlot(slot, now);
      if (!check.ok) throw new ValidationError("Invalid meeting slot.", { code: "INVALID_MEETUP_SLOT", reason: check.reason });

      // A195 — UNE transaction : annuler la proposition ouverte, créer la nouvelle, écrire le message et
      // l'événement (D2). Les trois écritures tombent ou passent ensemble, et comme le message touche la
      // CONVERSATION, deux propositions simultanées se disputent ce document : la perdante est rejouée et
      // annule alors la proposition de la gagnante — une contre-proposition, jamais deux propositions ouvertes.
      const meetup = await withWriteConflictRetry(() =>
        prisma.$transaction(async (tx) => {
          // Une seule proposition ouverte par type : la nouvelle remplace la precedente.
          await tx.meetup.updateMany({ where: { conversationId: conversation.id, kind: input.kind as never, status: "PROPOSED" }, data: { status: "CANCELLED", cancelledAt: now } });
          const cree = await tx.meetup.create({
            data: {
              conversationId: conversation.id,
              bookingId: booking.id,
              kind: input.kind as never,
              proposedByRole: role,
              proposedById: userId,
              placeLabel: input.placeLabel,
              placeDetails: input.placeDetails ?? null,
              startAt: slot.startAt,
              endAt: slot.endAt,
            },
          });
          await writeMessageIn(
            tx as TxClient,
            conversation.id,
            { kind: "MEETUP", authorId: userId, authorRole: role, body: input.placeLabel, systemKey: "meetup.proposed", systemData: { meetupId: cree.id, kind: input.kind, placeLabel: input.placeLabel, startAt: slot.startAt.toISOString(), endAt: slot.endAt.toISOString() } },
            () =>
              ({
                ...envelopeFor(conversation.id, now),
                eventType: "conversation.meetup_proposed",
                payload: { ...eventBase(booking, conversation.id, role, userId), meetupId: cree.id, kind: input.kind, placeLabel: input.placeLabel, startAt: slot.startAt.toISOString() },
              }) as MessagingDomainEvent,
            now
          );
          return cree;
        })
      );
      return toMeetupDto(meetup as unknown as MeetupRow);
    },

    /** Accepter : réservé à l'autre partie, verrou optimiste sur le statut PROPOSED. */
    async acceptMeetup(userId: string, conversationId: string, meetupId: string): Promise<MeetupDto> {
      const now = clock();
      const { booking, conversation, role, access } = await loadContext(userId, { conversationId });
      if (!access.canWrite) throw new ValidationError("This conversation is read-only.", { code: "CONVERSATION_READ_ONLY", reason: access.reason });
      const meetup = await prisma.meetup.findFirst({ where: { id: meetupId, conversationId: conversation.id } });
      if (!meetup) throw new NotFoundError("Meeting not found.", { code: "MEETUP_NOT_FOUND" });
      const check = canAcceptMeetup(meetup as unknown as MeetupRow, role);
      if (!check.ok) throw new ValidationError("This meeting cannot be accepted.", { code: "MEETUP_NOT_ACCEPTABLE", reason: check.reason });

      // A195 — la garde `status: "PROPOSED"` tenait déjà le double clic, mais le changement d'état était
      // commité AVANT son message et son événement (D2 : jamais deux transactions). Tout tient ici.
      const fresh = await withWriteConflictRetry(() =>
        prisma.$transaction(async (tx) => {
          const updated = await tx.meetup.updateMany({ where: { id: meetupId, status: "PROPOSED" }, data: { status: "ACCEPTED", acceptedAt: now } });
          if (updated.count === 0) throw new ValidationError("This meeting was just changed. Reload the conversation.", { code: "MEETUP_CHANGED" });
          // ANO-WEB-47 (recette 5.15) — un seul rendez-vous confirmé par type : accepter une re-proposition remplace le
          // précédent confirmé (il est annulé), sinon l'ancre du numéro (D61 3A) et la liste hésiteraient entre deux.
          await tx.meetup.updateMany({ where: { conversationId: conversation.id, kind: meetup.kind as never, status: "ACCEPTED", id: { not: meetupId } }, data: { status: "CANCELLED", cancelledAt: now } });
          const relu = (await tx.meetup.findUniqueOrThrow({ where: { id: meetupId } })) as unknown as MeetupRow;
          await writeMessageIn(
            tx as TxClient,
            conversation.id,
            { kind: "MEETUP", authorId: userId, authorRole: role, body: relu.placeLabel, systemKey: "meetup.accepted", systemData: { meetupId: relu.id, kind: relu.kind, placeLabel: relu.placeLabel, startAt: relu.startAt.toISOString() } },
            () =>
              ({
                ...envelopeFor(conversation.id, now),
                eventType: "conversation.meetup_accepted",
                payload: { ...eventBase(booking, conversation.id, role, userId), meetupId: relu.id, kind: relu.kind as "PICKUP" | "DELIVERY", placeLabel: relu.placeLabel, startAt: relu.startAt.toISOString() },
              }) as MessagingDomainEvent,
            now
          );
          return relu;
        })
      );
      return toMeetupDto(fresh);
    },

    /** Révéler le numéro de l'autre partie : au plus tôt deux heures avant le rendez-vous, tracé. */
    async revealPhone(userId: string, conversationId: string): Promise<RevealPhoneResponse> {
      const now = clock();
      const { booking, conversation, role } = await loadContext(userId, { conversationId });
      const meetups = (await prisma.meetup.findMany({ where: { conversationId: conversation.id, kind: "PICKUP", status: "ACCEPTED" } })) as unknown as MeetupRow[];
      const window = phoneRevealWindow({ pickupStartAt: meetups[0]?.startAt ?? null, departureAt: booking.trip.departureAt }, now, (await settings.get())["messaging.phoneRevealLeadHours"]);
      if (!window.allowed) {
        throw new ValidationError(
          window.reason === "TOO_EARLY" ? `The phone number opens ${window.opensAt?.toISOString() ?? "later"}.` : "No meeting or departure date to open the phone number.",
          { code: window.reason ?? "NOT_ALLOWED" }
        );
      }
      const counterpartId = counterpartIdOf(role, booking);
      const counterpart = await prisma.user.findUniqueOrThrow({ where: { id: counterpartId }, select: { firstName: true, phoneE164: true } });
      const existing = await prisma.phoneReveal.findUnique({ where: { conversationId_revealedToId: { conversationId: conversation.id, revealedToId: userId } } });
      if (existing) return { phoneE164: counterpart.phoneE164, firstName: counterpart.firstName, revealedAt: existing.revealedAt.toISOString() };

      // A195 — la trace de révélation, le message système et l'événement dans UNE transaction (D2) : un numéro
      // révélé sans trace serait exactement ce que la trace doit empêcher. Double clic : la paire
      // (conversation, destinataire) est UNIQUE, la seconde création est refusée par la base → on relit la trace
      // de la première et on rend le même numéro (le geste est idempotent, pas une erreur).
      try {
        await withWriteConflictRetry(() =>
          prisma.$transaction(async (tx) => {
            await tx.phoneReveal.create({ data: { conversationId: conversation.id, bookingId: booking.id, revealedToId: userId, revealedUserId: counterpartId, revealedAt: now } });
            await writeMessageIn(
              tx as TxClient,
              conversation.id,
              { kind: "SYSTEM", authorId: null, authorRole: "SYSTEM", body: "phone.revealed", systemKey: "phone.revealed", systemData: { role } },
              () =>
                ({
                  ...envelopeFor(conversation.id, now),
                  eventType: "conversation.phone_revealed",
                  payload: { ...eventBase(booking, conversation.id, role, userId), revealedUserId: counterpartId },
                }) as MessagingDomainEvent,
              now
            );
          })
        );
      } catch (e) {
        if (!estCollisionUnique(e)) throw e;
        const deja = await prisma.phoneReveal.findUniqueOrThrow({ where: { conversationId_revealedToId: { conversationId: conversation.id, revealedToId: userId } } });
        return { phoneE164: counterpart.phoneE164, firstName: counterpart.firstName, revealedAt: deja.revealedAt.toISOString() };
      }
      return { phoneE164: counterpart.phoneE164, firstName: counterpart.firstName, revealedAt: now.toISOString() };
    },
  };
}

export type ConversationService = ReturnType<typeof makeConversationService>;
