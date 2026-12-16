/**
 * messaging-emails.ts — emails du chat, par locale (F-PR3, D61 6A / D44)
 * =======================================================================
 * **Deux** lettres, une par espèce de fil, et elles ne citent JAMAIS le message (le fil peut
 * porter des coordonnées signalées, et rien du chat ne doit vivre dans une boîte mail) : elles
 * disent qui a écrit et mènent au fil. Langue = celle du DESTINATAIRE.
 *
 * ── R61.2 — POURQUOI DEUX ET NON UNE ────────────────────────────────────────
 * La première cite un **trajet** et avertit sur le **code de livraison**. Un fil direct n'a ni
 * l'un ni l'autre : la réemployer demanderait d'inventer une chaîne et d'afficher un
 * avertissement sans objet. *Servir des champs toujours vides « pour l'uniformité » apprendrait
 * au lecteur à les ignorer* (D338 1A) — ici, dans une boîte mail, où un avertissement ignoré est
 * un avertissement perdu.
 */
import type { EmailContent } from "@packages/email";
import { DEFAULT_LOCALE, resolveLocale, type SupportedLocale } from "@packages/api-contracts";

export type MessagingEmail = { subject: string; content: EmailContent };
type ReminderParams = { firstName: string; counterpartFirstName: string; route: string; conversationUrl: string };
/**
 * **R61.2 — LA LETTRE DU FIL DIRECT N'A NI TRAJET NI CODE, DONC CE N'EST PAS LA MÊME.**
 *
 * `ReminderParams` porte un `route` — *« à propos de Paris → Brazzaville »*. Un fil direct n'a
 * **aucun trajet** : réemployer la lettre obligerait à inventer une chaîne, ou à la laisser vide
 * dans un objet d'e-mail (*« à propos de  »*). Et sa note de pied, *« le code de livraison se
 * donne en main propre »*, serait **sans objet** : il n'y a pas de deal, donc pas de code — *un
 * avertissement sans objet apprend à ignorer les avertissements* (D338 1A, appliqué à un e-mail).
 */
type DirectReminderParams = { firstName: string; counterpartFirstName: string; threadUrl: string };
export type MessagingEmailDictionary = {
  unreadReminder(p: ReminderParams): MessagingEmail;
  directUnreadReminder(p: DirectReminderParams): MessagingEmail;
};

const fr: MessagingEmailDictionary = {
  unreadReminder: (p) => ({
    subject: `${p.counterpartFirstName} t'a écrit à propos de ${p.route}`,
    content: {
      preheader: "Un message t'attend dans Yamba.",
      title: "Nouveau message",
      greeting: `Bonjour ${p.firstName},`,
      paragraphs: [`${p.counterpartFirstName} t'a envoyé un message à propos du trajet ${p.route}. Pour organiser la remise du colis, réponds directement dans l'application.`],
      cta: { label: "Lire le message", url: p.conversationUrl },
      footnotes: ["Le code de livraison se donne en main propre, jamais par écrit."],
      reason: "Tu reçois cet e-mail parce qu'un message Yamba est resté sans lecture pendant quinze minutes. Au plus un rappel par heure et par conversation.",
    },
  }),
  directUnreadReminder: (p) => ({
    subject: `${p.counterpartFirstName} t'a écrit sur Yamba`,
    content: {
      preheader: "Un message t'attend dans Yamba.",
      title: "Nouveau message",
      greeting: `Bonjour ${p.firstName},`,
      // Ni trajet ni colis : c'est une discussion, et la lettre dit ce qu'elle est.
      paragraphs: [`${p.counterpartFirstName} t'a envoyé un message sur Yamba. Réponds directement dans l'application.`],
      cta: { label: "Lire le message", url: p.threadUrl },
      // Pas de note sur le code de livraison : il n'y a pas de livraison.
      reason: "Tu reçois cet e-mail parce qu'un message Yamba est resté sans lecture pendant quinze minutes. Au plus un rappel par heure et par discussion. Tu peux couper ces rappels dans Réglages.",
    },
  }),
};

const en: MessagingEmailDictionary = {
  unreadReminder: (p) => ({
    subject: `${p.counterpartFirstName} sent you a message about ${p.route}`,
    content: {
      preheader: "A message is waiting for you in Yamba.",
      title: "New message",
      greeting: `Hello ${p.firstName},`,
      paragraphs: [`${p.counterpartFirstName} sent you a message about the ${p.route} trip. To organise the handover, reply directly in the app.`],
      cta: { label: "Read the message", url: p.conversationUrl },
      footnotes: ["The delivery code is given in person, never in writing."],
      reason: "You receive this email because a Yamba message stayed unread for fifteen minutes. At most one reminder per hour and per conversation.",
    },
  }),
  directUnreadReminder: (p) => ({
    subject: `${p.counterpartFirstName} sent you a message on Yamba`,
    content: {
      preheader: "A message is waiting for you in Yamba.",
      title: "New message",
      greeting: `Hello ${p.firstName},`,
      paragraphs: [`${p.counterpartFirstName} sent you a message on Yamba. Reply directly in the app.`],
      cta: { label: "Read the message", url: p.threadUrl },
      reason: "You receive this email because a Yamba message stayed unread for fifteen minutes. At most one reminder per hour and per chat. You can turn these reminders off in Settings.",
    },
  }),
};

const DICTIONARIES: Record<SupportedLocale, MessagingEmailDictionary> = { fr, en };

export function messagingEmailsFor(locale: string | null | undefined): { locale: SupportedLocale; dictionary: MessagingEmailDictionary } {
  const resolved = resolveLocale(locale) ?? DEFAULT_LOCALE;
  return { locale: resolved, dictionary: DICTIONARIES[resolved] ?? DICTIONARIES[DEFAULT_LOCALE] };
}
