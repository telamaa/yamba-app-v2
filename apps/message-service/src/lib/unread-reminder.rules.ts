/**
 * unread-reminder.rules.ts — quand relancer par email un message non lu (F-PR3, D61 6A)
 * ======================================================================================
 * Règle pure, sans horloge ni base : le service lui donne l'état d'un fil et l'instant, elle
 * répond « relance due ou non » et pourquoi. Trois garde-fous :
 *  - on ne relance que l'AUTRE partie (jamais l'auteur, jamais pour un message système) ;
 *  - 15 minutes sans lecture avant la première relance ;
 *  - au plus UNE relance par heure et par fil, et jamais deux fois pour le même message : une
 *    relance déjà postérieure au dernier message a fait son travail.
 *
 * ── R61.2 — ELLE SERT LES DEUX ESPÈCES DE FIL, ET NE CONNAÎT PLUS LES RÔLES ─
 * Elle comparait `lastMessageAuthorRole` à `recipientRole`, ce qui n'a de sens que pour une
 * `Conversation` — un fil DIRECT a deux personnes et **aucun rôle** (D338). La comparaison est
 * donc sortie chez l'appelant, et la règle reçoit un booléen. *On élargit une règle, on n'en
 * écrit pas une seconde* : deux règles de relance divergeraient à la première correction, et
 * c'est le seul endroit du produit qui décide d'envoyer un e-mail non sollicité.
 */
import { UNREAD_REMINDER_DELAY_MINUTES, UNREAD_REMINDER_MIN_INTERVAL_MINUTES } from "@packages/api-contracts";

export type ReminderRole = "SHIPPER" | "CARRIER";

export type ReminderInput = {
  lastMessageAt: Date | null;
  /**
   * **R61.2 — « le dernier message vient-il de L'AUTRE ? », et plus « quel rôle l'a écrit ».**
   *
   * La règle portait `lastMessageAuthorRole` + `recipientRole` et comparait les deux. C'était
   * juste pour une `Conversation`, qui a **deux côtés nommés** (Expéditeur, Voyageur) — et
   * inapplicable à un **fil direct**, qui a deux PERSONNES et aucun rôle (D338).
   *
   * Plutôt que d'écrire une seconde règle de relance — *le défaut « compte les copies », et la
   * seule chose qui diverge vraiment, c'est une règle en double* —, la comparaison **sort** :
   * chaque appelant répond à la question avec ce qu'il a, et la règle cesse de connaître les
   * rôles.
   *
   * ⚠️ **Le cas `SYSTEM` reste tenu, mais il est tenu par l'APPELANT** : une annonce du système
   * n'est le message de personne, donc `authorRole === contrepartie` rend `false` sans effort.
   * *Une règle déplacée doit être tenue de l'autre côté, et une fiche doit le dire* — celle du
   * service le fait.
   */
  dernierMessageDeLaContrepartie: boolean;
  recipientLastReadAt: Date | null;
  recipientRemindedAt: Date | null;
};

export type ReminderVerdict =
  | { due: true; reason: null }
  | { due: false; reason: "NO_MESSAGE" | "NOT_FROM_COUNTERPART" | "TOO_RECENT" | "ALREADY_READ" | "ALREADY_REMINDED" | "RATE_LIMITED" };

const MIN = 60_000;

export type ReminderParams = { delayMinutes: number; minIntervalMinutes: number };
export const DEFAULT_REMINDER_PARAMS: ReminderParams = { delayMinutes: UNREAD_REMINDER_DELAY_MINUTES, minIntervalMinutes: UNREAD_REMINDER_MIN_INTERVAL_MINUTES };

/** `p` : paramètres `messaging.reminderDelayMinutes` / `reminderMinIntervalMinutes` (D62). */
export function unreadReminderDue(input: ReminderInput, now: Date, p: ReminderParams = DEFAULT_REMINDER_PARAMS): ReminderVerdict {
  if (!input.lastMessageAt) return { due: false, reason: "NO_MESSAGE" };
  if (!input.dernierMessageDeLaContrepartie) return { due: false, reason: "NOT_FROM_COUNTERPART" };
  if (input.lastMessageAt.getTime() > now.getTime() - p.delayMinutes * MIN) return { due: false, reason: "TOO_RECENT" };
  if (input.recipientLastReadAt && input.recipientLastReadAt.getTime() >= input.lastMessageAt.getTime()) return { due: false, reason: "ALREADY_READ" };
  if (input.recipientRemindedAt) {
    if (input.recipientRemindedAt.getTime() >= input.lastMessageAt.getTime()) return { due: false, reason: "ALREADY_REMINDED" };
    if (input.recipientRemindedAt.getTime() > now.getTime() - p.minIntervalMinutes * MIN) return { due: false, reason: "RATE_LIMITED" };
  }
  return { due: true, reason: null };
}
