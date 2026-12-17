/**
 * ops-emails.ts — emails d'exploitation du deal-service, en DONNÉES (D44)
 * ======================================================================
 * Deux emails hors événement de booking (donc hors notification-service) :
 *  - `payoutFailedCarrier` : la banque du Voyageur a refusé le virement
 *    (webhook Connect `payout.failed`, A87) — bouton vers Finances (puis
 *    son tableau de bord Stripe pour le RIB), copie calme, jamais le
 *    message brut de la banque.
 *  - `opsDigest` : récapitulatif quotidien à l'adresse support (A88) —
 *    versements en échec SANS MOUVEMENT depuis > 24 h (la requête porte sur
 *    `updatedAt` : un rejeu remet le compteur à zéro), transferts renversés,
 *    retenues « à arbitrer ». Filet de sécurité avant l'admin (chantier C).
 *  - `reversalWrittenOffCarrier` : A198 (d) — la plateforme renonce à refaire
 *    un virement renversé. Seule décision d'argent qui ne disait RIEN à la
 *    personne concernée. Motif GÉNÉRIQUE (principe d'A191 : le motif interne
 *    ne sort jamais) et une adresse de recours.
 */
import type { EmailContent } from "@packages/email";
import type { SupportedLocale } from "@packages/api-contracts";

export type OpsEmail = { subject: string; content: EmailContent };

export type PayoutFailedParams = { firstName: string; financesUrl: string };
/**
 * **R62 lot 3 — ET IL NE PORTE AUCUN CHIFFRE DE COMPTE, PAS MÊME LES QUATRE DERNIERS.**
 *
 * Le Voyageur les voit dans Yamba, derrière une reconfirmation d'identité. Les écrire dans un
 * e-mail les sortirait de ce garde-fou pour toujours — *une boîte mail n'est pas une fenêtre sudo.*
 * Et ils ne servent à rien ici : la question posée est « est-ce toi ? », pas « lequel ? ».
 */
export type BankAccountChangedParams = { firstName: string; financesUrl: string; supportEmail: string };
/** A198 (d) — le montant et la date du deal concerné, jamais le motif interne de la décision. */
export type ReversalWrittenOffParams = { firstName: string; amount: string; dealRef: string; supportEmail: string };
export type OpsDigestLine = { label: string; amount: string; since: string; url: string };
export type OpsDigestParams = { date: string; failed: OpsDigestLine[]; reversed: OpsDigestLine[]; held: OpsDigestLine[]; appUrl: string };
export type OpsAlertsParams = { date: string; alerts: Array<{ title: string; detail: string; url: string }>; adminUrl: string };

type Dictionary = {
  payoutFailedCarrier(p: PayoutFailedParams): OpsEmail;
  /** R62 lot 3 (D341 § 1F) — quelqu'un a touché aux coordonnées bancaires. Il doit pouvoir RÉAGIR. */
  bankAccountChangedCarrier(p: BankAccountChangedParams): OpsEmail;
  reversalWrittenOffCarrier(p: ReversalWrittenOffParams): OpsEmail;
  opsDigest(p: OpsDigestParams): OpsEmail;
  /** C-PR6b (D59 3A) — alertes de seuil nouvelles du jour, une par ligne avec le lien admin */
  opsAlerts(p: OpsAlertsParams): OpsEmail;
};

