/**
 * BookingStatusNotice.tsx — vue d'état neutre (A37)
 * =================================================
 * Remplace le fallback menteur (statut inconnu → vue « accepté »).
 * Sert les statuts sans écran dédié : AWAITING_CARRIER (É3b hors
 * périmètre v1 — Mes envois porte l'annulation), DECLINED, EXPIRED,
 * CANCELLED, VERIFIED (É10 notation = B5), DISPUTED.
 * Une URL directe /bookings/[id] ne doit jamais mentir : elle dit
 * l'état, la suite, et ramène vers Mes envois.
 * Responsive une seule colonne — pas de double arbre desktop/mobile
 * pour un écran d'information.
 */
"use client";

import MediationDecisionCard from "@/components/shared/mediation/MediationDecisionCard";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Clock3, Info, ShieldAlert, XCircle } from "lucide-react";
import type { Booking, BookingStatus } from "../../booking-tracker.types";
import { formatMoneyFromCents } from "@/lib/pricing-example";
import { intlTagFor } from "@/lib/number-format";
import Link from "next/link";
import { presseDeRepondre } from "@/lib/compte-a-rebours"; // R41.8
import { useTempsRestant } from "@/hooks/useTempsRestant"; // R41.8

/**
 * R41.8 ② — la fenêtre de réponse, en heures, pour le libellé accessible de la
 * barre. Elle vient du serveur par `expiresAt` ; ce nombre ne sert QU'À la
 * phrase — *un libellé n'est pas une règle*, et aucune décision ne le lit.
 */
const HEURES_DE_FENETRE = 24;

/** Hauteur de commande compacte (D317 : un bouton n'a que deux hauteurs). */
const HAUTEUR_COMPACTE = "min-h-[36px]";

type NoticeStatus = Extract<
  BookingStatus,
  "AWAITING_CARRIER" | "DECLINED" | "EXPIRED" | "CANCELLED" | "VERIFIED" | "DISPUTED"
>;

type Props = {
  booking: Booking;
  onBackAction: () => void;
};

const ICONS: Record<NoticeStatus, typeof Info> = {
  AWAITING_CARRIER: Clock3,
  DECLINED: XCircle,
  EXPIRED: Clock3,
  CANCELLED: XCircle,
  VERIFIED: CheckCircle2,
  DISPUTED: ShieldAlert,
};

