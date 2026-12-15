/**
 * direct.api.ts — couche API du fil DIRECT (R56.3, D338)
 * ======================================================
 * Backend : message-service (port 6005) via le gateway, sous `/messages/direct/*`.
 *
 * **Un fichier à part de `messaging.api.ts`, et c'est la décision elle-même.**
 * D338 tranche qu'un fil direct n'est pas une `Conversation` sans deal mais un
 * AUTRE objet : mélanger les deux couches ici inviterait à leur prêter les mêmes
 * gestes — or il n'y a dans un fil direct ni rendez-vous, ni révélation de
 * numéro, ni signalement de message, ni lot d'accusés.
 *
 * Le nom de l'interlocuteur est mis en forme **à l'entrée**, comme pour le fil de
 * deal : *on met en forme là où la donnée ENTRE, pas là où elle sort* (D176).
 */
import apiClient from "@/lib/api-client";
import { filAvecNomMisEnForme, listeAvecNomsMisEnForme } from "@/lib/noms-de-la-messagerie";
import type { DirectMessage, DirectThreadList, DirectThreadResponse } from "./direct.types";

function filDeLApi(fil: DirectThreadResponse): DirectThreadResponse {
  return { ...fil, thread: filAvecNomMisEnForme(fil.thread) };
}

export async function getDirectThreads(): Promise<DirectThreadList> {
  const res = await apiClient.get<DirectThreadList>("/messages/direct", { requireAuth: true });
  return { ...res.data, items: listeAvecNomsMisEnForme(res.data.items) };
}

/**
 * Ouvrir — **ou retrouver** — le fil avec un membre.
 *
 * ⚠️ **C'est un `POST`, et il est IDEMPOTENT.** Le serveur trie la paire avant
 * d'écrire sous un index unique : un second appel rend le même fil, et deux
 * appels simultanés aussi (la collision se relit, A195). L'appelant n'a donc
 * jamais à se demander si le fil existe — *une question à laquelle le serveur
 * répond mieux que nous ne doit pas être posée deux fois.*
 */
export async function openDirectThread(memberId: string): Promise<DirectThreadResponse> {
  const res = await apiClient.post<DirectThreadResponse>("/messages/direct", { memberId }, { requireAuth: true });
  return filDeLApi(res.data);
}

export async function getDirectThread(threadId: string, cursor?: string): Promise<DirectThreadResponse> {
  const res = await apiClient.get<DirectThreadResponse>(`/messages/direct/${threadId}`, {
    requireAuth: true,
    params: cursor ? { cursor } : undefined,
  });
  return filDeLApi(res.data);
}

export async function postDirectMessage(threadId: string, body: string): Promise<DirectMessage> {
  const res = await apiClient.post<DirectMessage>(`/messages/direct/${threadId}/messages`, { body }, { requireAuth: true });
  return res.data;
}

export async function markDirectThreadRead(threadId: string): Promise<void> {
  await apiClient.post(`/messages/direct/${threadId}/read`, {}, { requireAuth: true });
}
