/**
 * ops-notify.service.ts — notifications HORS événement de booking (A87/A88)
 * ========================================================================
 * Trois exceptions assumées au patron « outbox → notification-service » :
 * l'événement porte sur un COMPTE (webhook Connect `payout.failed`) ou sur
 * l'exploitation (récapitulatif support), pas sur un deal. Le deal-service
 * écrit alors lui-même la notification in-app (table partagée, id
 * d'événement synthétique) et envoie l'email par le gabarit partagé (D44).
 *
 * A198 (d) — la troisième : un renversement ABANDONNÉ. C'est une décision
 * humaine du back-office, pas une transition du deal : elle n'a pas d'événement
 * de domaine (aucun autre consommateur à prévenir), mais elle a une personne
 * concernée. C'était la seule décision d'argent muette pour elle.
 */

import prisma from "@packages/libs/prisma";
import { isEmailConfigured, sendTransactionalEmail } from "@packages/email";
import { resolveLocale } from "@packages/api-contracts";
import { OPS_EMAILS, type OpsDigestLine } from "../emails/ops-emails";
import type { BookingForWrite } from "./booking-write";

const APP_URL = process.env.USER_APP_URL ?? "http://localhost:3000";
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL ?? "support@yamba.app";
// C-PR5 (D58 7A) — le digest pointe vers les files admin, pas vers l'app Voyageur
const ADMIN_URL = (process.env.ADMIN_UI_URL ?? "http://localhost:3001").replace(/\/$/, "");

/**
 * **R41.13 — LA CLÉ DE DÉDUPLICATION ÉTAIT ALÉATOIRE, DONC INEXISTANTE.**
 *
 * `notifyCarrierPayoutFailed` dédupliquait par `upsert` sur `eventId_userId`…
 * avec un `randomBytes(12)` tiré **à chaque appel**, et tiré **deux fois** :
 * une fois dans le `where`, une fois dans le `create`. La ligne cherchée et la
 * ligne écrite ne portaient donc même pas la même clé — l'`upsert` ne pouvait
 * structurellement **jamais** retrouver quoi que ce soit, et chaque
 * redélivrance de Stripe (*au moins une fois*, c'est son contrat) produisait
 * **une notification ET un e-mail de plus**.
 *
 * La clé juste était **déjà dans la signature** : `stripeEventId`. Stripe
 * garantit le même `event.id` sur une redélivrance — c'est exactement ce qu'une
 * clé de déduplication doit être.
 *
 * Et la bonne version existait **à trois fonctions d'ici** :
 * `notifyCarrierReversalWrittenOff` écrit `reversal-written-off:<bookingId>`
 * avec son motif en commentaire (« déterministe : deux clics ne font pas deux
 * notifications »). *Lis les lignes voisines ensemble : toute différence est
 * soit une décision, soit un bug* (A224 lot 4).
 */
const cleDeNotification = (stripeEventId: string) => `payout-failed:${stripeEventId}`;

/**
 * P2002 = violation de contrainte d'unicité. On le reconnaît par son CODE et
 * non par son message : *on vise un usage, jamais une orthographe*, et le
 * libellé d'une erreur Prisma n'est pas un contrat.
 */
