/**
 * BookingBottomSheet.tsx
 * ======================
 * Mobile sticky bottom sheet with detail disclosure + CTAs.
 */

"use client";

import { ArrowRight, ChevronDown, ChevronUp, Lock, Star } from "lucide-react";
import { NOTATION } from "@/lib/charte-de-couleurs";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { MANGO, DEGRADE_DE_L_AVATAR } from "@/lib/charte-de-couleurs";
import type { Draft, PriceBreakdown, Step, TripContext } from "./booking.types";
import { formatRating, intlTagFor } from "@/lib/number-format";
import { formatMoney } from "@/lib/pricing-example";
import { HAUTEUR_DE_CIBLE } from "@/lib/boutons/cible-tactile";

type Props = {
  trip: TripContext;
  draft: Draft;
  price: PriceBreakdown;
  currentStep: Step;

  ctaPrimaryLabel: string;
  ctaPrimaryDisabled?: boolean;
  ctaIsLock?: boolean;
  onCtaPrimaryAction: () => void;
  showBackButton: boolean;
  onBackAction?: () => void;
};

export default function BookingBottomSheet({
                                             trip,
                                             draft,
                                             price,
                                             currentStep,
                                             ctaPrimaryLabel,
                                             ctaPrimaryDisabled,
                                             ctaIsLock,
                                             onCtaPrimaryAction,
                                             showBackButton,
                                             onBackAction,
                                           }: Props) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);
  const initials =
    `${trip.carrier.firstName[0] ?? ""}${trip.carrier.lastInitial}`.toUpperCase();

  return (
    <div
      className="sticky bottom-0 left-0 right-0 z-10 border-t border-slate-200 bg-white shadow-[0_-2px_8px_rgba(0,0,0,0.04)] dark:border-slate-700 dark:bg-slate-950"
      style={{ borderTopLeftRadius: 14, borderTopRightRadius: 14 }}
    >
      <div
        className="mx-auto my-2 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600"
        aria-hidden="true"
      />

      <div className="px-4 pb-3 pt-1">
        <div className="mb-2.5 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t("summary.totalLabel")}
            </div>
            <div className="text-lg font-medium">
              {/* ANO-WEB-37 — devis indisponible : l'indice, jamais « 0 € » */}
              {price.quote === null && price.quoteError ? (
                <span className="text-xs font-normal text-amber-700 dark:text-mango-on-dark">{t(`summary.quoteHint.${price.quoteError}`)}</span>
              ) : (
                formatPrice(price.total, locale)
              )}
            </div>
            {/* La phrase qui porte tout le modèle n'existait que dans la colonne
                desktop : sur téléphone, le total s'affichait sans dire QUAND il
                serait débité (revue UX 17/10). */}
            {price.quote !== null && (
              <div className="mt-0.5 text-xs leading-tight text-slate-500 dark:text-slate-400">
                {t("summary.totalNote")}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`${HAUTEUR_DE_CIBLE} flex items-center gap-1 text-xs`}
            style={{ color: "#185FA5" }}
            aria-expanded={expanded}
          >
            <span>{expanded ? t("summary.hide") : t("summary.detail")}</span>
            {expanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>

        <div
          className={[
            "overflow-hidden transition-[max-height,opacity] duration-300 ease-out",
            expanded ? "mb-3 max-h-96 opacity-100" : "max-h-0 opacity-0",
          ].join(" ")}
        >
          <div className="mb-3 flex items-center gap-2.5 border-b border-slate-200 pb-2.5 dark:border-slate-700">
            <div
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-medium text-white"
              style={{ background: DEGRADE_DE_L_AVATAR }}
            >
              {initials}
            </div>
            <div className="flex-1">
              <div className="text-xs font-medium">
                {trip.carrier.firstName} {trip.carrier.lastInitial}.
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Star size={10} fill={NOTATION.etoile} stroke={NOTATION.etoile} />
                <span>
                  {trip.carrier.dealCount > 0
                    ? `${formatRating(trip.carrier.rating, intlTagFor(locale))} · ${t("summary.deals", { count: trip.carrier.dealCount })}`
                    : t("summary.newTripper")} ·{" "}
                  {trip.originCity} → {trip.destinationCity}
                </span>
              </div>
            </div>
          </div>
          {price.quote === null && price.quoteError ? null : (<>
          <PriceRow
            label={
              price.quote?.pricingModel === "PER_KG"
                ? t("summary.transportDetail", {
                    kg: price.quote.billableWeightKg ?? 0,
                    rate: formatPrice((price.quote.pricePerKgCents ?? 0) / 100, locale),
                    size: price.quote.sizeClass ?? "",
                  }) + (price.quote.familySurchargePct > 0 ? ` · +${price.quote.familySurchargePct} %` : "")
                : t("summary.transport")
            }
            amount={price.transport}
            locale={locale}
          />
          {price.quote === null && price.quoteError && (
            <div className="mb-1 rounded-md bg-mango-tint px-2.5 py-1.5 text-badge text-amber-700 dark:bg-mango/10 dark:text-mango-on-dark">
              {t(`summary.quoteHint.${price.quoteError}`)}
            </div>
          )}
          {/* D81 — on ne dit plus « minimum appliqué » sans dire LEQUEL : le
              plancher du trajet et le minimum de la taille ne se corrigent pas
              de la même façon (baisser le poids, ou changer de taille). */}
          {price.quote && price.quote.billableReason && price.quote.billableReason !== "ACTUAL" && (
            <div className="-mt-0.5 mb-1 text-xs text-slate-500 dark:text-slate-400">
              {price.quote.billableReason === "SIZE_MIN"
                ? t("summary.billableSizeMin", { size: price.quote.sizeClass ?? "", kg: price.quote.billableWeightKg ?? 0 })
                : t("summary.billableFloor", { kg: price.quote.billableWeightKg ?? 0 })}
            </div>
          )}
          <PriceRow
            label={t("summary.serviceYamba")}
            amount={price.serviceFee}
            locale={locale}
          />
          {price.insurance > 0 && (
            <PriceRow
              label={t("summary.insurance500")}
              amount={price.insurance}
              locale={locale}
            />
          )}
          </>)}
          {currentStep < 4 && (
            <div className="mt-2 border-t border-slate-200 pt-2 dark:border-slate-700">
              {/* Un champ vide ne produit PAS de ligne : « Colis · 2 kg · — € » se lisait
                  comme un prix, juste sous le total (revue UX 17/10). */}
              {draft.weightKg && (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {t("summary.parcel")} · {draft.weightKg} kg
                  {draft.declaredValueEur ? ` · ${formatMoney(Number(draft.declaredValueEur), intlTagFor(locale))}` : ""}
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onCtaPrimaryAction}
          disabled={ctaPrimaryDisabled}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg py-3.5 text-intertitre font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: ctaPrimaryDisabled ? "#A8A8A2" : MANGO.repos }}
        >
          {ctaIsLock && <Lock size={14} />}
          <span>{ctaPrimaryLabel}</span>
          {!ctaIsLock && <ArrowRight size={16} />}
        </button>
        {showBackButton && onBackAction && (
          <button
            type="button"
            onClick={onBackAction}
            className="mt-1 w-full p-2 text-center text-corps text-slate-500 dark:text-slate-400"
          >
            {t("previousStep")}
          </button>
        )}
      </div>
    </div>
  );
}

function PriceRow({
                    label,
                    amount,
                    locale,
                  }: {
  label: string;
  amount: number;
  locale: string;
}) {
  return (
    <div className="flex justify-between py-1 text-xs text-slate-500 dark:text-slate-400">
      <span>{label}</span>
      <span>{formatPrice(amount, locale)}</span>
    </div>
  );
}

/** D123 — la règle vit dans `lib/pricing-example.ts` ; ceci n'en est que le raccourci local. */
function formatPrice(amount: number, locale: string): string {
  return formatMoney(amount, intlTagFor(locale));
}
