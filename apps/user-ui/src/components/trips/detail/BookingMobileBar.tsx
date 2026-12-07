"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Ban } from "lucide-react";
import { useRouter, Link } from "@/i18n/navigation";
import useUser from "@/hooks/useUser";
import BookingAuthGateModal from "./BookingAuthGateModal";
import type { PublicTrip } from "@/lib/public-trip.types";
import { getMinPriceCents, getPricePerKgCents, formatPrice } from "@/lib/public-trip.helpers";
import { relationDeBlocage, reservationProposable } from "@/lib/blocage-de-membre"; // D245 / BLO-07

type Props = {
  trip: PublicTrip;
};

export default function BookingMobileBar({ trip }: Props) {
  const t = useTranslations("tripDetail");
  const tBlocage = useTranslations("blocage"); // D245
  const locale = useLocale() as "fr" | "en";
  const router = useRouter();

  const perKgCents = getPricePerKgCents(trip);
  const minPriceCents = getMinPriceCents(trip);
  const formattedPrice = formatPrice(perKgCents ?? minPriceCents, trip.currencyCode, locale);

  const { user, isLoading: userLoading } = useUser();
  const [gateOpen, setGateOpen] = useState(false);

  /**
   * **D245 / BLO-07 — ET C'EST LE PIÈGE DE LA DOUBLE INTERFACE.**
   *
   * Cette barre et `BookingSummaryCard` sont deux arbres séparés, commutés par
   * la largeur. Une règle écrite dans un seul des deux ne protège que la
   * moitié des lecteurs — c'est le défaut D93 (`HeaderSkeleton` montait le CTA
   * mangue dans le tunnel de paiement pendant 27 jours parce que la règle
   * n'était écrite que dans la branche « réelle »).
   *
   * D'où la règle, et elle vient du module partagé, pas d'une copie : les deux
   * fichiers appellent `reservationProposable`, et une fiche vérifie qu'ils
   * l'appellent TOUS LES DEUX.
   */
  const relation = relationDeBlocage({ estSonProfil: false, bloqueParMoi: trip.blockedByMe ?? null });

  // A58 — même règle que la carte desktop : porte en feuille du bas.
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
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white px-4 py-3 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-950 lg:hidden">
      <div className="mx-auto flex max-w-md items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {perKgCents ? t("booking.perKg") : t("booking.startingFrom")}
          </div>
          <div className="text-xl font-black tabular-nums text-slate-900 dark:text-white">
            {formattedPrice}
            {perKgCents && <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">/kg</span>}
          </div>
        </div>
        {reservationProposable(relation) ? (
          <button
            type="button"
            onClick={handleReserve}
            className="flex-1 rounded-full bg-mango px-4 py-3 text-sm font-bold text-slate-950 transition-all active:scale-[0.99]"
          >
            {t("booking.reserve")}
          </button>
        ) : (
          /* La barre garde sa place : on remplace le CONTENU, pas la structure.
             Le détail des conséquences reste sur la page du membre — une barre
             de 56 px n'est pas l'endroit pour six lignes. */
          <div className="flex-1 text-right">
            <p className="flex items-center justify-end gap-1.5 text-[12px] font-semibold text-red-700 dark:text-red-300">
              <Ban size={12} />
              {tBlocage("etatBloque")}
            </p>
            {trip.tripper.publicSlug && (
              <Link
                href={`/u/${trip.tripper.publicSlug}`}
                className="text-[12px] font-semibold text-teal-700 dark:text-teal-400"
              >
                {tBlocage("debloquer")}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  </>
  );
}
