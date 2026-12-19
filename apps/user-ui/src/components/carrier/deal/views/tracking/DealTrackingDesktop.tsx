/**
 * DealTrackingDesktop.tsx
 * =======================
 * Vue desktop tracking : format page (comme /bookings) —
 * back + H1 + banner teal · gauche = spotlight + timeline + Marie + signaler ·
 * sidebar = paiement + colis + expéditrice.
 */

"use client";

import { AlertTriangle, ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DealTrackingViewProps } from "./DealTrackingClient";
import TrackingBanner from "./TrackingBanner";
import TrackingRecipientCard from "./TrackingRecipientCard";
import {
  TrackingParcelCard,
  TrackingPaymentCard,
  TrackingShipperCard,
} from "./TrackingSidebarCards";
import TrackingSpotlight from "./TrackingSpotlight";
import TrackingTimeline from "./TrackingTimeline";
import { conteneurDePage } from "@/lib/layout/largeur-de-page";
import { HAUTEUR_DE_CIBLE } from "@/lib/boutons/cible-tactile";

import { Link } from "@/i18n/navigation";
export default function DealTrackingDesktop(props: DealTrackingViewProps) {
  const t = useTranslations("carrierDealTracking");
  // R43.4 — les mots du journal, les MÊMES que ceux du téléphone.
  const tParcours = useTranslations("parcours");
  const { deal } = props;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className={conteneurDePage("pb-16 pt-4 sm:pt-6")}>
        <button
          type="button"
          onClick={props.onBackAction}
          className={`${HAUTEUR_DE_CIBLE} mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white`}
        >
          <ArrowLeft size={14} />
          {t("back")}
        </button>
        <h1 className="text-grandTitre font-semibold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {t("subtitle", {
            shipperFirstName: deal.shipper.firstName,
            originCity: deal.trip.originCity,
            destinationCity: deal.trip.destinationCity,
          })}
        </p>

        <div className="my-5">
          <TrackingBanner deal={deal} variant="inset" />
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Main */}
          <div className="space-y-5">
            <TrackingSpotlight
              deal={deal}
              confirmedEvents={props.confirmedEvents}
              onEventConfirmedAction={props.onEventConfirmedAction}
          onEventCommittedAction={props.onEventCommittedAction}
              onDeliverAction={props.onDeliverAction}
            />

            <TrackingTimeline
              deal={deal}
              confirmedEvents={props.confirmedEvents}
            />

            {/* R43.4 — **le journal de bout en bout vit sur SA page**, et le lien
                part d'ici : cette vue est le carrefour du deal. L'écran de
                REMISE, lui, n'en reçoit aucun — *on ne met pas une porte dans un
                couloir qu'on demande de terminer* (D242). Le téléphone place le
                sien exactement de même. */}
            <Link
              href={`/carrier/deals/${deal.id}/suivi`}
              className="inline-flex items-center gap-1 text-corps font-semibold text-mango-on-tint hover:underline dark:text-mango-on-dark"
            >
              {tParcours("titre")}
            </Link>

            {deal.recipient && (
              <TrackingRecipientCard recipient={deal.recipient} />
            )}

            <button
              type="button"
              onClick={() => console.info("[tracking] report issue")}
              className={`${HAUTEUR_DE_CIBLE} inline-flex items-center gap-1.5 text-corps font-semibold text-slate-500 transition-colors hover:text-red-700 dark:text-slate-400 dark:hover:text-red-400`}
            >
              <AlertTriangle size={13} aria-hidden="true" />
              {t("report")}
            </button>
          </div>

          {/* Sidebar */}
          <aside className="hidden md:block">
            <div className="sticky top-[88px] space-y-4">
              <TrackingPaymentCard deal={deal} />
              <TrackingParcelCard deal={deal} />
              <TrackingShipperCard deal={deal} />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
