/**
 * DealShipperCard.tsx
 * ===================
 * "DE LA PART DE Aminata T. — Vérifié — 4.8 · 12 envois — Membre depuis nov. 2024"
 *
 * Partagé entre les views request (PENDING) et accepted (ACCEPTED).
 */

"use client";

import { BadgeCheck, ChevronRight, Star } from "lucide-react";
import { NOTATION } from "@/lib/charte-de-couleurs";
import { useLocale, useTranslations } from "next-intl";
import type { DealShipper } from "../deal.types";
import { formatRating, intlTagFor } from "@/lib/number-format";
import { DEGRADE_DE_L_AVATAR } from "@/lib/charte-de-couleurs";
import { HAUTEUR_DE_CIBLE } from "@/lib/boutons/cible-tactile";

type Props = {
  shipper: DealShipper;
  showMemberSince?: boolean; // true en desktop, false en mobile pour rester compact
  onViewProfileAction?: () => void;
};

export default function DealShipperCard({
                                          shipper,
                                          showMemberSince = false,
                                          onViewProfileAction,
                                        }: Props) {
  const t = useTranslations("carrierDealRequest");
  const locale = useLocale();

  const initials = `${shipper.firstName[0] ?? ""}${shipper.lastInitial}`.toUpperCase();
  // Stats de confiance absentes de l'API réelle (BookingCounterpart) :
  // chaque élément se masque individuellement (B5 les ramènera).
  const memberSinceLabel = shipper.memberSince
    ? formatMemberSince(shipper.memberSince, locale)
    : null;
  const hasStats = shipper.rating != null || shipper.shipmentCount != null;

  return (
    <section>
      <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {t("shipperCard.title")}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center gap-3">
          <div
            className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full text-sm font-medium text-white"
            style={{ background: DEGRADE_DE_L_AVATAR }}
          >
            {initials}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-900 dark:text-white md:text-intertitre">
                {shipper.firstName} {shipper.lastInitial}.
              </span>
              {shipper.isVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-puce font-medium text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
                  <BadgeCheck size={11} />
                  {t("shipperCard.verifiedBadge")}
                </span>
              )}
            </div>
            {(hasStats || (showMemberSince && memberSinceLabel)) && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 md:text-xs">
                {shipper.rating != null && (
                  <span className="flex items-center gap-1">
                    <Star size={11} fill={NOTATION.etoile} stroke={NOTATION.etoile} />
                    {formatRating(shipper.rating, intlTagFor(locale))}
                  </span>
                )}
                {shipper.rating != null && shipper.shipmentCount != null && <span>·</span>}
                {shipper.shipmentCount != null && (
                  <span>
                    {t("shipperCard.shipmentCount", { count: shipper.shipmentCount })}
                  </span>
                )}
                {showMemberSince && memberSinceLabel && (
                  <>
                    {hasStats && <span className="hidden md:inline">·</span>}
                    <span className="hidden md:inline">{memberSinceLabel}</span>
                  </>
                )}
              </div>
            )}
          </div>

          {onViewProfileAction && (
            <button
              type="button"
              onClick={onViewProfileAction}
              className={`${HAUTEUR_DE_CIBLE} flex items-center gap-0.5 text-xs font-medium text-[#185FA5] hover:underline dark:text-blue-400`}
            >
              <span>{t("shipperCard.viewProfile")}</span>
              <ChevronRight size={13} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function formatMemberSince(iso: string, locale: string): string | null {
  try {
    const date = new Date(iso);
    const month = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", {
      month: "short",
    }).format(date);
    const year = date.getFullYear();
    return locale === "fr"
      ? `Membre depuis ${month} ${year}`
      : `Member since ${month} ${year}`;
  } catch {
    return null;
  }
}
