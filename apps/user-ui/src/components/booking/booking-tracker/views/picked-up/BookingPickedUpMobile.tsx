/**
 * BookingPickedUpMobile.tsx
 * =========================
 * Vue mobile PICKED_UP : header sticky 56px, banner flush, code card,
 * partage, photos, suivi inline, tip. Pas de bottom-bar (pas d'action urgente).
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

type Props = {
  booking: Booking;
  onCloseAction: () => void;
  onCodeRegeneratedAction: (newCode: string, regeneratedCount: number) => void;
};

export default function BookingPickedUpMobile({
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
    { id: "verification", label: t("timeline.steps.verificationShort") },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-slate-950">
      <BookingAcceptedHeader
        booking={booking}
        onBackAction={onCloseAction}
        variant="mobile"
      />

      <BookingPickedUpBanner booking={booking} variant="flush" />

      <div className="flex-1 space-y-4 px-4 pb-8 pt-4">
        <header>
          <h2 className="text-titreDEcran font-black tracking-tight text-slate-900 dark:text-white">
            {t("pickedUp.h1Short")}
          </h2>
        </header>

        <BookingCodeCard
          booking={booking}
          onCodeRegeneratedAction={onCodeRegeneratedAction}
          compact
        />

        <BookingShareCode booking={booking} compact />

        <DealStepper
          steps={steps}
          currentStep={3}
          title={t("timeline.titleShort")}
          compact
        />

        <BookingPickupPhotos booking={booking} compact />

        <BookingTrackingSidebar booking={booking} />

        <BookingCarrierCard booking={booking} compact />

        {/* B4-PR2 (A72) : « non livré » — 48 h après le départ. */}
        <DisputeInTransitLink booking={booking} align="center" />
      </div>
    </div>
  );
}
