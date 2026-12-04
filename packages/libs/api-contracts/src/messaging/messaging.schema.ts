/**
 * messaging.schema.ts — coordination Expéditeur ↔ Voyageur (chantier F, D61)
 * ==========================================================================
 * Une conversation par deal, ouverte à l'acceptation. Le RENDEZ-VOUS est un objet
 * (proposé / accepté), pas une suite de messages ; le fil sert au reste.
 */
import { z } from "zod";
import { ReportDecisionSchema } from "../admin/report-decision.schema";
import { ObjectIdSchema } from "../common";

export const MESSAGE_MAX_LENGTH = 2000;
export const MESSAGE_MAX_PHOTOS = 5;
export const CONVERSATION_WRITE_DAYS_AFTER_END = 14;
export const PHONE_REVEAL_LEAD_HOURS = 2;

export const MessageKindSchema = z.enum(["TEXT", "SYSTEM", "MEETUP"]).meta({ id: "MessageKind" });
export type MessageKind = z.infer<typeof MessageKindSchema>;
export const MessageAuthorRoleSchema = z.enum(["SHIPPER", "CARRIER", "SYSTEM"]).meta({ id: "MessageAuthorRole" });
export const MeetupKindSchema = z.enum(["PICKUP", "DELIVERY"]).meta({ id: "MeetupKind" });
export type MeetupKind = z.infer<typeof MeetupKindSchema>;
export const MeetupStatusSchema = z.enum(["PROPOSED", "ACCEPTED", "CANCELLED"]).meta({ id: "MeetupStatus" });
export type MeetupStatus = z.infer<typeof MeetupStatusSchema>;

export const MessageSchema = z
  .object({
    id: ObjectIdSchema,
    kind: MessageKindSchema,
    authorRole: MessageAuthorRoleSchema,
    authorId: ObjectIdSchema.nullable(),
    body: z.string().describe("Texte de l'auteur, ou libellé de repli d'un message système"),
    photoUrls: z.array(z.string()),
    systemKey: z.string().nullable().describe("Clé i18n d'un message SYSTEM / MEETUP — le client affiche sa propre copie"),
    systemData: z.record(z.string(), z.unknown()).nullable(),
    flaggedContact: z.boolean().describe("D61 5A — coordonnées détectées : averti, jamais bloqué"),
    createdAt: z.string().datetime(),
  })
  .meta({ id: "Message" });
export type Message = z.infer<typeof MessageSchema>;

export const MeetupSchema = z
  .object({
    id: ObjectIdSchema,
    kind: MeetupKindSchema,
    status: MeetupStatusSchema,
    proposedByRole: z.enum(["SHIPPER", "CARRIER"]),
    placeLabel: z.string(),
    placeDetails: z.string().nullable(),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    acceptedAt: z.string().datetime().nullable(),
    cancelledAt: z.string().datetime().nullable(),
    createdAt: z.string().datetime(),
  })
  .meta({ id: "Meetup" });
export type Meetup = z.infer<typeof MeetupSchema>;

export const ConversationAccessSchema = z
  .object({
    canRead: z.boolean(),
    canWrite: z.boolean(),
    reason: z.string().nullable().describe("Pourquoi l'écriture est fermée (clé stable, traduite par le client)"),
    writeClosesAt: z.string().datetime().nullable(),
  })
  .meta({ id: "ConversationAccess" });
export type ConversationAccess = z.infer<typeof ConversationAccessSchema>;

