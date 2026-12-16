/**
 * messaging-events.schema.ts — événements de messagerie (chantier F D61, puis D340)
 * ==================================================================================
 * Même discipline que les événements booking (D2) : enveloppe commune, union discriminée,
 * validés par le relais AVANT publication. Topic dédié `messaging-events` : le relais du
 * deal-service ne lit que `aggregateType: "booking"`, celui du message-service les DEUX agrégats
 * de la messagerie — `conversation` (D61) et `direct_thread` (D340), voir
 * `MESSAGING_AGGREGATE_TYPES` en bas de fichier.
 */
import { z } from "zod";
import { ObjectIdSchema } from "../common";

export const MESSAGING_EVENT_TYPES = ["conversation.message_posted", "conversation.meetup_proposed", "conversation.meetup_accepted", "conversation.phone_revealed", "direct_thread.message_posted"] as const;
export const MessagingEventTypeSchema = z.enum(MESSAGING_EVENT_TYPES).meta({ id: "MessagingEventType" });
export type MessagingEventType = (typeof MESSAGING_EVENT_TYPES)[number];

/**
 * **LA BORNE DE L'APERÇU, À SON UNIQUE DOMICILE.**
 *
 * Elle vivait en `z.string().max(140)` dans le schéma **et** en `body.slice(0, 140)` dans
 * `conversation.service.ts` — *deux écritures d'un même nombre, donc deux nombres le jour où l'une
 * bouge* (D110). D340 l'exporte parce qu'un second agrégat allait en écrire une troisième copie.
 *
 * ⚠️ Ce n'est pas un détail d'affichage : *un aperçu n'est pas le fil*, et une base de
 * notifications ne doit jamais permettre de reconstituer un message.
 */
export const MESSAGING_PREVIEW_MAX = 140;

const envelope = {
  aggregateType: z.literal("conversation"),
  aggregateId: ObjectIdSchema,
  occurredAt: z.iso.datetime(),
  correlationId: z.string().nullable(),
  schemaVersion: z.literal(1),
};

const basePayload = z.object({
  conversationId: ObjectIdSchema,
  bookingId: ObjectIdSchema,
  shipperId: ObjectIdSchema,
  carrierId: ObjectIdSchema,
  actorRole: z.enum(["SHIPPER", "CARRIER", "SYSTEM"]),
  actorId: ObjectIdSchema.nullable(),
  /** Le destinataire de la notification : l'AUTRE partie */
  recipientId: ObjectIdSchema,
  corridor: z.object({ originCity: z.string(), destinationCity: z.string() }),
});

export const MessagePostedEventSchema = z
  .object({
    ...envelope,
    eventType: z.literal("conversation.message_posted"),
    payload: basePayload.extend({ messageId: ObjectIdSchema, preview: z.string().max(MESSAGING_PREVIEW_MAX).describe("Extrait, jamais la totalité — l'email n'est pas le fil") }),
  })
  .meta({ id: "MessagePostedEvent" });

export const MeetupProposedEventSchema = z
  .object({
    ...envelope,
    eventType: z.literal("conversation.meetup_proposed"),
    payload: basePayload.extend({ meetupId: ObjectIdSchema, kind: z.enum(["PICKUP", "DELIVERY"]), placeLabel: z.string(), startAt: z.iso.datetime() }),
  })
  .meta({ id: "MeetupProposedEvent" });

export const MeetupAcceptedEventSchema = z
  .object({
    ...envelope,
    eventType: z.literal("conversation.meetup_accepted"),
    payload: basePayload.extend({ meetupId: ObjectIdSchema, kind: z.enum(["PICKUP", "DELIVERY"]), placeLabel: z.string(), startAt: z.iso.datetime() }),
  })
  .meta({ id: "MeetupAcceptedEvent" });

export const PhoneRevealedEventSchema = z
  .object({
    ...envelope,
    eventType: z.literal("conversation.phone_revealed"),
    payload: basePayload.extend({ revealedUserId: ObjectIdSchema }),
  })
  .meta({ id: "PhoneRevealedEvent" });