function estUnDoublon(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

function money(cents: number, currency: string, locale: "fr" | "en"): string {
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", { style: "currency", currency }).format(cents / 100);
}

/**
 * A198 (d) — la plateforme renonce à refaire un virement renversé : le Voyageur l'apprend.
 * Le motif est GÉNÉRIQUE (principe d'A191 : le motif interne saisi par l'admin peut nommer un
 * signalant ou un collègue) et une adresse de recours est donnée. Best effort : l'email ne doit
 * jamais faire échouer la décision, qui est déjà écrite et journalisée.
 */
export async function notifyCarrierReversalWrittenOff(bookingId: string): Promise<boolean> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { id: true, carrierId: true, payoutAmountCents: true, pricing: true },
  });
  if (!booking) return false;
  const user = await prisma.user.findUnique({
    where: { id: booking.carrierId },
    select: { id: true, email: true, firstName: true, preferredLocale: true, isDeleted: true, emailSuppressedAt: true },
  });
  if (!user) return false;
  const locale = resolveLocale(user.preferredLocale);
  const pricing = (booking.pricing ?? {}) as { currencyCode?: string };

  await prisma.notification.upsert({
    where: { eventId_userId: { eventId: `reversal-written-off:${booking.id}`, userId: user.id } },
    create: {
      userId: user.id,
      eventId: `reversal-written-off:${booking.id}`, // déterministe : deux clics ne font pas deux notifications
      type: "carrier.payout_reversal_written_off",
      bookingId: booking.id,
      payload: {},
      readAt: null,
    },
    update: {},
  });

  // D35 4A / D63 4A — tout résolveur de destinataire saute isDeleted ET emailSuppressedAt.
  if (user.email && !user.isDeleted && !user.emailSuppressedAt && isEmailConfigured()) {
    const built = OPS_EMAILS[locale].reversalWrittenOffCarrier({
      firstName: user.firstName,
      amount: money(booking.payoutAmountCents ?? 0, pricing.currencyCode ?? "EUR", locale),
      dealRef: booking.id.slice(-6).toUpperCase(),
      supportEmail: SUPPORT_EMAIL,
    });
    await sendTransactionalEmail({ to: user.email, locale, subject: built.subject, content: built.content });
  }
  return true;
}

/** `payout.failed` sur le compte connecté : prévenir le Voyageur (in-app + email), jamais le message brut de la banque. */
export async function notifyCarrierPayoutFailed(stripeAccountId: string, stripeEventId: string): Promise<boolean> {
  const page = await prisma.carrierPage.findFirst({ where: { stripeAccountId }, select: { userId: true } });
  if (!page) return false;
  const user = await prisma.user.findUnique({ where: { id: page.userId }, select: { id: true, email: true, firstName: true, preferredLocale: true, isDeleted: true, emailSuppressedAt: true } });
  if (!user) return false;
  const locale = resolveLocale(user.preferredLocale);

  /**
   * **LA LIGNE DE NOTIFICATION EST LE VERROU, ET C'EST ELLE QUI COMMANDE
   * L'E-MAIL.** Un `upsert` ne dit pas s'il a créé ou retrouvé : avec lui, la
   * notification cessait de doubler mais **l'e-mail partait quand même deux
   * fois**. *Une déduplication qui ne commande pas l'effet ne déduplique que
   * sa propre trace.*
   *
   * On tente donc un `create` et on lit le refus d'unicité (P2002) comme ce
   * qu'il est : « déjà prévenu ». C'est la base qui arbitre, pas une lecture
   * préalable — deux redélivrances simultanées passeraient entre un
   * `findUnique` et un `create`.
   */
  try {
    await prisma.notification.create({
      data: {
        userId: user.id,
        eventId: cleDeNotification(stripeEventId),
        type: "carrier.payout_failed",
        bookingId: null,
        payload: { stripeEventId },
        readAt: null,
      },
    });
  } catch (err) {
    if (estUnDoublon(err)) return false; // déjà prévenu pour CET événement Stripe
    throw err;
  }

  if (user.email && !user.isDeleted && !user.emailSuppressedAt && isEmailConfigured()) { // D35 4A / D63 4A
    const built = OPS_EMAILS[locale].payoutFailedCarrier({ firstName: user.firstName, financesUrl: `${APP_URL}/${locale}/dashboard/finances` });
    await sendTransactionalEmail({ to: user.email, locale, subject: built.subject, content: built.content });
  }
  return true;
}

/** Récapitulatif quotidien au support (A88). Retourne false si rien à dire ou SMTP absent. */
export async function sendOpsDigest(
  digest: { failed: BookingForWrite[]; reversed: BookingForWrite[]; held: BookingForWrite[] },
  now: Date
): Promise<boolean> {
  if (!isEmailConfigured()) return false;
  if (digest.failed.length + digest.reversed.length + digest.held.length === 0) return false;
  const locale = "fr" as const;
  const line = (b: BookingForWrite, amountCents: number, sinceDate: Date | null | undefined): OpsDigestLine => ({
    label: `${b.trip.originCity} → ${b.trip.destinationCity} · ${b.status} · ${b.id}`,
    amount: money(amountCents, b.pricing.currencyCode, locale),
    since: (sinceDate ?? now).toLocaleDateString("fr-FR"),
    url: `${ADMIN_URL}/deals/${b.id}`,
  });
  const built = OPS_EMAILS[locale].opsDigest({
    date: now.toLocaleDateString("fr-FR"),
    failed: digest.failed.map((b) => line(b, b.payoutAmountCents ?? b.pricing.transportCents, b.updatedAt)),
    reversed: digest.reversed.map((b) => line(b, b.payoutAmountCents ?? b.pricing.transportCents, b.updatedAt)),
    held: digest.held.map((b) => line(b, b.retentionCents ?? 0, b.updatedAt)),
    appUrl: `${ADMIN_URL}/finances`,
  });
  await sendTransactionalEmail({ to: SUPPORT_EMAIL, locale, subject: built.subject, content: built.content });
  return true;
}