export const ConversationSummarySchema = z
  .object({
    /**
     * D124 — NULLABLE. Un fil EXISTE dès que le deal atteint l'un des six
     * statuts de `CONVERSATION_OPEN_STATUSES` ; sa ligne en base, elle, n'est
     * écrite qu'à la première ouverture. La liste ne matérialise rien (une
     * lecture n'écrit pas, D83) : un fil jamais ouvert se présente donc sans
     * identifiant, et les clients l'ouvrent par `bookingId`.
     */
    id: ObjectIdSchema.nullable().describe("null tant que le fil n'a jamais été ouvert — ouvrir par bookingId"),
    bookingId: ObjectIdSchema,
    role: z.enum(["SHIPPER", "CARRIER"]).describe("Le rôle de CELUI qui lit"),
    counterpart: z.object({ id: ObjectIdSchema, firstName: z.string(), avatarUrl: z.string().nullable() }),
    corridor: z.object({ originCity: z.string(), destinationCity: z.string(), departureAt: z.string().datetime().nullable() }),
    bookingStatus: z.string(),
    lastMessage: z.object({ body: z.string(), authorRole: MessageAuthorRoleSchema, createdAt: z.string().datetime() }).nullable(),
    unreadCount: z.number().int(),
    /**
     * D181 — LES ACCUSÉS, VUS PAR CELUI QUI ÉCRIT. `unreadCount` dit ce que
     * MOI je n'ai pas lu ; ces deux marqueurs disent jusqu'où L'AUTRE a reçu
     * et lu. La donnée était en base depuis F-PR1 (`shipperLastReadAt` /
     * `carrierLastReadAt`) et n'était pas dans le contrat : *un fait qu'on ne
     * projette pas n'existe pas pour le client.*
     *
     * L'état d'un message s'en DÉDUIT (`@packages/accuses-de-lecture/etats`) :
     * aucun accusé ne voyage par message, ni n'est stocké par message.
     *
     * `null` dans trois cas qui ne se distinguent pas, et n'ont pas à l'être :
     * l'autre n'a rien reçu, il n'a rien lu, ou **le fil est en lecture seule**
     * (deal terminé — un accusé coordonne une remise, il ne trace pas une
     * présence). La précision est pleine : la tronquer à la minute créerait une
     * fenêtre de faux « Lu », et l'affichage, lui, est déjà en `hh:mm`.
     */
    counterpartLastDeliveredAt: z.string().datetime().nullable().describe("Jusqu'où la contrepartie a REÇU — null si rien, ou si le fil est en lecture seule"),
    counterpartLastReadAt: z.string().datetime().nullable().describe("Jusqu'où la contrepartie a LU — null si rien, ou si le fil est en lecture seule"),
    nextMeetup: MeetupSchema.nullable(),
    access: ConversationAccessSchema,
  })
  .meta({ id: "ConversationSummary" });
export type ConversationSummary = z.infer<typeof ConversationSummarySchema>;

export const ConversationListResponseSchema = z
  .object({ items: z.array(ConversationSummarySchema), totalUnread: z.number().int() })
  .meta({ id: "ConversationListResponse" });
export type ConversationListResponse = z.infer<typeof ConversationListResponseSchema>;

export const ConversationThreadResponseSchema = z
  .object({
    conversation: ConversationSummarySchema,
    messages: z.array(MessageSchema).describe("Du plus ancien au plus récent"),
    meetups: z.array(MeetupSchema),
    nextCursor: ObjectIdSchema.nullable().describe("Messages plus ANCIENS à charger"),
    phone: z.object({ revealed: z.boolean(), phoneE164: z.string().nullable(), opensAt: z.string().datetime().nullable() }).describe("D61 4A — révélé au plus tôt 2 h avant le rendez-vous"),
  })
  .meta({ id: "ConversationThreadResponse" });
export type ConversationThreadResponse = z.infer<typeof ConversationThreadResponseSchema>;

export const PostMessageRequestSchema = z
  .object({
    body: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH),
    photoUrls: z.array(z.string().url()).max(MESSAGE_MAX_PHOTOS).optional(),
  })
  .meta({ id: "PostMessageRequest" });
export type PostMessageRequest = z.infer<typeof PostMessageRequestSchema>;

/**
 * D181 — UN LOT D'ACCUSÉS, ET NON UNE ÉCRITURE PAR CONVERSATION.
 *
 * **Pourquoi un `POST` et pas le `GET` de la liste**, qui saurait déjà qui lit
 * et ne coûterait aucun appel : *une fonction qui répond à une question n'écrit
 * jamais* (CQS, D83 — payé par un « Cannot update a component while rendering a
 * different component »).
 *
 * **Pourquoi un LOT.** Le client sonde la liste toutes les 20 s ; un appel par
 * conversation ferait N appels là où le membre a fait un geste. Le lot ne part
 * que si l'ensemble a bougé.
 *
 * **Et pourquoi il n'a aucune clé d'idempotence** : le marqueur est l'instant du
 * DERNIER et l'écriture n'AVANCE que (A195). Un lot rejoué — reprise de réseau,
 * double envoi, file hors-ligne vidée deux fois — est un **no-op par
 * construction**. C'est ce que des accusés par message auraient fait payer en
 * clé, en table et en purge.
 *
 * Les deux listes sont indépendantes : « reçu » n'implique pas « lu », et
 * l'ordre d'arrivée des deux lots n'a pas à être garanti (le classement des
 * états met `lu` devant `distribue` pour cette raison).
 */
export const RECEIPTS_MAX_CONVERSATIONS = 100;
export const SubmitReceiptsRequestSchema = z
  .object({
    delivered: z.array(ObjectIdSchema).max(RECEIPTS_MAX_CONVERSATIONS).optional().describe("Fils dont les messages sont parvenus à cet appareil"),
    read: z.array(ObjectIdSchema).max(RECEIPTS_MAX_CONVERSATIONS).optional().describe("Fils réellement affichés, application au premier plan"),
  })
  .meta({ id: "SubmitReceiptsRequest", description: "D181 — un lot d'accusés ; rejouable sans effet, l'écriture n'avance que" });
