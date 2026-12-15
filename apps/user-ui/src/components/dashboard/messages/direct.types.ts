/**
 * direct.types.ts — miroir du contrat du fil DIRECT (R56.3, D338)
 * ===============================================================
 * Le serveur est la seule source de vérité : ces types recopient
 * `@packages/api-contracts` (`messaging/direct-thread.schema`) sans rien
 * recalculer.
 *
 * ── CE QU'ILS NE PORTENT PAS, ET C'EST TOUT D338 1A ─────────────────────────
 * Ni rendez-vous, ni `phone`, ni `access`, ni rôle (`SHIPPER` / `CARRIER`) : ce
 * sont des faits du DEAL. *Servir des champs toujours nuls « pour l'uniformité »
 * apprendrait au client à les ignorer*, et ferait du fil de deal le gabarit du
 * fil direct — l'inverse de la décision.
 */

export type DirectMessage = {
  id: string;
  authorId: string;
  body: string;
  /** Coordonnées détectées : averti, jamais bloqué (D61 5A, réemployé). */
  flaggedContact: boolean;
  createdAt: string;
};

export type DirectThreadSummary = {
  /**
   * ⚠️ **NON nullable, à la différence de `ConversationSummary.id`** (D124) : un
   * fil direct n'existe que s'il a été ouvert, donc sa ligne existe toujours.
   * *Là où une conversation est impliquée par un deal, un fil direct est un acte.*
   */
  id: string;
  counterpart: { id: string; firstName: string; avatarUrl: string | null };
  lastMessage: { body: string; authorId: string; createdAt: string } | null;
  unreadCount: number;
  /** Jusqu'où l'AUTRE a lu — `null` tant qu'il n'a rien lu. */
  counterpartLastReadAt: string | null;
  /** Le blocage vaut pour la SUITE (BLO-01) : le fil reste LISIBLE, l'écriture est refusée. */
  canWrite: boolean;
  createdAt: string;
};

export type DirectThreadList = { items: DirectThreadSummary[]; totalUnread: number };

export type DirectThreadResponse = {
  thread: DirectThreadSummary;
  /** Du plus ancien au plus récent. */
  messages: DirectMessage[];
  /** Messages plus ANCIENS à charger. */
  nextCursor: string | null;
};