// Charte : teal = engagement/argent tenu, slate = neutre/refus.
const ICON_CLASSES: Record<NoticeStatus, string> = {
  AWAITING_CARRIER: "bg-amber-50 text-amber-700 dark:bg-amber-950/40",
  DECLINED: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
  EXPIRED: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
  CANCELLED: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
  VERIFIED: "bg-teal-50 text-teal-700 dark:bg-teal-950/40",
  DISPUTED: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

const MESSAGE_KEYS: Record<NoticeStatus, string> = {
  AWAITING_CARRIER: "awaiting",
  DECLINED: "declined",
  EXPIRED: "expired",
  CANCELLED: "cancelled",
  VERIFIED: "verified",
  DISPUTED: "disputed",
};

export default function BookingStatusNotice({ booking, onBackAction }: Props) {
  const t = useTranslations("bookingTracker.statusNotice");
  /**
   * R41.8 ② — RECALCULÉ depuis `expiresAt`, jamais décrémenté. Le hook rend la
   * vérité de l'instant ; il est appelé inconditionnellement (règle des hooks),
   * et c'est le RENDU qui décide de montrer ou non.
   */
  const reste = useTempsRestant(booking.expiresAt, booking.createdAt);
  const presse = presseDeRepondre(reste);
  const format = useFormatter();
  const locale = useLocale();
  // Les montants sont des CENTS entiers (A2) : la conversion n'a lieu qu'ici.
  // EUR en dur suit le view-model de ce module, qui ne porte pas la devise
  // (`payment.totalPaidEur`, et « {value} € » partout ailleurs). Ce n'est pas
  // une décision : c'est la dette de ce module, et elle se solde en faisant
  // remonter `pricing.currencyCode` jusqu'ici — pas dans cette ligne.
  const formatCents = (cents: number) => formatMoneyFromCents(cents, intlTagFor(locale));
  const status = booking.status as NoticeStatus;
  // ANO-WEB-73 (5.21) : un remboursement total tranché par la médiation clôt le deal en CANCELLED — « Demande
  // annulée · Cette demande est close » titrait une décision rendue sur un colis livré. La clôture par la
  // médiation a son propre texte.
  const closParLaMediation = status === "CANCELLED" && !!(booking.dispute?.resolution || booking.retentionDecision);
  // Jumeau natif (A221) : un colis REFUSÉ au rendez-vous est un `CANCELLED`
  // côté machine, mais ce n'est pas l'Expéditeur qui s'est désisté. Lui
  // titrer « Demande annulée » lui impute un geste qu'il n'a pas fait.
  const refuseAuRendezVous = status === "CANCELLED" && !closParLaMediation && !!booking.pickupRefusalReason;
  const key = closParLaMediation
    ? "cancelledByMediation"
    : refuseAuRendezVous
      ? "pickupRefused"
      : MESSAGE_KEYS[status];
  const Icon = ICONS[status];

  const dateIso =
    status === "AWAITING_CARRIER"
      ? booking.expiresAt
      : status === "VERIFIED"
        ? booking.delivery?.deliveredAt
        : booking.closedAt;
  const date = dateIso
    ? format.dateTime(new Date(dateIso), {
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4 dark:bg-slate-950">
      <div className="w-full max-w-md text-center">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${ICON_CLASSES[status]}`}
        >
          <Icon className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-5 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {t(`${key}.title`)}
        </h1>
        <p className="mt-1 text-corps font-semibold text-slate-500 dark:text-slate-400">
          {booking.trip.originCity} → {booking.trip.destinationCity} ·{" "}
          {booking.parcel.weightKg} kg
        </p>
        {/* R41.8 ② — LE COMPTE À REBOURS, et il remplace un point final par un
            temps qui coule. « Expire le 15 décembre à 09:41 » demande au lecteur
            de faire une soustraction ; « sous 23 h 12 min » la lui donne.
            La valeur est RECALCULÉE depuis `expiresAt` (jamais décrémentée) par
            `useTempsRestant`, et la phrase change de ton quand il reste peu. */}
        {status === "AWAITING_CARRIER" && !reste.expire && reste.secondes > 0 ? (
          <p
            className={`mt-3 text-corps font-bold ${
              presse ? "text-amber-700 dark:text-mango-on-dark" : "text-slate-700 dark:text-slate-300"
            }`}
            aria-live="polite"
          >
            {reste.heures === 0
              ? t("awaiting.countdownLastHour", { minutes: reste.minutes })
              : presse
                ? t("awaiting.countdownSoon", { heures: reste.heures, minutes: reste.minutes })
                : t("awaiting.countdown", { heures: reste.heures, minutes: reste.minutes })}
          </p>
        ) : null}
        {/* La barre n'apparaît QUE si l'on connaît le début : *une barre sans
            origine invente son échelle* (la règle rend alors `null`). */}
        {status === "AWAITING_CARRIER" && reste.avancement !== null ? (
          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(reste.avancement * 100)}
            aria-label={t("awaiting.progressLabel", { total: HEURES_DE_FENETRE })}
          >
            <div
              className={`h-full rounded-full transition-[width] ${presse ? "bg-mango" : "bg-teal-600 dark:bg-teal-500"}`}
              style={{ width: `${Math.round(reste.avancement * 100)}%` }}
            />
          </div>
        ) : null}
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {t(`${key}.message`)}
          {date ? " " + t(`${key}.dateLine`, { date }) : ""}
        </p>
        {/* A221 — « si un remboursement s'applique, il t'a été confirmé par
            email » était la seule information donnée sur l'argent d'un envoi
            clos : le montant est SERVI (`refundAmountCents`), il se lit ici.
            0 et `null` ne disent pas la même chose — on n'affiche que ce qui
            a vraiment été rendu. */}
        {typeof booking.refundAmountCents === "number" && booking.refundAmountCents > 0 ? (
          <p className="mt-2 text-corps font-bold text-slate-700 dark:text-slate-300">
            {t("refundLine", { amount: formatCents(booking.refundAmountCents) })}
          </p>
        ) : null}
        {typeof booking.retentionCents === "number" && booking.retentionCents > 0 ? (
          <p className="mt-1 text-corps text-slate-600 dark:text-slate-400">
            {t("retainedLine", { amount: formatCents(booking.retentionCents) })}
          </p>
        ) : null}
        {/* Le motif du refus : le Voyageur l'a écrit, l'Expéditeur ne le
            voyait nulle part. Il explique une fin qui, sans lui, est muette. */}
        {booking.pickupRefusalReason || booking.declineReason ? (
          <p className="mt-2 text-corps text-slate-600 dark:text-slate-400">
            {t("reasonLine", { reason: booking.pickupRefusalReason ?? booking.declineReason ?? "" })}
          </p>
        ) : null}
        {status === "DISPUTED" && booking.disputeTicket ? (
          <p className="mt-2 text-corps font-bold text-slate-700 dark:text-slate-300">
            {t("ticketLine", { ticket: booking.disputeTicket })}
          </p>
        ) : null}
        {/* C-PR2 (D55) — annulé par décision de médiation, ou retenue arbitrée : la décision se lit ici. */}
        {status === "CANCELLED" && (booking.dispute?.resolution || booking.retentionDecision) ? (
          <div className="mt-5 text-left">
            <MediationDecisionCard
              role="SHIPPER"
              ticket={booking.dispute?.ticketNumber ?? null}
              resolution={booking.dispute?.resolution ?? null}
              retentionDecision={booking.retentionDecision ?? null}
              retentionCents={booking.retentionCents ?? null}
              compact
            />
          </div>
        ) : null}
        {/* R41.8 ② — LES ACTIONS UTILES pendant l'attente. Deux NAVIGATIONS, et
            volontairement pas d'annulation : annuler engage de l'argent, et cet
            écran est une page d'information. *Une action irréversible ne se pose
            pas à côté d'un compte à rebours, où l'on clique par impatience.*
            L'annulation reste là où elle était, avec sa confirmation. */}
        {status === "AWAITING_CARRIER" ? (
          <div className="mt-5 flex flex-col items-center gap-2">
            <Link
              href={`/${locale}/messages`}
              className={`${HAUTEUR_COMPACTE} inline-flex items-center justify-center rounded-full border border-slate-300 px-5 text-corps font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900`}
            >
              {t("awaiting.actionMessage", { carrierFirstName: booking.carrier.firstName })}
            </Link>
            <Link
              href={`/${locale}/search`}
              className={`${HAUTEUR_COMPACTE} inline-flex items-center justify-center rounded-full px-5 text-corps font-semibold text-slate-600 underline-offset-2 hover:underline dark:text-slate-300`}
            >
              {t("awaiting.actionSearch")}
            </Link>
          </div>
        ) : null}
        <button
          type="button"
          onClick={onBackAction}
          className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-mango px-6 py-2.5 text-corps font-bold text-slate-950 hover:bg-mango-hover"
        >
          {t("backToShipments")}
        </button>
      </div>
    </div>
  );
}