export type SubmitReceiptsRequest = z.infer<typeof SubmitReceiptsRequestSchema>;

/**
 * L'instant RETENU par le serveur, et les fils qu'il a refusés.
 *
 * `ignored` n'est pas une erreur : un fil auquel le membre n'appartient pas, ou
 * qui n'existe pas, est **écarté en silence** plutôt que de faire échouer le
 * lot — *un accusé perdu est un détail, un lot perdu est une interface qui
 * ment.* Il est rendu pour qu'un client puisse cesser de le redemander.
 */
export const SubmitReceiptsResponseSchema = z
  .object({
    at: z.string().datetime().describe("L'instant du SERVEUR écrit dans les marqueurs — jamais celui du client"),
    delivered: z.number().int().describe("Marqueurs de remise effectivement avancés"),
    read: z.number().int().describe("Marqueurs de lecture effectivement avancés"),
    ignored: z.array(ObjectIdSchema).describe("Fils écartés (inconnus, ou dont le membre n'est pas participant)"),
  })
  .meta({ id: "SubmitReceiptsResponse" });
export type SubmitReceiptsResponse = z.infer<typeof SubmitReceiptsResponseSchema>;

export const ProposeMeetupRequestSchema = z
  .object({
    kind: MeetupKindSchema,
    placeLabel: z.string().trim().min(3).max(160),
    placeDetails: z.string().trim().max(500).optional(),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
  })
  .meta({ id: "ProposeMeetupRequest", description: "Proposition de rendez-vous ; une contre-proposition remplace la précédente" });
export type ProposeMeetupRequest = z.infer<typeof ProposeMeetupRequestSchema>;

export const QuickReplySchema = z
  .object({ key: z.string(), kind: MeetupKindSchema.nullable(), text: z.string() })
  .meta({ id: "QuickReply", description: "D61 2A — réponses rapides traduites, servies dans la langue du lecteur" });
export type QuickReply = z.infer<typeof QuickReplySchema>;
export const QuickRepliesResponseSchema = z.object({ items: z.array(QuickReplySchema) }).meta({ id: "QuickRepliesResponse" });
export type QuickRepliesResponse = z.infer<typeof QuickRepliesResponseSchema>;

export const RevealPhoneResponseSchema = z
  .object({ phoneE164: z.string().nullable(), firstName: z.string(), revealedAt: z.string().datetime() })
  .meta({ id: "RevealPhoneResponse" });
export type RevealPhoneResponse = z.infer<typeof RevealPhoneResponseSchema>;

/* ── F-PR3 (D61 6A / 7A) — signalement d'un message, lecture admin, relance ── */

export const MESSAGE_REPORT_REASONS = ["OFF_PLATFORM", "SCAM", "HARASSMENT", "OTHER"] as const;
export const MessageReportReasonSchema = z.enum(MESSAGE_REPORT_REASONS).meta({ id: "MessageReportReason" });
export type MessageReportReason = z.infer<typeof MessageReportReasonSchema>;

export const ReportMessageRequestSchema = z
  .object({
    reason: MessageReportReasonSchema,
    details: z.string().trim().max(500).optional(),
  })
  .meta({ id: "ReportMessageRequest" });
export type ReportMessageRequest = z.infer<typeof ReportMessageRequestSchema>;

export const ReportMessageResponseSchema = z
  .object({ reportId: ObjectIdSchema, createdAt: z.string().datetime() })
  .meta({ id: "ReportMessageResponse" });
export type ReportMessageResponse = z.infer<typeof ReportMessageResponseSchema>;

/** Relance email des messages non lus : 15 min sans lecture, au plus une relance par heure et par conversation. */
export const UNREAD_REMINDER_DELAY_MINUTES = 15;
export const UNREAD_REMINDER_MIN_INTERVAL_MINUTES = 60;
/** Conservation d'une conversation après la fin du deal (D61 8A). */
export const CONVERSATION_RETENTION_DAYS = 365;

export const MessageReportStatusSchema = z.enum(["OPEN", "REVIEWED", "DISMISSED"]).meta({ id: "MessageReportStatus" });
export type MessageReportStatus = z.infer<typeof MessageReportStatusSchema>;

