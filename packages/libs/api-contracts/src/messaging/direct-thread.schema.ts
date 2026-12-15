/**
 * direct-thread.schema.ts — le fil DIRECT, entre deux membres, sans deal (D338, R56.2)
 * ====================================================================================
 * **Un fichier à part, et c'est la décision elle-même.** D338 tranche qu'un fil
 * direct n'est pas une `Conversation` sans deal mais un AUTRE objet : le mettre
 * dans `messaging.schema.ts` à côté des rendez-vous, du code de livraison et du
 * numéro révélé inviterait précisément la confusion que la décision écarte.
 *
 * ── CE QUE CE CONTRAT NE PORTE PAS, ET POURQUOI ─────────────────────────────
 * Ni rendez-vous, ni révélation de numéro, ni fenêtre d'écriture, ni rôle
 * (`SHIPPER` / `CARRIER`) : **ce sont des faits du DEAL** (D338 1A). Un fil
 * direct n'a ni remise à coordonner, ni médiation à protéger, ni rôles. Servir
 * des champs toujours nuls « pour l'uniformité » apprendrait au client à les
 * ignorer, et ferait du fil de deal le gabarit du fil direct — l'inverse de la
 * décision.
 */
import { z } from "zod";
import { ObjectIdSchema } from "../common";
import { MESSAGE_MAX_LENGTH } from "./messaging.schema";

/** Même borne de corps que le fil de deal : une seule longueur de message dans le produit. */
export const DIRECT_MESSAGE_MAX_LENGTH = MESSAGE_MAX_LENGTH;
export const DIRECT_MESSAGES_PAGE_SIZE = 50;

/**
 * Un message direct : **auteur, corps, date**, et rien de plus (D338 1D).
 *
 * `authorId` est REQUIS, là où `Message.authorId` est nullable : il n'existe
 * aucun message SYSTEM dans un fil direct — rien ne s'y annonce.
 *
 * `flaggedContact` n'est PAS un refus : les coordonnées sont détectées et
 * signalées à la modération, jamais bloquées (D61 5A). Le client le sert tel
 * quel ; c'est l'admin qui le lit.
 */
export const DirectMessageSchema = z
  .object({
    id: ObjectIdSchema,
    authorId: ObjectIdSchema,
    body: z.string(),
    flaggedContact: z.boolean().describe("Coordonnées détectées : averti, jamais bloqué"),
    createdAt: z.string().datetime(),
  })
  .meta({ id: "DirectMessage" });
export type DirectMessage = z.infer<typeof DirectMessageSchema>;

/**
 * Le résumé d'un fil, **vu par celui qui lit**.
 *
 * `id` n'est PAS nullable, à la différence de `ConversationSummary` (D124) : un
 * fil direct n'existe **que** s'il a été ouvert, donc sa ligne existe toujours.
 * *Là où une conversation est impliquée par un deal, un fil direct est un acte.*
 */
export const DirectThreadSummarySchema = z
  .object({
    id: ObjectIdSchema,
    counterpart: z.object({ id: ObjectIdSchema, firstName: z.string(), avatarUrl: z.string().nullable() }),
    lastMessage: z.object({ body: z.string(), authorId: ObjectIdSchema, createdAt: z.string().datetime() }).nullable(),
    unreadCount: z.number().int(),
    /** Jusqu'où l'AUTRE a lu — `null` tant qu'il n'a rien lu. Aucun accusé ne voyage par message (D181). */
    counterpartLastReadAt: z.string().datetime().nullable(),
    /** Le blocage vaut pour la SUITE (BLO-01) : le fil reste LISIBLE, l'écriture est refusée. */
    canWrite: z.boolean(),
    createdAt: z.string().datetime(),
  })
  .meta({ id: "DirectThreadSummary" });
export type DirectThreadSummary = z.infer<typeof DirectThreadSummarySchema>;

export const DirectThreadListResponseSchema = z
  .object({ items: z.array(DirectThreadSummarySchema), totalUnread: z.number().int() })
  .meta({ id: "DirectThreadListResponse" });
export type DirectThreadListResponse = z.infer<typeof DirectThreadListResponseSchema>;

export const DirectThreadResponseSchema = z
  .object({
    thread: DirectThreadSummarySchema,
    messages: z.array(DirectMessageSchema).describe("Du plus ancien au plus récent"),
    nextCursor: ObjectIdSchema.nullable().describe("Messages plus ANCIENS à charger"),
  })
  .meta({ id: "DirectThreadResponse" });
export type DirectThreadResponse = z.infer<typeof DirectThreadResponseSchema>;

/**
 * Ouvrir — **ou retrouver** — le fil avec un membre.
 *
 * Le geste est IDEMPOTENT par construction : la paire est unique, donc un
 * second appel rend le même fil. C'est ce qui permet au bouton « Discuter
 * avec X » de n'avoir qu'un seul comportement, qu'un fil existe ou non.
 */
export const OpenDirectThreadRequestSchema = z
  .object({ memberId: ObjectIdSchema.describe("Le membre à qui l'on veut écrire") })
  .meta({ id: "OpenDirectThreadRequest", description: "Ouvre le fil, ou rend celui qui existe déjà (idempotent)" });
export type OpenDirectThreadRequest = z.infer<typeof OpenDirectThreadRequestSchema>;

export const PostDirectMessageRequestSchema = z
  .object({ body: z.string().trim().min(1).max(DIRECT_MESSAGE_MAX_LENGTH) })
  .meta({ id: "PostDirectMessageRequest" });
export type PostDirectMessageRequest = z.infer<typeof PostDirectMessageRequestSchema>;

/**
 * Les refus servis au client, **nommés ici une seule fois** (A146 : un refus
 * métier porte un `details.code`, et ce code ARRIVE au client en production).
 *
 * ⚠️ `BLOCKED` est **NEUTRE** et le reste : jamais « cette personne vous a
 * bloqué », jamais un code qui diffère selon le sens du blocage. *Dire à
 * quelqu'un qu'il est bloqué transforme une mise à distance en motif de
 * représailles* (SIG-04 / BLO-02).
 */
export const DIRECT_THREAD_REFUSALS = [
  "INVALID_TARGET",
  "SELF_TARGET",
  "TARGET_NOT_FOUND",
  "BLOCKED",
  "DAILY_LIMIT_REACHED",
  "NOT_A_PARTY",
] as const;
export const DirectThreadRefusalSchema = z.enum(DIRECT_THREAD_REFUSALS).meta({ id: "DirectThreadRefusal" });
export type DirectThreadRefusal = z.infer<typeof DirectThreadRefusalSchema>;
