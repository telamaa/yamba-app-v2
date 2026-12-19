/**
 * BookingAcceptedHeader.tsx
 * =========================
 * Header avec back + titre + sous-titre (route + date).
 *  - Mobile : strip iOS-like 56px (h-14), back en tap target 44pt
 *  - Desktop : zone avec back discret + H1 "Mon envoi" + sous-titre
 */

"use client";

import { ArrowLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Booking } from "@/components/booking/booking-tracker/booking-tracker.types";
import { HAUTEUR_DE_CIBLE } from "@/lib/boutons/cible-tactile";
import { intlTagFor } from "@/lib/number-format";

type Props = {
  booking: Booking;
  onBackAction: () => void;
  variant: "desktop" | "mobile";
};

export default function BookingAcceptedHeader({
                                                booking,
                                                onBackAction,
                                                variant,
                                              }: Props) {
  const t = useTranslations("bookingTracker");
  const locale = useLocale();

  const dateStr = formatShortDate(booking.trip.departureDate, locale);
  const subtitle = t("subtitle", {
    originCity: booking.trip.originCity,
    destinationCity: booking.trip.destinationCity,
    date: dateStr,
  });

  if (variant === "mobile") {
    return (
      <div className="sticky top-0 z-10 flex h-14 items-center gap-1 border-b border-slate-200 bg-white px-2 dark:border-slate-800 dark:bg-slate-950">
        <button
          type="button"
          onClick={onBackAction}
          aria-label={t("back")}
          className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100 active:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800 dark:active:bg-slate-700"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="min-w-0 flex-1 pr-11 text-center">
          <div className="truncate text-intertitre font-semibold text-slate-900 dark:text-white">
            {t("title")}
          </div>
          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
            {subtitle}
          </div>
        </div>
      </div>
    );
  }

  // Desktop
  return (
    <div>
      <button
        type="button"
        onClick={onBackAction}
        className={`${HAUTEUR_DE_CIBLE} mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white`}
      >
        <ArrowLeft size={14} />
        {t("back")}
      </button>
      <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        {t("title")}
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {subtitle}
      </p>
    </div>
  );
}

function formatShortDate(iso: string, locale: string): string {
  const date = new Date(iso);
  const day = date.getDate();
  const month = new Intl.DateTimeFormat(intlTagFor(locale), {
    month: "short",
  }).format(date);
  return locale === "fr" ? `${day} ${month}` : `${month} ${day}`;
}