/**
 * **R62 LOT 3 (D341 § 1F) — « QUELQU'UN A TOUCHÉ À TON ARGENT. EST-CE TOI ? »**
 *
 * Le lot 4 apprend à Yamba qu'un compte bancaire a bougé ; celui-ci le **dit au Voyageur**, avec de
 * quoi **réagir** — *une notification qui ne permet pas de réagir n'est qu'une trace.*
 *
 * ── CE QU'IL NE FAIT PAS, ET C'EST DÉLIBÉRÉ ─────────────────────────────────
 * ① **Il ne porte aucun chiffre de compte, pas même les quatre derniers.** Le Voyageur les voit
 *    dans Yamba, derrière une reconfirmation d'identité : les écrire dans un e-mail les sortirait
 *    de ce garde-fou pour toujours — *une boîte mail n'est pas une fenêtre sudo.* Et ils ne servent
 *    à rien ici : la question est « est-ce toi ? », pas « lequel ? ».
 * ② **Il ne décide pas s'il faut alerter** : c'est `fautIlAlerterLeVoyageur` qui le dit, et elle
 *    refuse la **première saisie** — *une fausse alerte de sécurité apprend à ignorer les vraies.*
 * ③ **Il n'écrit pas de troisième trace.** D341 § 1F parlait d'« une ligne de journal » ; mesuré, le
 *    dépôt en porte déjà **deux** pour ce fait : la ligne `Notification` (déterministe, lisible par
 *    le membre, conservée) et `bankAccountChangedAt` (datée). *Une troisième copie d'un même fait
 *    n'est pas une trace de plus, c'est une divergence de plus* — voir D341 § 1F bis.
 *
 * ── LA DÉDUPLICATION EST LA MÊME QUE CELLE DU VIREMENT REFUSÉ, ET POUR LA MÊME RAISON ──
 * `create` puis lecture du **P2002**, jamais `upsert` : *une déduplication qui ne commande pas
 * l'effet ne déduplique que sa propre trace* — le défaut mesuré dans ce fichier même, où l'e-mail
 * partait deux fois pendant que la notification cessait de doubler. La clé est le `stripeEventId`,
 * que Stripe garantit identique sur une redélivrance.
 */
export async function notifyCarrierBankAccountChanged(userId: string, stripeEventId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, firstName: true, preferredLocale: true, isDeleted: true, emailSuppressedAt: true },
  });
  if (!user) return false;
  const locale = resolveLocale(user.preferredLocale);

  try {
    await prisma.notification.create({
      data: {
        userId: user.id,
        eventId: `bank-account-changed:${stripeEventId}`,
        type: "carrier.bank_account_changed",
        bookingId: null,
        payload: { stripeEventId },
        readAt: null,
      },
    });
  } catch (err) {
    if (estUnDoublon(err)) return false; // déjà prévenu pour CET événement Stripe
    throw err;
  }

  // D35 4A / D63 4A — un compte effacé ou une adresse supprimée ne reçoit rien.
  if (user.email && !user.isDeleted && !user.emailSuppressedAt && isEmailConfigured()) {
    const built = OPS_EMAILS[locale].bankAccountChangedCarrier({
      firstName: user.firstName,
      financesUrl: `${APP_URL}/${locale}/dashboard/finances`,
      supportEmail: SUPPORT_EMAIL,
    });
    await sendTransactionalEmail({ to: user.email, locale, subject: built.subject, content: built.content });
  }
  return true;
}
