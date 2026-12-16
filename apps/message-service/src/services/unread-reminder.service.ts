/**
 * unread-reminder.service.ts — la relance email des messages non lus (F-PR3 D61 6A, puis R61.2)
 * =============================================================================================
 * **DEUX passes dans UN battement** depuis R61.2 : les conversations de deal, puis les fils
 * DIRECTS (D340 a tranché que ce dernier notifie aussi par e-mail). Même fenêtre, même règle,
 * même verrou optimiste — *deux messageries qui se relancent à deux rythmes différents sont deux
 * messageries*, et un second cron partagerait la clé de battement du premier.
 *
 * Toutes les 5 minutes : les conversations dont le dernier message a plus de 15 minutes
 * (et moins de 7 jours — au-delà, relancer serait du bruit) sont passées à la règle pure
 * pour chacun des deux rôles. Une relance due est d'abord RÉCLAMÉE par un `updateMany`
 * conditionnel sur l'ancienne valeur de `<role>RemindedAt` (verrou optimiste, sans Redis) :
 * deux instances ne relancent jamais deux fois. L'email ne cite pas le message.
 */
import prisma from "@packages/libs/prisma";
import { sendTransactionalEmail } from "@packages/email";
import { platformSettings } from "@packages/libs/settings/default";
import type { SettingsReader } from "@packages/libs/settings";
import { unreadReminderDue, type ReminderRole } from "../lib/unread-reminder.rules";
import { messagingEmailsFor } from "../emails/messaging-emails";

const MIN = 60_000;
const DAY = 86_400_000;
const SCAN_WINDOW_DAYS = 7;
const BATCH = 200;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

type ConversationRow = {
  id: string;
  bookingId: string;
  shipperId: string;
  carrierId: string;
  lastMessageAt: Date | null;
  lastMessageAuthorRole: string | null;
  shipperLastReadAt: Date | null;
  carrierLastReadAt: Date | null;
  shipperRemindedAt: Date | null;
  carrierRemindedAt: Date | null;
};

/**
 * R61.2 — un fil DIRECT, tel que le cron le lit. **Deux PERSONNES, aucun rôle** (D338) : les
 * colonnes s'appellent donc A et B, et le « côté » du lecteur remplace son rôle.
 */
type DirectThreadRow = {
  id: string;
  participantAId: string;
  participantBId: string;
  lastMessageAt: Date | null;
  lastMessageAuthorId: string | null;
  participantALastReadAt: Date | null;
  participantBLastReadAt: Date | null;
  participantARemindedAt: Date | null;
  participantBRemindedAt: Date | null;
};

type Cote = "A" | "B";

export type UnreadReminderService = ReturnType<typeof makeUnreadReminderService>;

