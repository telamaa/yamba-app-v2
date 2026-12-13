"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useBookingDraft } from "@/hooks/useBookingDraft";
import BookingExitDialog from "./BookingExitDialog";
import { useBookingExit } from "./useBookingExit";
// ANO-WEB-34 (recette 5.12) — le brouillon de départ dépend du TRAJET (poids 2 kg ou mémorisé, lieux pré-sélectionnés) : `buildInitialDraft` existait mais n'était jamais appelée.
import { buildInitialDraft } from "./booking.state";
import { useBookingCheckout } from "./useBookingCheckout";
import { canContinueStep, computeTotal, validateStep } from "./booking.config";
import type { Step, TripContext, ValidationErrors } from "./booking.types";
import BookingBottomSheet from "./BookingBottomSheet";
import BookingHeader from "./BookingHeader";
import BookingStepperMobile from "./BookingStepperMobile";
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
import { formatMoney } from "@/lib/pricing-example";
import { intlTagFor } from "@/lib/number-format";

const EMPTY_ERRORS: ValidationErrors = {};

type Props = {
  trip: TripContext;
  onCloseAction: () => void;
};

export default function BookingMobile({ trip, onCloseAction }: Props) {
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
  //
  // R41.7 — **et cette ligne manquait ici seule.** D82 l'avait écrite, avec son motif, sur
  // `BookingWizard` (le bureau) et pas sur ce jumeau — c'est-à-dire pas sur la mise en page
  // où les moyens à REDIRECTION servent le plus. On ne doublait pas l'argent (le serveur
  // refuse la seconde demande, `PAYMENT_ALREADY_USED`), on montrait un refus technique à
  // quelqu'un dont le paiement était en train de revenir. *Après avoir corrigé un écran,
  // greppe son jumeau* (D97) — et deux lignes voisines qui diffèrent sont soit une décision,
  // soit un bug (A224 lot 4).
  const isSubmitting = checkout.isSubmitting || checkout.isResuming;
  // ANO-WEB-40 (D71) : à l'étape 4, « Payer » attend l'autorisation de paiement — et reste grisé quand elle a été
  // refusée (plafond du compte neuf) : le bouton ne contredit plus l'encadré de refus.
  const ctaDisabled = isSubmitting || (step === 4 && !checkout.intent);

  const errors = useMemo<ValidationErrors>(() => {
    if (!showErrors) return EMPTY_ERRORS;
    return validateStep(step, draft, trip, isFr);
  }, [showErrors, step, draft, trip, isFr]);

  useEffect(() => {
    setShowErrors(false);
  }, [step]);

  const pricingParams = usePricingParams(); // D62 7A — valeurs du serveur, défauts du moteur en attendant
  const price = useMemo(() => computeTotal(draft, trip, pricingParams), [draft, trip, pricingParams]);

  const nextStep = () => {
    if (!canContinueStep(step, draft, trip, isFr)) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setStep((s) => (s < 4 ? ((s + 1) as Step) : s));
  };

  const prevStep = () => setStep((s) => (s > 1 ? ((s - 1) as Step) : s));

  const handleSubmit = checkout.submit;

  const subtitle = `${trip.originCity} → ${trip.destinationCity}`;

  const ctaLabel =
    step === 4
      ? t("pay", { amount: formatPrice(price.total, locale) })
      : step === 3
        ? t("goToPayment")
        : t("continue");

  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-slate-950">
      {/* D164 1A — UNE seule sortie dans l'en-tête. Le retour d'étape est dans la barre
          basse (`showBackButton`), et la flèche qui portait « Retour » appelait en réalité
          la sortie du tunnel. */}
      <BookingHeader subtitle={subtitle} onCloseAction={exit.requestExit} />
      <BookingExitDialog {...exit.dialog} />

      <BookingStepperMobile current={step} />

      <div className="flex-1 overflow-y-auto pb-40">{/* pb-40 : la barre basse (total + CTA) recouvre ~150 px — le dernier bloc doit rester atteignable */}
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

      <BookingBottomSheet
        trip={trip}
        draft={draft}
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
  );
}

/** D123 — la règle vit dans `lib/pricing-example.ts` ; ceci n'en est que le raccourci local. */
function formatPrice(amount: number, locale: string): string {
  return formatMoney(amount, intlTagFor(locale));
}