/** Vue admin d'un message : identité des auteurs (prénom + rôle), signalements rattachés. Jamais le code, jamais les numéros. */
export const AdminMessageSchema = MessageSchema.extend({
  reports: z.array(
    z.object({
      id: ObjectIdSchema,
      reason: MessageReportReasonSchema,
      details: z.string().nullable(),
      status: MessageReportStatusSchema,
      reporterRole: z.enum(["SHIPPER", "CARRIER"]),
      createdAt: z.string().datetime(),
    })
  ),
}).meta({ id: "AdminMessage" });
export type AdminMessage = z.infer<typeof AdminMessageSchema>;

export const AdminConversationResponseSchema = z
  .object({
    conversationId: ObjectIdSchema,
    bookingId: ObjectIdSchema,
    bookingStatus: z.string(),
    mediationFile: z.boolean().describe("Recette § 5.18 — le deal a un dossier de médiation (litige ouvert, ou retenue arbitrée) : le lien « Dossier de médiation » ne mène jamais à « jamais passé en médiation »"),
    corridor: z.object({ originCity: z.string(), destinationCity: z.string(), departureAt: z.string().datetime().nullable() }),
    shipper: z.object({ id: ObjectIdSchema, firstName: z.string(), lastName: z.string() }),
    carrier: z.object({ id: ObjectIdSchema, firstName: z.string(), lastName: z.string() }),
    messages: z.array(AdminMessageSchema).describe("Du plus ancien au plus récent, sans pagination : un dossier se lit en entier"),
    meetups: z.array(MeetupSchema),
    phoneReveals: z.array(z.object({ revealedToRole: z.enum(["SHIPPER", "CARRIER"]), revealedAt: z.string().datetime() })).describe("Qui a vu le numéro de qui, quand — jamais le numéro"),
    lastMessageAt: z.string().datetime().nullable(),
  })
  .meta({ id: "AdminConversationResponse" });
export type AdminConversationResponse = z.infer<typeof AdminConversationResponseSchema>;

export const AdminMessageReportItemSchema = z
  .object({
    id: ObjectIdSchema,
    status: MessageReportStatusSchema,
    reason: MessageReportReasonSchema,
    details: z.string().nullable(),
    createdAt: z.string().datetime(),
    // `role` est nul quand le fil a disparu : sans conversation, on ne PEUT pas dire si le
    // signalant était l'Expéditeur ou le Voyageur — et inventer un rôle serait pire que se taire.
    reporter: z.object({ id: ObjectIdSchema, firstName: z.string(), role: z.enum(["SHIPPER", "CARRIER"]).nullable() }),
    // ANO-CRON-09 (recette crons 09/09/2026) — le message visé peut avoir été PURGÉ par la
    // conservation. Le dossier de modération, lui, survit : il doit rester VISIBLE et
    // traitable, sinon un signalement ouvert disparaît de la file pour toujours. Tout ce qui
    // vient du message ou de son fil devient donc nullable, et `purged` le dit franchement.
    purged: z.boolean().describe("Le message visé a été purgé : le dossier reste, son contenu a disparu"),
    author: z.object({ id: ObjectIdSchema.nullable(), firstName: z.string(), role: z.enum(["SHIPPER", "CARRIER", "SYSTEM"]) }).nullable(),
    message: z.object({ id: ObjectIdSchema, body: z.string().nullable(), createdAt: z.string().datetime().nullable() }),
    conversationId: ObjectIdSchema.nullable(),
    bookingId: ObjectIdSchema.nullable(),
    corridor: z.object({ originCity: z.string(), destinationCity: z.string() }).nullable(),
    /** Décision du 15/09 — qui a décidé, quand, la note (ligne de journal MESSAGE_REPORT_REVIEWED) ; null si ouvert. */
    decision: ReportDecisionSchema.nullable(),
  })
  .meta({ id: "AdminMessageReportItem" });
export type AdminMessageReportItem = z.infer<typeof AdminMessageReportItemSchema>;

export const AdminMessageReportsQuerySchema = z
  .object({ status: MessageReportStatusSchema.default("OPEN") })
  .meta({ id: "AdminMessageReportsQuery" });

export const AdminMessageReportsResponseSchema = z
  .object({ items: z.array(AdminMessageReportItemSchema), total: z.number().int() })
  .meta({ id: "AdminMessageReportsResponse" });
export type AdminMessageReportsResponse = z.infer<typeof AdminMessageReportsResponseSchema>;

export const ReviewMessageReportRequestSchema = z
  .object({ decision: z.enum(["REVIEWED", "DISMISSED"]), note: z.string().trim().max(500).optional() })
  .meta({ id: "ReviewMessageReportRequest" });
export type ReviewMessageReportRequest = z.infer<typeof ReviewMessageReportRequestSchema>;