export function makeUnreadReminderService(deps: { send?: typeof sendTransactionalEmail; clock?: () => Date; settings?: SettingsReader } = {}) {
  const send = deps.send ?? sendTransactionalEmail;
  const clock = deps.clock ?? (() => new Date());
  const settings = deps.settings ?? platformSettings();

  /** Réclame la relance : ne gagne que si `<role>RemindedAt` vaut encore ce qu'on a lu. */
  async function claim(conversation: ConversationRow, role: ReminderRole, now: Date): Promise<boolean> {
    const field = role === "SHIPPER" ? "shipperRemindedAt" : "carrierRemindedAt";
    const previous = conversation[field];
    const guard = previous ? { [field]: previous } : { OR: [{ [field]: null }, { [field]: { isSet: false } }] };
    const result = await prisma.conversation.updateMany({ where: { id: conversation.id, ...guard } as never, data: { [field]: now } });
    return result.count === 1;
  }

  /**
   * Envoie la relance — ou explique pourquoi elle ne part pas.
   *
   * ANO-CRON-04 (recette n° 4, CRON-RELANCE-5) : le verrou est réclamé AVANT l'envoi (c'est
   * voulu, la conversation ne doit pas être réexaminée en boucle), mais l'appelant comptait
   * alors comme « relance envoyée » un email qui ne partait pas. Le résumé du battement
   * annonçait « 1 relance(s) » pour zéro email. On rend donc le verdict, et l'appelant compte
   * ce qui est vrai.
   */
  async function remind(conversation: ConversationRow, role: ReminderRole): Promise<"SENT" | "SKIPPED"> {
    const recipientId = role === "SHIPPER" ? conversation.shipperId : conversation.carrierId;
    const counterpartId = role === "SHIPPER" ? conversation.carrierId : conversation.shipperId;
    const [recipient, counterpart, booking] = await Promise.all([
      prisma.user.findUnique({ where: { id: recipientId }, select: { email: true, firstName: true, preferredLocale: true, isDeleted: true, messagingReminderEmails: true, emailSuppressedAt: true } }),
      prisma.user.findUnique({ where: { id: counterpartId }, select: { firstName: true } }),
      prisma.booking.findUnique({ where: { id: conversation.bookingId }, select: { trip: { select: { originCity: true, destinationCity: true } } } }),
    ]);
    // D63 8A — préférence membre « ne plus me relancer par email » (A138) : le verrou est posé, rien ne part.
    if (!recipient?.email || recipient.isDeleted || recipient.emailSuppressedAt || recipient.messagingReminderEmails === false || !booking) return "SKIPPED"; // D35 4A : adresse supprimée
    const { locale, dictionary } = messagingEmailsFor(recipient.preferredLocale);
    const built = dictionary.unreadReminder({
      firstName: recipient.firstName,
      counterpartFirstName: counterpart?.firstName ?? "—",
      route: `${booking.trip.originCity} → ${booking.trip.destinationCity}`,
      conversationUrl: `${FRONTEND_URL}/${locale}/dashboard/messages?conversation=${conversation.id}`,
    });
    await send({ to: recipient.email, locale, subject: built.subject, content: built.content });
    return "SENT";
  }

  /**
   * R61.2 — réclamer la relance d'un fil DIRECT. Même verrou optimiste que pour la conversation,
   * et le même piège Prisma+Mongo : **`null` ne matche pas un champ ABSENT**, donc le garde
   * écrit les deux formes quand le marqueur n'a jamais été posé.
   */
  async function claimDirect(fil: DirectThreadRow, cote: Cote, now: Date): Promise<boolean> {
    const champ = cote === "A" ? "participantARemindedAt" : "participantBRemindedAt";
    const precedente = cote === "A" ? fil.participantARemindedAt : fil.participantBRemindedAt;
    const garde = precedente ? { [champ]: precedente } : { OR: [{ [champ]: null }, { [champ]: { isSet: false } }] };
    const r = await prisma.directThread.updateMany({ where: { id: fil.id, ...garde } as never, data: { [champ]: now } });
    return r.count === 1;
  }

  /**
   * R61.2 — la relance d'un fil DIRECT, ou pourquoi elle ne part pas.
   *
   * ⚠️ **`messagingReminderEmails` est honorée ici AUSSI, et c'est tout l'arbitrage de D340 §1D
   * révisé** : le refus de l'e-mail reposait sur l'idée qu'*« un e-mail transactionnel ne se
   * refuse pas »*. Il se refuse — par cette préférence-là, la même pour les deux espèces de fil.
   * *En créer une seconde ferait deux bascules pour une même famille, que le membre devrait
   * comprendre.*
   */
  async function remindDirect(fil: DirectThreadRow, cote: Cote): Promise<"SENT" | "SKIPPED"> {
    const destinataireId = cote === "A" ? fil.participantAId : fil.participantBId;
    const autreId = cote === "A" ? fil.participantBId : fil.participantAId;
    const [destinataire, autre] = await Promise.all([
      prisma.user.findUnique({
        where: { id: destinataireId },
        select: { email: true, firstName: true, preferredLocale: true, isDeleted: true, messagingReminderEmails: true, emailSuppressedAt: true },
      }),
      prisma.user.findUnique({ where: { id: autreId }, select: { firstName: true } }),
    ]);
    // D35 4A — une adresse supprimée, un compte effacé ou une préférence coupée : rien ne part.
    if (!destinataire?.email || destinataire.isDeleted || destinataire.emailSuppressedAt || destinataire.messagingReminderEmails === false) return "SKIPPED";
    const { locale, dictionary } = messagingEmailsFor(destinataire.preferredLocale);
    const built = dictionary.directUnreadReminder({
      firstName: destinataire.firstName,
      counterpartFirstName: autre?.firstName ?? "—",
      // ⚠️ `?direct=` et non `?conversation=` : ce second paramètre porte un `bookingId`
      // (piège mesuré en R56.1, conservé pour ne pas casser les liens existants).
      threadUrl: `${FRONTEND_URL}/${locale}/dashboard/messages?direct=${fil.id}`,
    });
    await send({ to: destinataire.email, locale, subject: built.subject, content: built.content });
    return "SENT";
  }

  return {
    /** Un passage. `sent` = emails réellement partis ; `skipped` = verrou posé mais envoi volontairement omis (préférence, adresse supprimée, compte effacé). Les erreurs d'envoi ne bloquent pas les autres fils. */
    async runOnce(now: Date = clock()): Promise<{ scanned: number; sent: number; skipped: number; failed: number }> {
      // D62 — délais lus dans les paramètres (défauts = les anciennes constantes).
      const v = await settings.get();
      const params = { delayMinutes: v["messaging.reminderDelayMinutes"], minIntervalMinutes: v["messaging.reminderMinIntervalMinutes"] };
      const rows = (await prisma.conversation.findMany({
        where: { lastMessageAt: { lte: new Date(now.getTime() - params.delayMinutes * MIN), gte: new Date(now.getTime() - SCAN_WINDOW_DAYS * DAY) } },
        orderBy: { lastMessageAt: "asc" },
        take: BATCH,
      })) as ConversationRow[];
      let sent = 0;
      let skipped = 0;
      let failed = 0;
      for (const conversation of rows) {
        for (const role of ["SHIPPER", "CARRIER"] as const) {
          const verdict = unreadReminderDue(
            {
              lastMessageAt: conversation.lastMessageAt,
              /**
               * **R61.2 — LA COMPARAISON DE RÔLES EST ICI DEPUIS QUE LA RÈGLE L'A QUITTÉE.**
               *
               * Elle vivait dans `unreadReminderDue`, qui ne pouvait donc servir qu'une
               * `Conversation`. Elle tient toujours les deux cas que la règle tenait :
               * l'auteur ne se relance pas lui-même, et **`SYSTEM` n'est le message de
               * personne** — une annonce du système ne vaut pas `"SHIPPER"` ni `"CARRIER"`,
               * donc l'égalité rend `false` sans qu'il faille l'écrire.
               */
              dernierMessageDeLaContrepartie:
                conversation.lastMessageAuthorRole === (role === "SHIPPER" ? "CARRIER" : "SHIPPER"),
              recipientLastReadAt: role === "SHIPPER" ? conversation.shipperLastReadAt : conversation.carrierLastReadAt,
              recipientRemindedAt: role === "SHIPPER" ? conversation.shipperRemindedAt : conversation.carrierRemindedAt,
            },
            now,
            params
          );
          if (!verdict.due) continue;
          if (!(await claim(conversation, role, now))) continue;
          try {
            // ANO-CRON-04 — on ne compte « envoyée » qu'une relance réellement partie.
            if ((await remind(conversation, role)) === "SENT") sent += 1;
            else skipped += 1;
          } catch {
            failed += 1;
          }
        }
      }
      /**
       * **R61.2 — LA SECONDE PASSE : LES FILS DIRECTS.**
       *
       * Même fenêtre, même règle, même verrou — *deux messageries qui se relancent à deux
       * rythmes différents sont deux messageries.* Ce qui change tient en une ligne : un fil
       * direct n'a pas de rôles, donc « le dernier message vient-il de l'autre ? » se répond
       * par un identifiant d'AUTEUR et non par une comparaison de rôles.
       *
       * ⚠️ **Elle est dans la même passe, pas dans un second cron** : un second battement
       * partagerait le nom `unread-reminder`, donc la même clé de battement — *un cron qui
       * partage son nom avec un autre n'est pas deux crons, c'est un cron qui clignote*
       * (la leçon de la purge, D340).
       */
      const fils = (await prisma.directThread.findMany({
        where: { lastMessageAt: { lte: new Date(now.getTime() - params.delayMinutes * MIN), gte: new Date(now.getTime() - SCAN_WINDOW_DAYS * DAY) } },
        orderBy: { lastMessageAt: "asc" },
        take: BATCH,
      })) as DirectThreadRow[];

      for (const fil of fils) {
        for (const cote of ["A", "B"] as const) {
          const destinataireId = cote === "A" ? fil.participantAId : fil.participantBId;
          const verdict = unreadReminderDue(
            {
              lastMessageAt: fil.lastMessageAt,
              // L'auteur ne se relance pas lui-même. Un `lastMessageAuthorId` absent rend
              // `false` : *on ne relance pas sur une donnée qu'on ne sait pas lire.*
              dernierMessageDeLaContrepartie:
                fil.lastMessageAuthorId !== null && fil.lastMessageAuthorId !== destinataireId,
              recipientLastReadAt: cote === "A" ? fil.participantALastReadAt : fil.participantBLastReadAt,
              recipientRemindedAt: cote === "A" ? fil.participantARemindedAt : fil.participantBRemindedAt,
            },
            now,
            params
          );
          if (!verdict.due) continue;
          if (!(await claimDirect(fil, cote, now))) continue;
          try {
            if ((await remindDirect(fil, cote)) === "SENT") sent += 1;
            else skipped += 1;
          } catch {
            failed += 1;
          }
        }
      }

      return { scanned: rows.length + fils.length, sent, skipped, failed };
    },
  };
}