const fr: Dictionary = {
  reversalWrittenOffCarrier: (p) => ({
    subject: "Au sujet du virement de tes gains",
    content: {
      preheader: "Le virement de ce deal a été renversé et ne sera pas relancé.",
      title: "Au sujet du virement de tes gains",
      greeting: `Bonjour ${p.firstName},`,
      paragraphs: [
        `Le virement de ${p.amount} correspondant au deal ${p.dealRef} a été renversé par notre prestataire de paiement, et notre équipe a décidé de ne pas le relancer.`,
        "Si tu penses que c'est une erreur, réponds à cet e-mail ou écris-nous : nous réexaminons le dossier avec toi.",
      ],
      notice: { tone: "warning", text: "Cette décision ne remet en cause ni ton compte, ni tes autres virements." },
      cta: { label: "Nous écrire", url: `mailto:${p.supportEmail}` },
      reason: "Tu reçois cet e-mail parce qu'une décision a été prise sur un virement de tes gains Yamba.",
    },
  }),
  payoutFailedCarrier: (p) => ({
    subject: "Ton virement bancaire n'a pas abouti",
    content: {
      preheader: "Ta banque a refusé le virement Yamba : vérifie ton RIB sur Stripe.",
      title: "Ton virement n'a pas abouti",
      greeting: `Bonjour ${p.firstName},`,
      paragraphs: [
        "Ta banque a refusé le virement de tes gains Yamba. Le plus souvent, c'est un RIB incomplet ou un compte fermé.",
        "Vérifie tes coordonnées bancaires depuis Finances → « Voir mes virements sur Stripe » : le virement sera relancé automatiquement dès qu'elles seront à jour. Ton argent reste sur ton compte de paiement, rien n'est perdu.",
      ],
      notice: { tone: "warning", text: "Aucune action de notre côté n'est possible sans un RIB valide." },
      cta: { label: "Vérifier mon RIB", url: p.financesUrl },
      reason: "Tu reçois cet e-mail parce qu'un virement de tes gains Yamba a été refusé par ta banque.",
    },
  }),
  bankAccountChangedCarrier: (p) => ({
    subject: "Tes coordonnées bancaires ont été modifiées",
    content: {
      preheader: "Si ce n'est pas toi, préviens-nous tout de suite.",
      title: "Tes coordonnées bancaires ont été modifiées",
      greeting: `Bonjour ${p.firstName},`,
      paragraphs: [
        "Les coordonnées bancaires de ton compte de paiement Yamba viennent d'être modifiées. Si c'est toi, tu n'as rien à faire : tes prochains versements partiront vers ce compte.",
        "Si ce n'est pas toi, écris-nous immédiatement : nous suspendons les versements le temps de vérifier.",
      ],
      notice: { tone: "warning", text: "Ne communique jamais tes identifiants Yamba ou Stripe, même à quelqu'un qui se présente comme notre équipe." },
      cta: { label: "Ce n'était pas moi", url: `mailto:${p.supportEmail}?subject=${encodeURIComponent("Changement de RIB que je n'ai pas demandé")}` },
      reason: "Tu reçois cet e-mail parce que les coordonnées bancaires de ton compte de paiement Yamba ont changé.",
    },
  }),
  opsDigest: (p) => {
    const lines = (title: string, items: OpsDigestLine[]) =>
      items.length ? [`${title} (${items.length})`, ...items.map((l) => `• ${l.label} — ${l.amount} — depuis le ${l.since} — ${l.url}`)] : [`${title} : aucun`];
    return {
      subject: `Yamba — argent à surveiller (${p.date})`,
      content: {
        preheader: `${p.failed.length} versement(s) en échec, ${p.reversed.length} renversé(s), ${p.held.length} retenue(s) à arbitrer.`,
        title: "Argent à surveiller",
        greeting: "Bonjour,",
        paragraphs: [
          ...lines("Versements en échec, sans mouvement depuis plus de 24 h", p.failed), // A198 (c) — le titre dit ce que la requête mesure (`updatedAt`)
          ...lines("Transferts renversés par Stripe", p.reversed),
          ...lines("Retenues d'annulation à arbitrer", p.held),
        ],
        cta: { label: "Ouvrir l'application", url: p.appUrl },
        reason: "Récapitulatif quotidien du deal-service (A88) — désactivable avec OPS_DIGEST_CRON_ENABLED=false.",
      },
    };
  },
  opsAlerts: (p) => ({
    subject: `Yamba — ${p.alerts.length} alerte(s) (${p.date})`,
    content: {
      preheader: p.alerts.map((a) => a.title).join(" · "),
      title: "Alertes de seuil",
      greeting: "Bonjour,",
      paragraphs: p.alerts.map((a) => `• ${a.title} — ${a.detail} — ${a.url}`),
      notice: { tone: "warning", text: "Chaque alerte n'est envoyée qu'une fois par jour ; l'accueil admin la montre tant qu'elle est active." },
      cta: { label: "Ouvrir l'admin", url: p.adminUrl },
      reason: "Cron horaire du deal-service (C-PR6b) — désactivable avec OPS_ALERTS_CRON_ENABLED=false.",
    },
  }),
};

