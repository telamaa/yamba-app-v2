import { z } from "zod";
// Import à effet de bord : enregistre tous les schémas .meta({ id }) dans z.globalRegistry.
import "@packages/api-contracts";

/**
 * build-openapi.ts — document OAS 3.1 du message-service (chantier F, D61)
 * ========================================================================
 * Même pattern que les autres services : registre commun, chemins écrits à la main,
 * sémantique d'erreurs documentée au réel (403 quand l'appelant n'est pas partie au deal,
 * jamais un 404 : le deal existe).
 */
const ref = (id: string) => ({ $ref: `#/components/schemas/${id}` });
const jsonResponse = (schemaId: string, description: string) => ({
  description,
  content: { "application/json": { schema: ref(schemaId) } },
});
const jsonBody = (schemaId: string) => ({ required: true, content: { "application/json": { schema: ref(schemaId) } } });

const authSecurity = [{ cookieAuth: [] }, { bearerAuth: [] }];
const response400 = jsonResponse("ErrorResponse", "Invalid request: empty message, bad slot, delivery code in the body (ValidationError)");
const response401 = jsonResponse("UnauthorizedResponse", "Missing or invalid token (isAuthenticated middleware)");
const response403 = jsonResponse("ErrorResponse", "Authenticated but not a party to this deal, or the deal has no conversation yet (ForbiddenError)");
const response404 = jsonResponse("ErrorResponse", "Conversation, deal or meeting not found (NotFoundError)");
const response500 = jsonResponse("UnhandledError", "Unhandled server error");

const conversationIdParam = { name: "id", in: "path", required: true, schema: ref("ObjectId"), description: "Conversation id" };
// D338 — un paramètre à part, parce que ce n'est pas la même ressource : un fil
// direct n'est pas une conversation de deal, et son identifiant ne s'y substitue pas.
const directThreadIdParam = { name: "id", in: "path", required: true, schema: ref("ObjectId"), description: "Direct thread id" };

