"use client";

import { ArrowLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useBookingDraft } from "@/hooks/useBookingDraft";
import BookingExitDialog from "./BookingExitDialog";
import { useBookingExit } from "./useBookingExit";
// ANO-WEB-34 (recette 5.12) — le brouillon de départ dépend du TRAJET (poids 2 kg ou mémorisé, lieux pré-sélectionnés) : `buildInitialDraft` existait mais n'était jamais appelée.
import { buildInitialDraft } from "./booking.state";
import { useBookingCheckout } from "./useBookingCheckout";
import {
  canContinueStep,
  computeTotal,
  getFirstAcceptedCategory,
  validateStep,
} from "./booking.config";
import type { Step, TripContext, ValidationErrors } from "./booking.types";
import BookingStepperDesktop from "./BookingStepperDesktop";
import BookingSummarySidebar from "./BookingSummarySidebar";
import StepCharter from "./steps/StepCharter";
import StepParcel from "./steps/StepParcel";
import dynamic from "next/dynamic";
// Stripe (react-stripe-js + stripe-js) ne sert qu'à l'étape 4 : chargé à la
// demande → le bundle de l'étape 1 n'embarque pas Stripe.
const StepPayment = dynamic(() => import("./steps/StepPayment"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[240px] items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-mango" />
    </div>
  ),
});
import StepRecipient from "./steps/StepRecipient";
import { usePricingParams } from "@/hooks/usePricingParams";
import { track } from "@/lib/analytics";
import { conteneurDePage } from "@/lib/layout/largeur-de-page";
import { formatMoney } from "@/lib/pricing-example";
import { intlTagFor } from "@/lib/number-format";
import { HAUTEUR_DE_CIBLE } from "@/lib/boutons/cible-tactile";

const EMPTY_ERRORS: ValidationErrors = {};

type Props = {
  trip: TripContext;
  onCloseAction: () => void;
};

export default function BookingWizard({ trip, onCloseAction }: Props) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const isFr = locale === "fr";

  const initialDraft = useMemo(() => buildInitialDraft(trip), [trip]);
  const { draft, setDraft, step, setStep, clear } = useBookingDraft(initialDraft, trip.tripId);
  const exit = useBookingExit({
    trip,
    draft,
    initialDraft,
    clearAction: clear,
    onCloseAction,
  });
  const [showErrors, setShowErrors] = useState(false);
  const checkout = useBookingCheckout({ draft, trip, step, clear });
  // D82 7A — une reprise de redirection occupe l'écran exactement comme un envoi : le bouton
  // reste inerte et l'attente se voit, sinon la page paraît morte au retour de Klarna.
  const isSubmitting = checkout.isSubmitting || checkout.isResuming;
  // ANO-WEB-40 (D71) : à l'étape 4, « Payer » attend l'autorisation de paiement — et reste grisé quand elle a été
  // refusée (plafond du compte neuf) : le bouton ne contredit plus l'encadré de refus.
  const ctaDisabled = isSubmitting || (step === 4 && !checkout.intent);

  // Normalize category if not accepted by this trip
  useEffect(() => {
    if (!trip.acceptedCategories.includes(draft.category)) {
      setDraft((prev) => ({ ...prev, category: getFirstAcceptedCategory(trip) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip.tripId]);

  const errors = useMemo<ValidationErrors>(() => {
    if (!showErrors) return EMPTY_ERRORS;
    return validateStep(step, draft, trip, isFr);
  }, [showErrors, step, draft, trip, isFr]);

  useEffect(() => {
    setShowErrors(false);
    void track("booking_step_viewed", { step, tripId: trip.tripId }); // D66 3A
  }, [step, trip.tripId]);

  const pricingParams = usePricingParams(); // D62 7A — valeurs du serveur, défauts du moteur en attendant
  const price = useMemo(() => computeTotal(draft, trip, pricingParams), [draft, trip, pricingParams]);

  const goToStep = (target: Step) => {
    setShowErrors(false);
    setStep(target);
  };

  const nextStep = () => {
    if (!canContinueStep(step, draft, trip, isFr)) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setStep((s) => (s < 4 ? ((s + 1) as Step) : s));
  };

  const prevStep = () => {
    setStep((s) => (s > 1 ? ((s - 1) as Step) : s));
  };

  const handleSubmit = checkout.submit;

  const ctaLabel =
    step === 4
      ? t("pay", { amount: formatPrice(price.total, locale) })
      : step === 3
        ? t("goToPayment")
        : t("continue");

  return (
    <div className={conteneurDePage("pb-16 pt-4 sm:pt-6")}>
      <BookingExitDialog {...exit.dialog} />
      {/* Back link */}
      <button
        type="button"
        onClick={exit.requestExit}
        className={`${HAUTEUR_DE_CIBLE} mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white`}
      >
        <ArrowLeft size={14} />
        {t("backToTrip")}
      </button>

      {/* Titre + stepper sur UNE ligne (gain vertical : le formulaire remonte) */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="min-w-0">
          {/* Le trajet était écrit TROIS fois à l'écran (ici, dans la carte
              « Trajet sélectionné » et dans le détail du prix) — la carte le dit
              en entier, cette ligne ne faisait que répéter (revue UX 17/10). */}
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            {t("title")}
          </h1>
        </div>
        <div className="min-w-0 flex-1 lg:max-w-2xl">
          <BookingStepperDesktop current={step} onStepClickAction={goToStep} />
        </div>
      </header>

      {/* Body: 2 cols */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06),0_2px_8px_-2px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-slate-950 sm:p-7">
          {step === 1 && (
            <StepParcel
              trip={trip}
              draft={draft}
              setDraftAction={setDraft}
              errors={errors}
            />
          )}
          {step === 2 && (
            <StepRecipient
              trip={trip}
              draft={draft}
              setDraftAction={setDraft}
              errors={errors}
            />
          )}
          {step === 3 && (
            <StepCharter
              draft={draft}
              setDraftAction={setDraft}
              errors={errors}
            />
          )}
          {step === 4 && (
            <StepPayment
              price={price}
              intent={checkout.intent}
              intentLoading={checkout.intentLoading}
              intentError={checkout.intentError}
              onRetryAction={checkout.refreshIntent}
              registerConfirmAction={checkout.registerConfirm}
            />
          )}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-[88px]">
            <BookingSummarySidebar
              trip={trip}
              draft={draft}
              setDraftAction={setDraft}
              price={price}
              currentStep={step}
              ctaPrimaryLabel={ctaLabel}
              ctaPrimaryDisabled={ctaDisabled}
              ctaIsLock={step === 4}
              onCtaPrimaryAction={step < 4 ? nextStep : handleSubmit}
              showBackButton={step > 1}
              onBackAction={prevStep}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

/** D123 — la règle vit dans `lib/pricing-example.ts` ; ceci n'en est que le raccourci local. */
function formatPrice(amount: number, locale: string): string {
  return formatMoney(amount, intlTagFor(locale));
}
