/**
 * BookingPickedUpDesktop.tsx
 * ==========================
 * Vue desktop PICKED_UP : le code est révélé.
 * Header + banner emerald + stepper (étape 3) + code card + partage +
 * photos pickup + tip · sidebar : suivi + Voyageur.
 */

"use client";

import DisputeInTransitLink from "../../shared/DisputeInTransitLink";

import { useTranslations } from "next-intl";
import type { Booking } from "@/components/booking/booking-tracker/booking-tracker.types";
import DealStepper, {
  type StepperStep,
} from "@/components/carrier/deal/shared/DealStepper";
import BookingAcceptedHeader from "../accepted/BookingAcceptedHeader";
import BookingCarrierCard from "../accepted/BookingCarrierCard";
import BookingCodeCard from "./BookingCodeCard";
import BookingPickedUpBanner from "./BookingPickedUpBanner";
import BookingPickupPhotos from "./BookingPickupPhotos";
import BookingShareCode from "./BookingShareCode";
import BookingTrackingSidebar from "./BookingTrackingSidebar";
import { conteneurDePage } from "@/lib/layout/largeur-de-page";

type Props = {
  booking: Booking;
  onCloseAction: () => void;
  onCodeRegeneratedAction: (newCode: string, regeneratedCount: number) => void;
};

export default function BookingPickedUpDesktop({
                                                 booking,
                                                 onCloseAction,
                                                 onCodeRegeneratedAction,
                                               }: Props) {
  const t = useTranslations("bookingTracker");

  const steps: StepperStep[] = [
    { id: "accepted", label: t("timeline.steps.accepted") },
    { id: "pickup", label: t("timeline.steps.pickup") },
    { id: "transport", label: t("timeline.steps.transport") },
    { id: "delivery", label: t("timeline.steps.delivery") },
    { id: "verification", label: t("timeline.steps.verification") },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className={conteneurDePage("pb-16 pt-4 sm:pt-6")}>
        <BookingAcceptedHeader
          booking={booking}
          onBackAction={onCloseAction}
          variant="desktop"
        />

        <div className="my-5">
          <BookingPickedUpBanner booking={booking} variant="inset" />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Main */}
          <div className="space-y-5">
            <header>
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                {t("pickedUp.h1")}
              </h2>
            </header>

            <DealStepper
              steps={steps}
              currentStep={3}
              title={t("timeline.title")}
            />

            <BookingCodeCard
              booking={booking}
              onCodeRegeneratedAction={onCodeRegeneratedAction}
            />

            <BookingShareCode booking={booking} />

            <BookingPickupPhotos booking={booking} />
          </div>

          {/* Sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-[88px] space-y-4">
              <BookingTrackingSidebar booking={booking} />
              <BookingCarrierCard booking={booking} compact />

              {/* D135 3A — « SIGNALER » A UNE PLACE, ET ELLE NE BOUGE PAS.
                  Le lien vivait en bas de la colonne principale ici, et dans
                  une carte de la colonne de droite à l'état livré : on ne
                  savait pas où le chercher. Il est désormais au même endroit
                  pendant toute la durée du suivi — dans la colonne, après le
                  Voyageur, loin de l'action principale mais toujours visible. */}
              <DisputeInTransitLink booking={booking} align="center" />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
