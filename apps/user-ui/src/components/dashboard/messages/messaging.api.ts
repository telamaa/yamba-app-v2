/**
 * messaging.api.ts — couche API du chat (chantier F, D61)
 * ========================================================
 * Backend : message-service (port 6005) via le gateway, sous /messages/*.
 * Frontière stable (D61) : le jour où ce service change de forme, ces chemins ne bougent pas.
 */
import apiClient from "@/lib/api-client";
import {
  filAvecNomMisEnForme,
  listeAvecNomsMisEnForme,
  nomRevele,
} from "@/lib/noms-de-la-messagerie";
import type { ChatMessage, ConversationList, ConversationThread, Meetup, QuickReply } from "./messaging.types";

/**
 * **D176 — LE NOM DE L'INTERLOCUTEUR EST MIS EN FORME ICI, à l'entrée.**
 * Quatre composants le lisaient sans intermédiaire, et la règle de D172 vivait à
 * l'ÉCRITURE : les comptes créés avant restaient « enrique » à l'écran jusqu'à
 * ce que quelqu'un pense à lancer la migration de rattrapage.
 *
 * *On met en forme là où la donnée ENTRE, pas là où elle sort* — corriger
 * composant par composant est le raisonnement que D172 a refusé en comptant 487
 * sites de lecture. Le téléphone fait la même chose au même endroit (`fil.ts`).
 */
function filDeLApi(fil: ConversationThread): ConversationThread {
  return { ...fil, conversation: filAvecNomMisEnForme(fil.conversation) };
}

export async function getConversations(): Promise<ConversationList> {
  const res = await apiClient.get<ConversationList>("/messages/conversations", { requireAuth: true });
  return { ...res.data, items: listeAvecNomsMisEnForme(res.data.items) };
}

export async function getThread(conversationId: string, cursor?: string): Promise<ConversationThread> {
  const res = await apiClient.get<ConversationThread>(`/messages/conversations/${conversationId}`, {
    requireAuth: true,
    params: cursor ? { cursor } : undefined,
  });
  return filDeLApi(res.data);
}

/** Ouvre (ou crée) le fil d'un deal : utilisé par les boutons « Message » des écrans de deal. */
export async function getThreadByDeal(bookingId: string): Promise<ConversationThread> {
  const res = await apiClient.get<ConversationThread>(`/messages/conversations/by-deal/${bookingId}`, { requireAuth: true });
  return filDeLApi(res.data);
}

export async function postMessage(conversationId: string, body: string, photoUrls?: string[]): Promise<ChatMessage> {
  const res = await apiClient.post<ChatMessage>(`/messages/conversations/${conversationId}/messages`, { body, ...(photoUrls?.length ? { photoUrls } : {}) }, { requireAuth: true });
  return res.data;
}

/**
 * D189 — UN LOT D'ACCUSÉS. Le serveur n'AVANCE que les marqueurs (A195), donc
 * rejouer un lot est sans effet : aucune clé d'idempotence, aucune purge.
 */
export async function submitReceipts(lot: {
  delivered?: string[];
  read?: string[];
}): Promise<void> {
  await apiClient.post("/messages/conversations/receipts", lot);
}

export async function markConversationRead(conversationId: string): Promise<void> {
  await apiClient.post(`/messages/conversations/${conversationId}/read`, {}, { requireAuth: true });
}

export type ProposeMeetupInput = { kind: "PICKUP" | "DELIVERY"; placeLabel: string; placeDetails?: string; startAt: string; endAt: string };

export async function proposeMeetup(conversationId: string, input: ProposeMeetupInput): Promise<Meetup> {
  const res = await apiClient.post<Meetup>(`/messages/conversations/${conversationId}/meetups`, input, { requireAuth: true });
  return res.data;
}

export async function acceptMeetup(conversationId: string, meetupId: string): Promise<Meetup> {
  const res = await apiClient.post<Meetup>(`/messages/conversations/${conversationId}/meetups/${meetupId}/accept`, {}, { requireAuth: true });
  return res.data;
}

export async function revealPhone(conversationId: string): Promise<{ phoneE164: string | null; firstName: string; revealedAt: string }> {
  const res = await apiClient.post<{ phoneE164: string | null; firstName: string; revealedAt: string }>(`/messages/conversations/${conversationId}/phone`, {}, { requireAuth: true });
  // Le nom servi avec le numéro a sa propre forme (un `firstName` à plat) : il
  // passe donc par sa propre fonction, qui ne devine pas.
  return nomRevele(res.data);
}

export type ReportMessageInput = { reason: "OFF_PLATFORM" | "SCAM" | "HARASSMENT" | "OTHER"; details?: string };

/** F-PR3 (D61 7A) — signaler un message de l'autre partie. 409 si déjà signalé. */
export async function reportMessage(conversationId: string, messageId: string, input: ReportMessageInput): Promise<{ reportId: string; createdAt: string }> {
  const res = await apiClient.post<{ reportId: string; createdAt: string }>(`/messages/conversations/${conversationId}/messages/${messageId}/report`, input, { requireAuth: true });
  return res.data;
}

export async function getQuickReplies(): Promise<QuickReply[]> {
  const res = await apiClient.get<{ items: QuickReply[] }>("/messages/quick-replies", { requireAuth: true });
  return res.data.items;
}
