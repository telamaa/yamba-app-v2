/**
 * DealAcceptedRecap.tsx
 * =====================
 * Bloc unifié "Détails du Deal" — 4 rows compactes avec icônes :
 *  1. Expéditeur (avatar + nom + rating)
 *  2. Contenu déclaré (catégorie + photos miniatures)
 *  3. Pickup (lieu choisi par l'expéditeur)
 *  4. Livraison (destinataire + ville + note téléphone)
 *
 * Source de vérité : DealRequest. S'adapte automatiquement aux breakpoints.
 */

"use client";

import { Home, MapPin, Package, User } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { DealRequest } from "@/components/carrier/deal/deal.types";
import PhotoThumbs from "@/components/shared/photos/PhotoThumbs";
import { formatRating, intlTagFor } from "@/lib/number-format";

type Props = {
  deal: DealRequest;
};

export default function DealAcceptedRecap({ deal }: Props) {
  const t = useTranslations("carrierDealAccepted");
  const tBooking = useTranslations("booking");
  const locale = useLocale();

  const shipperFirstName = deal.shipper.firstName;
  // Stats absentes de l'API réelle (BookingCounterpart) — masquées alors.
  const ratingFormatted =
    deal.shipper.rating != null ? formatRating(deal.shipper.rating, intlTagFor(locale)) : undefined;
  const shipmentCount = deal.shipper.shipmentCount;
  const isVerified = deal.shipper.isVerified;
  const hasShipperSub = ratingFormatted != null || shipmentCount != null || isVerified;

  return (
    <section className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-950 sm:rounded-2xl sm:px-5 sm:py-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:text-xs">
        {t("recap.title")}
      </h3>

      <RecapRow
        icon={<User size={14} aria-hidden="true" />}
        label={t("recap.shipperLabel")}
        value={`${deal.shipper.firstName} ${deal.shipper.lastInitial}.`}
        sub={
          hasShipperSub ? (
            <span>
              {ratingFormatted != null && `⭐ ${ratingFormatted}`}
              {ratingFormatted != null && shipmentCount != null && " · "}
              {shipmentCount != null &&
                (shipmentCount === 1 ? `${shipmentCount} envoi` : `${shipmentCount} envois`)}
              {/* R41.15 — chaîne codée en dur en français, comme sa jumelle de
                  `BookingCarrierCard`. Le badge Expéditeur reste par ailleurs
                  DORMANT : `shipper.isVerified` n'est pas servi par l'API (dégradation
                  assumée et documentée dans `deal.adapter.ts`, en attente de B5). */}
              {isVerified && ` · ${t("shipper.verified")}`}
            </span>
          ) : undefined
        }
      />

      <RecapRow
        icon={<Package size={14} aria-hidden="true" />}
        label={t("recap.parcelLabel")}
        value={t("recap.parcelSummary", {
          category: tBooking(`categories.${deal.parcel.category}`),
          weight: formatNumber(deal.parcel.weightKg, locale),
          value: formatNumber(deal.parcel.declaredValueEur, locale),
        })}
        sub={deal.parcel.description}
        extra={
          deal.parcel.photos.length > 0 ? (
            <PhotoThumbs photos={deal.parcel.photos} tone="violet" size="md" max={3} className="mt-2" />
          ) : null
        }
      />

      <RecapRow
        icon={<MapPin size={14} aria-hidden="true" />}
        label={t("recap.pickupLabel", { shipperFirstName })}
        value={deal.pickupLocation.name}
        sub={deal.pickupLocation.detail || deal.pickupLocation.flexibilityNote}
      />

      {/* ANO-WEB-42 : la ville n'est pas répétée quand le lieu la porte déjà (« Hall d'arrivée · Brazzaville ») */}
      <RecapRow
        icon={<Home size={14} aria-hidden="true" />}
        label={t("recap.deliveryLabel")}
        value={deal.deliveryLocation.name.includes(deal.deliveryLocation.city) ? deal.deliveryLocation.name : `${deal.deliveryLocation.name} · ${deal.deliveryLocation.city}`}
        sub={t("recap.deliveryRecipientNote")}
        isLast
      />
    </section>
  );
}

function RecapRow({
                    icon,
                    label,
                    value,
                    sub,
                    extra,
                    isLast = false,
                  }: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  extra?: ReactNode;
  isLast?: boolean;
}) {
  return (
    <div
      className={`flex items-start gap-3 py-2.5 sm:py-3 ${
        isLast ? "" : "border-b border-slate-100 dark:border-slate-800"
      }`}
    >
      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:text-xs">
          {label}
        </div>
        <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white sm:text-intertitre">
          {value}
        </div>
        {sub && (
          <div className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400 sm:text-corps">
            {sub}
          </div>
        )}
        {extra}
      </div>
    </div>
  );
}

function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  }).format(value);
}
