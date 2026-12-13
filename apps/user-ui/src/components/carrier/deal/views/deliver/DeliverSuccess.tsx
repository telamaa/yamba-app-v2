/**
 * DeliverSuccess.tsx
 * ==================
 * Écran de célébration après validation du code 🎉
 * "Livraison validée !" + versement J+4 + CTA notation (primaire) + retours.
 */

"use client";

import { Check, PartyPopper } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { DealRequest } from "@/components/carrier/deal/deal.types";
import { formatMoney } from "@/lib/pricing-example";
import { intlTagFor } from "@/lib/number-format";

type Props = {
  deal: DealRequest;
  deliveredAt: string;
  /** R41.14 — l'échéance SERVIE par le serveur, jamais recalculée. */
  payoutDueAt: string;
  onBackToDealAction: () => void;
  onBackToDashboardAction: () => void;
};

export default function DeliverSuccess({
                                         deal,
                                         deliveredAt,
                                         payoutDueAt,
                                         onBackToDealAction,
                                         onBackToDashboardAction,
                                       }: Props) {
  const t = useTranslations("carrierDealDeliver");
  const locale = useLocale();

  const recipientFirstName = deal.recipient?.firstName ?? "";
  const shipperFirstName = deal.shipper.firstName;

  /**
   * **R41.14 / D323 — la date est SERVIE, jamais recalculée.** Cet écran
   * dérivait l'échéance de `deliveredAt + payoutDelayDays`, c'est-à-dire d'une
   * constante que le front déclarait lui-même. Le serveur, lui, pose
   * `payoutDueAt` dans la même transaction que la remise et le renvoie dans sa
   * réponse — *seul le serveur sait quelle fenêtre était en vigueur à cet
   * instant*, et elle est figée avec la remise (jamais rétroactive).
   */
  const payoutDate = new Date(payoutDueAt);

  const amount = formatMoney(deal.earnings.netForCarrier, intlTagFor(locale));
  const dateStr = formatLongDate(payoutDate, locale);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-md text-center">
        {/* Icône de succès */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-700 text-white shadow-lg dark:bg-emerald-600">
          <Check size={38} strokeWidth={3} aria-hidden="true" />
        </div>

        <h1 className="mt-6 text-grandTitre font-bold tracking-tight text-slate-900 dark:text-white sm:text-titreDePage">
          {t("success.title")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {t("success.subtitle", { recipientFirstName, shipperFirstName })}
        </p>

        {/* Card versement */}
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-left dark:border-emerald-900/40 dark:bg-emerald-950/25">
          <div className="flex items-center gap-2">
            <PartyPopper
              size={16}
              className="text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <h2 className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
              {t("success.payoutTitle")}
            </h2>
          </div>
          <p className="mt-1.5 text-corps leading-relaxed text-emerald-900/85 dark:text-emerald-200/85">
            {t("success.payoutText", { amount, date: dateStr })}
          </p>
        </div>

        {/* CTAs */}
        <div className="mt-6 space-y-2.5">
          {/* Notation : B5 — aucun bouton « Noter » avant (décision 10). */}
          <button
            type="button"
            onClick={onBackToDealAction}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-corps font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t("success.backToDeal")}
          </button>
          <button
            type="button"
            onClick={onBackToDashboardAction}
            className="inline-flex min-h-[44px] w-full items-center justify-center px-4 text-corps font-semibold text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            {t("success.backToDashboard")}
          </button>
        </div>
      </div>
    </div>
  );
}


function formatLongDate(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}