export function buildOpenApiDocument() {
  const { schemas } = z.toJSONSchema(z.globalRegistry, {
    uri: (id) => `#/components/schemas/${id}`,
    target: "draft-2020-12",
  });
  const components: Record<string, unknown> = {};
  for (const [id, schema] of Object.entries(schemas)) {
    const { $id, $schema, ...rest } = schema as Record<string, unknown>;
    components[id] = rest;
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "Yamba Message Service API",
      version: "1.0.0",
      description:
        "Coordination between shipper and carrier (chantier F, D61). One conversation per deal, opened at acceptance. " +
        "The MEETING is an object (proposed / accepted), not a thread of messages; the thread carries the rest. " +
        "The delivery code never travels (D43): a message containing it is refused. Contact details are detected and flagged, never blocked. " +
        "The counterpart's phone number opens at most 2 hours before the pickup meeting, and every reveal is recorded.",
    },
    servers: [
      { url: "http://localhost:8080/api", description: "API Gateway (dev)" },
      { url: "http://localhost:6005", description: "message-service direct (debug)" },
    ],
    tags: [
      { name: "messages", description: "Conversation, meetings and phone reveal (auth required, parties only)" },
      { name: "direct", description: "D338 — direct thread between two members, WITHOUT a deal. No meeting, no delivery code, no phone reveal: those are facts of the deal." },
      { name: "admin", description: "ADMIN session only (F-PR3, D61 7A): read a thread from a file (journaled), review reported messages" },
    ],
    paths: {
      "/messages/conversations": {
        get: {
          tags: ["messages"],
          summary: "My conversations, most active first",
          description: "Unread count per conversation, next meeting (accepted one first, otherwise the latest proposal) and write access.",
          operationId: "listConversations",
          security: authSecurity,
          responses: { "200": jsonResponse("ConversationListResponse", "Conversations"), "401": response401, "500": response500 },
        },
      },
      "/messages/conversations/by-deal/{bookingId}": {
        get: {
          tags: ["messages"],
          summary: "The thread of a deal, created on first access (D61 2A)",
          description: "The conversation exists from ACCEPTED onwards. Before that: 403 — the request already carries a message.",
          operationId: "getConversationByDeal",
          security: authSecurity,
          parameters: [{ name: "bookingId", in: "path", required: true, schema: ref("ObjectId") }],
          responses: { "200": jsonResponse("ConversationThreadResponse", "Thread"), "401": response401, "403": response403, "404": response404, "500": response500 },
        },
      },
      "/messages/conversations/{id}": {
        get: {
          tags: ["messages"],
          summary: "The thread, oldest to newest, paginated backwards",
          description: "`cursor` loads OLDER messages. Includes meetings and the phone state (revealed, opensAt).",
          operationId: "getConversationThread",
          security: authSecurity,
          parameters: [conversationIdParam, { name: "cursor", in: "query", required: false, schema: ref("ObjectId"), description: "Oldest message already loaded" }],
          responses: { "200": jsonResponse("ConversationThreadResponse", "Thread"), "401": response401, "403": response403, "404": response404, "500": response500 },
        },
      },
      "/messages/conversations/{id}/messages": {
        post: {
          tags: ["messages"],
          summary: "Post a message (D61 3A / 4A / 5A)",
          description:
            "Text up to 2000 chars plus up to 5 photos. REFUSED (400 DELIVERY_CODE_IN_MESSAGE) when a six-digit group matches the deal's delivery code hash (D43). " +
            "Contact details (email, phone) are detected and flagged on the message, never blocked. Read-only while a dispute is open and 14 days after the deal ends. " +
            "One transaction: message + conversation timestamp + outbox event (D2).",
          operationId: "postMessage",
          security: authSecurity,
          parameters: [conversationIdParam],
          requestBody: jsonBody("PostMessageRequest"),
          responses: { "201": jsonResponse("Message", "Posted"), "400": response400, "401": response401, "403": response403, "404": response404, "500": response500 },
        },
      },
      "/messages/conversations/{id}/read": {
        post: {
          tags: ["messages"],
          summary: "Mark the thread as read",
          operationId: "markConversationRead",
          security: authSecurity,
          parameters: [conversationIdParam],
          responses: { "200": { description: "Read", content: { "application/json": { schema: { type: "object", properties: { readAt: { type: "string", format: "date-time" } }, required: ["readAt"] } } } }, "401": response401, "403": response403, "404": response404, "500": response500 },
        },
      },
      "/messages/conversations/receipts": {
        post: {
          tags: ["messages"],
          summary: "Submit a batch of delivery / read receipts",
          description:
            "D181 — one marker per participant per conversation, never a receipt per message. " +
            "Writes only move FORWARD (A195), so replaying a batch is a no-op by construction: no idempotency key, no receipt table, no purge. " +
            "The timestamp written is the SERVER's, never the client's. " +
            "Conversations the caller is not a party to are silently ignored (returned in `ignored`), because losing one receipt is a detail while failing the whole batch is an interface that lies.",
          operationId: "submitConversationReceipts",
          security: authSecurity,
          requestBody: jsonBody("SubmitReceiptsRequest"),
          responses: { "200": jsonResponse("SubmitReceiptsResponse", "Receipts recorded"), "400": response400, "401": response401, "500": response500 },
        },
      },
      "/messages/conversations/{id}/meetups": {
        post: {
          tags: ["messages"],
          summary: "Propose a meeting (D61 1A) — the meeting is an object, not a conversation",
          description: "Place and slot: at least 30 minutes ahead, at most 90 days, window up to 12 hours. A new proposal of the same kind replaces the open one (counter-proposal).",
          operationId: "proposeMeetup",
          security: authSecurity,
          parameters: [conversationIdParam],
          requestBody: jsonBody("ProposeMeetupRequest"),
          responses: { "201": jsonResponse("Meetup", "Proposed"), "400": response400, "401": response401, "403": response403, "404": response404, "500": response500 },
        },
      },
      "/messages/conversations/{id}/meetups/{meetupId}/accept": {
        post: {
          tags: ["messages"],
          summary: "Accept a meeting — the other party only",
          description: "Optimistic guard on PROPOSED: a concurrent change answers 400 rather than overwriting.",
          operationId: "acceptMeetup",
          security: authSecurity,
          parameters: [conversationIdParam, { name: "meetupId", in: "path", required: true, schema: ref("ObjectId") }],
          responses: { "200": jsonResponse("Meetup", "Accepted"), "400": response400, "401": response401, "403": response403, "404": response404, "500": response500 },
        },
      },
      "/messages/conversations/{id}/phone": {
        post: {
          tags: ["messages"],
          summary: "Reveal the counterpart's phone number (D61 4A)",
          description:
            "Opens at most 2 hours before the accepted PICKUP meeting, otherwise before the trip departure. Recorded once per reader (PhoneReveal) and written in the thread as a system message. " +
            "Rather than letting both parties trade numbers in the thread, the platform opens it late and keeps the trace.",
          operationId: "revealCounterpartPhone",
          security: authSecurity,
          parameters: [conversationIdParam],
          responses: { "200": jsonResponse("RevealPhoneResponse", "Revealed"), "400": response400, "401": response401, "403": response403, "404": response404, "500": response500 },
        },
      },
      "/messages/conversations/{id}/messages/{messageId}/report": {
        post: {
          tags: ["messages"],
          summary: "Report a message from the counterpart (F-PR3, D61 7A)",
          description:
            "Only a TEXT message written by the OTHER party can be reported, once per reporter. A moderation record, not a thread transition: " +
            "no outbox event; support sees it in its queue and on the admin home. 409 when already reported by this user.",
          operationId: "reportMessage",
          security: authSecurity,
          parameters: [conversationIdParam, { name: "messageId", in: "path", required: true, schema: ref("ObjectId") }],
          requestBody: jsonBody("ReportMessageRequest"),
          responses: { "201": jsonResponse("ReportMessageResponse", "Report recorded"), "400": response400, "401": response401, "403": response403, "404": response404, "409": jsonResponse("ErrorResponse", "Already reported by this user (ConflictError)"), "500": response500 },
        },
      },
      "/messages/direct": {
        get: {
          tags: ["direct"],
          summary: "My direct threads, most active first (D338)",
          description: "Unread count per thread, and whether writing is still open (a block keeps the thread readable and closes writing — BLO-01).",
          operationId: "listDirectThreads",
          security: authSecurity,
          responses: { "200": jsonResponse("DirectThreadListResponse", "Direct threads"), "401": response401, "500": response500 },
        },
        post: {
          tags: ["direct"],
          summary: "Open — or find — the direct thread with a member (D338)",
          description:
            "IDEMPOTENT, and answers 200 rather than 201 on purpose: the caller must not have to distinguish the two cases. " +
            "The pair is SORTED before writing (participantAId < participantBId) under a composite unique index, so there is exactly one thread per pair whatever the order of arrival. " +
            "Three abuse locks (D338 1E): a block refuses in BOTH directions with the same NEUTRAL code (`BLOCKED`, never `YOU_ARE_BLOCKED`); one thread per pair; and a cap of NEW threads over a rolling 24h window (`messaging.directThreadsPerDay`, platform setting). " +
            "Finding an existing thread never consumes the cap — a cap on opening that closes open threads would be a cap on reading.",
          operationId: "openDirectThread",
          security: authSecurity,
          requestBody: jsonBody("OpenDirectThreadRequest"),
          responses: {
            "200": jsonResponse("DirectThreadResponse", "Thread opened or found"),
            "400": jsonResponse("ErrorResponse", "Invalid or missing member id (INVALID_TARGET), or the member is yourself (SELF_TARGET)"),
            "401": response401,
            "403": jsonResponse("ErrorResponse", "BLOCKED (neutral, both directions), DAILY_LIMIT_REACHED, or ACCOUNT_RESTRICTED"),
            "404": jsonResponse("ErrorResponse", "TARGET_NOT_FOUND — the member does not exist, is erased, or is suspended"),
            "500": response500,
          },
        },
      },
      "/messages/direct/{id}": {
        get: {
          tags: ["direct"],
          summary: "The direct thread, oldest to newest, paginated backwards",
          description: "`cursor` loads OLDER messages. 403 NOT_A_PARTY when the caller is not one of the two participants.",
          operationId: "getDirectThread",
          security: authSecurity,
          parameters: [directThreadIdParam, { name: "cursor", in: "query", required: false, schema: ref("ObjectId"), description: "Oldest message already loaded" }],
          responses: { "200": jsonResponse("DirectThreadResponse", "Thread"), "401": response401, "403": jsonResponse("ErrorResponse", "NOT_A_PARTY"), "404": jsonResponse("ErrorResponse", "DIRECT_THREAD_NOT_FOUND"), "500": response500 },
        },
      },
      "/messages/direct/{id}/messages": {
        post: {
          tags: ["direct"],
          summary: "Post a direct message (D338)",
          description:
            "The only conditions are being a participant and not being blocked — there is no write window, no read-only state and no dispute here: those are states of the DEAL. " +
            "Contact details are detected and flagged, never blocked (D61 5A, reused). The delivery-code guard does NOT apply: it compares against the DEAL's hash, and there is no deal. " +
            "One transaction: message + thread timestamp. NO outbox event — see the service header (D339, ACCEPTED 2026-12-16): no relay drains a `direct_thread` aggregate today, and inventing one would decide the stranger-notification that D338 1F leaves open. The derogation is conditional on the in-app unread badge, and ends the day the signal must leave the app.",
          operationId: "postDirectMessage",
          security: authSecurity,
          parameters: [directThreadIdParam],
          requestBody: jsonBody("PostDirectMessageRequest"),
          responses: { "201": jsonResponse("DirectMessage", "Posted"), "400": jsonResponse("ErrorResponse", "EMPTY_BODY or body too long"), "401": response401, "403": jsonResponse("ErrorResponse", "NOT_A_PARTY, BLOCKED or ACCOUNT_RESTRICTED"), "404": jsonResponse("ErrorResponse", "DIRECT_THREAD_NOT_FOUND"), "500": response500 },
        },
      },
      "/messages/direct/{id}/read": {
        post: {
          tags: ["direct"],
          summary: "Mark the direct thread as read",
          description: "One marker per participant, never a receipt per message (D181). The write only moves FORWARD, so replaying is a no-op.",
          operationId: "markDirectThreadRead",
          security: authSecurity,
          parameters: [directThreadIdParam],
          responses: { "200": { description: "Read", content: { "application/json": { schema: { type: "object", properties: { at: { type: "string", format: "date-time" } }, required: ["at"] } } } }, "401": response401, "403": jsonResponse("ErrorResponse", "NOT_A_PARTY"), "404": jsonResponse("ErrorResponse", "DIRECT_THREAD_NOT_FOUND"), "500": response500 },
        },
      },
      "/admin/conversations/by-deal/{bookingId}": {
        get: {
          tags: ["admin"],
          summary: "Read a deal's whole conversation (conversations.read) — journaled CONVERSATION_VIEWED",
          description: "Both parties' names, every message with its reports, meetings and phone-reveal traces (who saw the number, when — never the number). 404 when the deal has no conversation.",
          operationId: "adminGetConversationByDeal",
          security: authSecurity,
          parameters: [{ name: "bookingId", in: "path", required: true, schema: ref("ObjectId") }],
          responses: { "200": jsonResponse("AdminConversationResponse", "Conversation"), "401": response401, "403": jsonResponse("ErrorResponse", "Admin profile without this permission"), "404": response404, "500": response500 },
        },
      },
      "/admin/conversations/reports": {
        get: {
          tags: ["admin"],
          summary: "Reported messages queue (reports.review)",
          operationId: "adminListMessageReports",
          security: authSecurity,
          parameters: [{ name: "status", in: "query", required: false, schema: ref("MessageReportStatus"), description: "OPEN by default" }],
          responses: { "200": jsonResponse("AdminMessageReportsResponse", "Reports"), "401": response401, "403": jsonResponse("ErrorResponse", "Admin profile without this permission"), "500": response500 },
        },
      },
      "/admin/conversations/reports/{id}": {
        patch: {
          tags: ["admin"],
          summary: "Review a reported message (reports.review) — decision + journal in ONE transaction",
          operationId: "adminReviewMessageReport",
          security: authSecurity,
          parameters: [{ name: "id", in: "path", required: true, schema: ref("ObjectId"), description: "Report id" }],
          requestBody: jsonBody("ReviewMessageReportRequest"),
          responses: { "200": { description: "Reviewed", content: { "application/json": { schema: { type: "object", properties: { id: ref("ObjectId"), status: ref("MessageReportStatus") } } } } }, "400": response400, "401": response401, "403": jsonResponse("ErrorResponse", "Admin profile without this permission"), "404": response404, "409": jsonResponse("ErrorResponse", "Already reviewed (ConflictError)"), "500": response500 },
        },
      },
      "/messages/quick-replies": {
        get: {
          tags: ["messages"],
          summary: "Quick replies in the reader's language (D61 2A)",
          description: "Same keys in every locale; the client sends the text as an ordinary message.",
          operationId: "listQuickReplies",
          security: authSecurity,
          responses: { "200": jsonResponse("QuickRepliesResponse", "Quick replies"), "401": response401, "500": response500 },
        },
      },
    },
    components: {
      schemas: components,
      securitySchemes: {
        cookieAuth: { type: "apiKey", in: "cookie", name: "access_token", description: "Access JWT in cookie — takes precedence over bearer" },
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT", description: "Fallback: Authorization: Bearer <access_token>" },
      },
    },
  };
}
