/**
 * fil-direct.api.ts — le fil DIRECT, côté réseau (R56.4, D338).
 * ==============================================================
 * `message-service` (port 6005) derrière le gateway, préfixe `/messages/direct/*`.
 *
 * ── UN FICHIER À PART DE `messages.api.ts`, ET C'EST LA DÉCISION ELLE-MÊME ──
 * D338 tranche qu'un fil direct **n'est pas une `Conversation` sans deal** mais
 * un AUTRE objet. Mélanger les deux couches ici inviterait à leur prêter les
 * mêmes gestes — or il n'y a dans un fil direct ni rendez-vous, ni révélation de
 * numéro, ni signalement de message, ni lot d'accusés de remise. Le site a fait
 * le même découpage (`direct.api.ts`), pour la même raison.
 *
 * ── CE FICHIER NE PROJETTE RIEN ─────────────────────────────────────────────
 * Il rend le corps brut ; c'est `lib/fil-direct.ts` qui le lit. La frontière est
 * celle d'A223 — ce fichier tire `client.ts` → `base-url.ts` → `expo-constants`,
 * que le harnais de fiches (`testEnvironment: node`) ne sait pas charger. *Une
 * règle qu'on veut éprouver sort du réseau.*
 *
 * ── ET ELLES JETTENT, COMME LEURS VOISINES ──────────────────────────────────
 * Les refus de ce service portent un `details.code` destiné au client (A146), et
 * ce sont des RÈGLES, pas des pannes : `BLOCKED` (neutre des deux côtés, SIG-04),
 * `DAILY_LIMIT_REACHED` (le plafond de D338 1E, sur 24 h glissantes),
 * `SELF_TARGET`, `TARGET_NOT_FOUND`. Avaler l'exception transformerait une règle
 * en panne — et `refus-du-fil-direct.ts` existe précisément pour les dire.
 */
import { apiFetch } from '@/lib/api/client';

/** Mes fils directs : `{ items, totalUnread }`. */
export function mesFilsDirects(): Promise<unknown> {
  return apiFetch<unknown>('/messages/direct');
}

/**
 * Ouvrir — **ou retrouver** — le fil avec un membre.
 *
 * ⚠️ **C'est un `POST`, et il est IDEMPOTENT.** Le serveur TRIE la paire avant
 * d'écrire sous un index unique composite : un second appel rend le même fil, et
 * deux appels simultanés aussi (la collision `P2002` se relit, A195). L'appelant
 * n'a donc jamais à se demander si le fil existe — *une question à laquelle le
 * serveur répond mieux que nous ne doit pas être posée deux fois.*
 *
 * C'est aussi **le seul des cinq gestes qui consomme le plafond** : retrouver un
 * fil existant ne compte pas, seule une OUVERTURE compte (mesuré en recette le
 * 15/12, « le fil retrouvé n'ayant rien consommé »).
 */
export function ouvrirLeFilDirect(membreId: string): Promise<unknown> {
  return apiFetch<unknown>('/messages/direct', { method: 'POST', body: { memberId: membreId } });
}

/** Le fil paginé — du plus ancien au plus récent, avec un curseur vers les plus VIEUX. */
export function leFilDirect(filId: string, curseur?: string): Promise<unknown> {
  const suffixe = curseur === undefined ? '' : `?cursor=${encodeURIComponent(curseur)}`;
  return apiFetch<unknown>(`/messages/direct/${filId}${suffixe}`);
}

/** J'écris. Le corps est déjà trimé et borné par `corpsAEnvoyer` (partagé avec le fil de deal). */
export function ecrireDansLeFilDirect(filId: string, corps: { body: string }): Promise<unknown> {
  return apiFetch<unknown>(`/messages/direct/${filId}/messages`, { method: 'POST', body: corps });
}

/**
 * J'ai lu. Le serveur remet le compteur à zéro pour MOI seul.
 *
 * Un échec ici ne se dit pas à l'écran : le pire qu'il puisse arriver est qu'une
 * pastille reste une minute de trop. Interrompre une lecture pour ça serait pire
 * que le défaut — même arbitrage que `marquerLu` pour le fil de deal.
 */
export function marquerLuLeFilDirect(filId: string): Promise<unknown> {
  return apiFetch<unknown>(`/messages/direct/${filId}/read`, { method: 'POST' });
}