const en: Dictionary = {
  reversalWrittenOffCarrier: (p) => ({
    subject: "About the payout of your earnings",
    content: {
      preheader: "The payout for this deal was reversed and will not be sent again.",
      title: "About the payout of your earnings",
      greeting: `Hello ${p.firstName},`,
      paragraphs: [
        `The ${p.amount} payout for deal ${p.dealRef} was reversed by our payment provider, and our team decided not to send it again.`,
        "If you believe this is a mistake, reply to this email or write to us: we will review the case with you.",
      ],
      notice: { tone: "warning", text: "This decision affects neither your account nor your other payouts." },
      cta: { label: "Contact us", url: `mailto:${p.supportEmail}` },
      reason: "You are receiving this email because a decision was made about a payout of your Yamba earnings.",
    },
  }),
  payoutFailedCarrier: (p) => ({
    subject: "Your bank transfer did not go through",
    content: {
      preheader: "Your bank refused the Yamba transfer: check your bank details on Stripe.",
      title: "Your transfer did not go through",
      greeting: `Hi ${p.firstName},`,
      paragraphs: [
        "Your bank refused the transfer of your Yamba earnings. Most of the time it is an incomplete bank account number or a closed account.",
        "Check your bank details from Finances → “View my payouts on Stripe”: the transfer will be retried automatically once they are up to date. Your money stays on your payment account, nothing is lost.",
      ],
      notice: { tone: "warning", text: "Nothing can be done on our side without valid bank details." },
      cta: { label: "Check my bank details", url: p.financesUrl },
      reason: "You are receiving this email because a transfer of your Yamba earnings was refused by your bank.",
    },
  }),
  bankAccountChangedCarrier: (p) => ({
    subject: "Your bank details were changed",
    content: {
      preheader: "If this was not you, tell us right away.",
      title: "Your bank details were changed",
      greeting: `Hi ${p.firstName},`,
      paragraphs: [
        "The bank details of your Yamba payment account have just been changed. If this was you, there is nothing to do: your next payouts will go to that account.",
        "If this was not you, write to us immediately: we will hold your payouts while we check.",
      ],
      notice: { tone: "warning", text: "Never share your Yamba or Stripe credentials, not even with someone claiming to be our team." },
      cta: { label: "This was not me", url: `mailto:${p.supportEmail}?subject=${encodeURIComponent("Bank details changed without my consent")}` },
      reason: "You are receiving this email because the bank details of your Yamba payment account have changed.",
    },
  }),
  opsDigest: (p) => {
    const lines = (title: string, items: OpsDigestLine[]) =>
      items.length ? [`${title} (${items.length})`, ...items.map((l) => `• ${l.label} — ${l.amount} — since ${l.since} — ${l.url}`)] : [`${title}: none`];
    return {
      subject: `Yamba — money to watch (${p.date})`,
      content: {
        preheader: `${p.failed.length} failed payout(s), ${p.reversed.length} reversed, ${p.held.length} retention(s) to arbitrate.`,
        title: "Money to watch",
        greeting: "Hello,",
        paragraphs: [
          ...lines("Payouts failed for more than 24h", p.failed),
          ...lines("Transfers reversed by Stripe", p.reversed),
          ...lines("Cancellation retentions to arbitrate", p.held),
        ],
        cta: { label: "Open the app", url: p.appUrl },
        reason: "Daily deal-service digest (A88) — disable with OPS_DIGEST_CRON_ENABLED=false.",
      },
    };
  },
  opsAlerts: (p) => ({
    subject: `Yamba — ${p.alerts.length} alert(s) (${p.date})`,
    content: {
      preheader: p.alerts.map((a) => a.title).join(" · "),
      title: "Threshold alerts",
      greeting: "Hello,",
      paragraphs: p.alerts.map((a) => `• ${a.title} — ${a.detail} — ${a.url}`),
      notice: { tone: "warning", text: "Each alert is sent once a day; the admin home shows it while it stays active." },
      cta: { label: "Open the admin", url: p.adminUrl },
      reason: "Hourly cron of the deal-service (C-PR6b) — disable with OPS_ALERTS_CRON_ENABLED=false.",
    },
  }),
};

export const OPS_EMAILS: Record<SupportedLocale, Dictionary> = { fr, en };
