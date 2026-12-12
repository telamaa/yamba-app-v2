"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Lock, Shield, Leaf, Ban } from "lucide-react";
import { useRouter, Link } from "@/i18n/navigation";
import useUser from "@/hooks/useUser";
import BookingAuthGateModal from "./BookingAuthGateModal";
import type { PublicTrip } from "@/lib/public-trip.types";
import {
  getMinPriceCents,
  getPricePerKgCents,
  formatPrice,
  calculateCO2SavedKg,
} from "@/lib/public-trip.helpers";
import { roundToTenth } from "@/lib/number-format";
import { BILLING_FLOOR_KG, estimateShipperTotalCents } from "@/lib/pricing-example";
import { relationDeBlocage, reservationProposable } from "@/lib/blocage-de-membre"; // D245 / BLO-07

type Props = {
  trip: PublicTrip;
  weightKg?: number | null;
};

export default function BookingSummaryCard({ trip, weightKg = null }: Props) {
  const t = useTranslations("tripDetail");
  const tBlocage = useTranslations("blocage"); // D245
  const locale = useLocale() as "fr" | "en";
  const router = useRouter();

  // D13 — PER_KG prime sur le legacy
  const perKgCents = getPricePerKgCents(trip);
  const minPriceCents = getMinPriceCents(trip);
  const formattedPrice = formatPrice(perKgCents ?? minPriceCents, trip.currencyCode, locale);
  const co2Saved = calculateCO2SavedKg(trip);

  const { user, isLoading: userLoading } = useUser();
  const [gateOpen, setGateOpen] = useState(false);

  /**
   * D245 — le serveur tranche, la page reflète : *le front ne décide d'aucune
   * limite, il reflète ce que l'API sert* (règle du dépôt). `estSonProfil` est
   * `false` ici : un Voyageur n'arrive pas sur cette carte pour son propre
   * trajet (le serveur sert alors un autre parcours), et `blockedByMe` ne peut
   * de toute façon pas être vrai sur soi-même.
   */
  const relation = relationDeBlocage({ estSonProfil: false, bloqueParMoi: trip.blockedByMe ?? null });

  // A58 — visiteur non connecté : la porte s'ouvre ICI, au-dessus du trajet.
  // Utilisateur inconnu (chargement) : on laisse la page /book trancher.
  const handleReserve = () => {
    if (!user && !userLoading) {
      setGateOpen(true);
      return;
    }
    router.push(`/trips/${trip.id}/book`);
  };

  return (
    <>
    <BookingAuthGateModal open={gateOpen} tripId={trip.id} onCloseAction={() => setGateOpen(false)} />
    <div
      className="
        overflow-hidden rounded-2xl border border-slate-200 bg-white
        shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06),0_2px_8px_-2px_rgba(0,0,0,0.04)]
        transition-shadow duration-300
        hover:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.08),0_4px_12px_-2px_rgba(0,0,0,0.06)]
        dark:border-slate-800 dark:bg-slate-950
        dark:shadow-[0_4px_24px_-4px_rgba(0,0,0,0.4),0_2px_8px_-2px_rgba(0,0,0,0.3)]
        dark:hover:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.5),0_4px_12px_-2px_rgba(0,0,0,0.4)]
      "
    >
      {/* Prix */}
      <div className="px-5 pt-5 pb-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {perKgCents ? t("booking.perKg") : t("booking.startingFrom")}
        </div>
        <div className="mt-1 text-2xl font-black tabular-nums leading-none text-slate-900 dark:text-white">
          {formattedPrice}
          {perKgCents && (
            <span className="text-base font-semibold text-slate-500 dark:text-slate-400">/kg</span>
          )}
        </div>
        <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {perKgCents
            ? typeof trip.remainingKg === "number"
              ? t("booking.perKgHint", { kg: trip.remainingKg })
              : t("booking.perKgHintNoCap")
            : t("booking.priceHint")}
        </div>
        {perKgCents && (
          <div className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            {t("booking.example", {
              kg: weightKg ?? 2,
              price: formatPrice(estimateShipperTotalCents(perKgCents, weightKg ?? 2).totalCents, trip.currencyCode, locale),
            })}
            <div className="mt-0.5 font-normal text-slate-500 dark:text-slate-400">
              {t("booking.lightParcel", { kg: BILLING_FLOOR_KG })}
            </div>
          </div>
        )}
      </div>

      {/* CTA */}
      <div className="px-5 pb-4">
        {/* **D245 / BLO-07 — LA PAGE RESTE LISIBLE, LE GESTE DISPARAÎT.**

            Le serveur répondrait 409 `BLOCKED` au paiement : *un parcours qui
            s'ouvre pour être refusé au bout est pire qu'un parcours fermé, il
            fait travailler avant de dire non* (D148 1C).

            Et le geste n'est pas simplement absent — il DIT pourquoi et mène
            là où on peut le défaire (*un geste retiré sans un mot se
            cherche*, D104). La page du trajet, elle, ne cache rien : la
            masquer mentirait sur son existence et casserait un lien partagé
            sans raison dicible. */}
        {reservationProposable(relation) ? (
          <button
            type="button"
            onClick={handleReserve}
            className="w-full rounded-full bg-mango px-4 py-2.5 text-sm font-bold text-slate-950 shadow-sm transition-all hover:bg-mango-hover active:scale-[0.99]"
          >
            {t("booking.reserve")}
          </button>
        ) : (
          <div className="rounded-xl border border-red-200 bg-red-50/60 p-3 dark:border-red-500/30 dark:bg-red-500/10">
            <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-red-800 dark:text-red-300">
              <Ban size={13} />
              {tBlocage("etatBloque")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-red-700/90 dark:text-red-200/80">
              {tBlocage("reservationRetiree")}
            </p>
            {trip.tripper.publicSlug && (
              <Link
                href={`/u/${trip.tripper.publicSlug}`}
                className="mt-2 inline-block text-[12px] font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400"
              >
                {tBlocage("debloquer")}
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Trust strip */}
      <div className="space-y-2 border-t border-slate-100 px-5 py-3 dark:border-slate-800">
        <div className="flex items-start gap-2 text-xs leading-snug text-slate-600 dark:text-slate-400">
          <Lock size={11} className="mt-0.5 shrink-0 text-slate-500 dark:text-slate-400" />
          <span>
            {t("booking.trust.noCharge", { firstName: trip.tripper.firstName })}
          </span>
        </div>
        <div className="flex items-start gap-2 text-xs leading-snug text-slate-600 dark:text-slate-400">
          <Shield size={11} className="mt-0.5 shrink-0 text-slate-500 dark:text-slate-400" />
          <span>{t("booking.trust.protection")}</span>
        </div>
        {co2Saved != null && co2Saved > 0 && (
          <div className="flex items-start gap-2 text-xs leading-snug text-slate-600 dark:text-slate-400">
            <Leaf
              size={11}
              className="mt-0.5 shrink-0 text-green-600 dark:text-green-500"
            />
            <span>
              {t("booking.trust.co2", { kg: roundToTenth(co2Saved) })}
            </span>
          </div>
        )}
      </div>
    </div>
  </>
  );
}