/* ══ Le fil DIRECT — un AUTRE agrégat, et c'est D340 ═══════════════════════════════════════════
 *
 * ── POURQUOI UNE ENVELOPPE À LUI, ET NON `envelope` CI-DESSUS ───────────────
 * D338 tranche qu'un fil direct **n'est pas une `Conversation` sans deal**. Le ranger sous
 * `aggregateType: "conversation"` exigerait de remplir `bookingId`, `shipperId`, `carrierId` et
 * `corridor`, **tous requis** par `basePayload` : il faudrait **mentir dans l'enveloppe** pour
 * satisfaire un filtre de relais. *Servir des champs toujours nuls « pour l'uniformité »
 * apprendrait au client à les ignorer* (D338 1A) — et ici ce serait pire : ils seraient FAUX.
 *
 * ── POURQUOI CET ÉVÉNEMENT EXISTE DEPUIS LE 16/12 SEULEMENT ─────────────────
 * R56.2 a livré le fil direct **sans aucun événement outbox**, en dérogation assumée à D2
 * (D339, acceptée le 16/12 *sous condition*). **D340 périme cette dérogation** : décider la
 * notification d'un premier message d'inconnu, c'est ouvrir un consommateur inter-services —
 * donc *on n'ajoute pas un événement, on OUVRE un agrégat*, avec son filtre de relais, sa
 * branche de consommateur et sa purge **dans le même lot**. Un événement ajouté sans ces trois
 * pièces recrée la fuite que D339 § 1B ① décrit : un événement que personne ne draine n'est pas
 * une trace, c'est une fuite.
 *
 * ── CE QUE LE PAYLOAD NE PORTE PAS ──────────────────────────────────────────
 * Ni rendez-vous, ni rôle (`SHIPPER`/`CARRIER`), ni corridor : un fil direct n'a ni deal, ni
 * trajet, ni côtés nommés. Il a **deux personnes**, et c'est tout ce qu'il déclare.
 */
const directEnvelope = {
  aggregateType: z.literal("direct_thread"),
  aggregateId: ObjectIdSchema,
  occurredAt: z.iso.datetime(),
  correlationId: z.string().nullable(),
  schemaVersion: z.literal(1),
};

export const DirectMessagePostedEventSchema = z
  .object({
    ...directEnvelope,
    eventType: z.literal("direct_thread.message_posted"),
    payload: z.object({
      threadId: ObjectIdSchema,
      /** Qui a écrit. Un fil direct n'a pas de rôle : il a un auteur. */
      authorId: ObjectIdSchema,
      /** Le destinataire de la notification : l'AUTRE participant. Même nom que `basePayload`, parce que le consommateur pose la même question aux deux agrégats. */
      recipientId: ObjectIdSchema,
      messageId: ObjectIdSchema,
      /**
       * Extrait, jamais la totalité — **même borne que le fil de deal**.
       *
       * ⚠️ *Un aperçu n'est pas le fil* : une base de notifications ne doit jamais permettre de
       * reconstituer un message, et D340 le redit parce que le fil direct est le vecteur de
       * désintermédiation le plus direct du produit.
       */
      preview: z.string().max(MESSAGING_PREVIEW_MAX).describe("Extrait, jamais la totalité — une base de notifications ne reconstitue pas un message"),
    }),
  })
  .meta({ id: "DirectMessagePostedEvent" });

export const MessagingDomainEventSchema = z
  .discriminatedUnion("eventType", [MessagePostedEventSchema, MeetupProposedEventSchema, MeetupAcceptedEventSchema, PhoneRevealedEventSchema, DirectMessagePostedEventSchema])
  .meta({ id: "MessagingDomainEvent" });
export type MessagingDomainEvent = z.infer<typeof MessagingDomainEventSchema>;

/**
 * **LES DEUX AGRÉGATS DU TOPIC `messaging-events`**, nommés plutôt que devinés.
 *
 * Le relais de ce service drainait `"conversation"` et rien d'autre ; depuis D340 il draine les
 * deux, et le cron de purge bat une fois par agrégat. *Un événement que personne ne purge n'est
 * pas une trace, c'est une fuite* — exposer la liste rend l'oubli d'une pièce visible à la fiche
 * plutôt qu'à la production.
 */
export const MESSAGING_AGGREGATE_TYPES = ["conversation", "direct_thread"] as const;
export type MessagingAggregateType = (typeof MESSAGING_AGGREGATE_TYPES)[number];
