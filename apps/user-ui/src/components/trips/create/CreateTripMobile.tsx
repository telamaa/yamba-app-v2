"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X, ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { useUiPreferences } from "@/components/providers/UiPreferencesProvider";
import { messageDuRefus } from "@/lib/api/refus-de-l-api";
import { usePersistedFormState } from "@/hooks/usePersistedFormState";
import { useCreateTrip, useUpdateTrip } from "@/hooks/useTrip";
import { useEditTrip } from "@/hooks/useEditTrip";
import { setFlashToast } from "@/lib/flash-toast";
import type { Draft, Step } from "./create-trip.types";
import { initialDraft } from "./create-trip.state";
import { useTranslations } from "next-intl";
import { intlTagFor } from "@/lib/number-format";
import { buildCreateTripCopy } from "./create-trip.copy";
import {
  canContinueStep,
  validateStep1,
  validateStep2,
  type ValidationErrors,
} from "./create-trip.config";
import { ErrorSummary } from "./TripFormUi";
import { preparerLeRetour, retourPossible } from "@/lib/trips/retour-de-trajet";
import TripLiveSummary from "./TripLiveSummary";
import { TripPublishedPanel } from "./TripPublishedPanel";
import StepTrip from "./steps/StepTrip";
import StepConditions from "./steps/StepConditions";
import StepReview from "./steps/StepReview";
import MobileBottomBar from "./mobile/MobileBottomBar";
import useUser from "@/hooks/useUser";
import { MANGO } from "@/lib/charte-de-couleurs";
import { REPLIS } from "@/lib/revenir";
import { useRevenir } from "@/hooks/useRevenir";

const EMPTY_ERRORS: ValidationErrors = {};

// IMPORTANT: doit rester identique à CreateTripWizard.tsx (même clé sessionStorage).
//   v1 → initial
//   v2 → ajout pickupLocations/deliveryLocations, suppression handoff/pickup moments
// v3 : moteur PER_KG (PR-B) — les brouillons v2 (catégories legacy) sont abandonnés
const DRAFT_VERSION = 3;

export default function CreateTripMobile() {
  const { lang } = useUiPreferences();
  const router = useRouter();
  const revenir = useRevenir(REPLIS.creationDeTrajet);

  const isFr = lang === "fr";
  // R72 ③ — les libellés viennent des dictionnaires `messages/{fr,en}/createTrip.json`,
  // plus d'un ternaire `isFr`. L'objet `copy` garde EXACTEMENT la même forme : les dix
  // composants qui le reçoivent en prop ne changent pas d'une ligne.
  const t = useTranslations("createTrip");
  const copy = useMemo(() => buildCreateTripCopy(t, intlTagFor(lang)), [t, lang]);

  const [step, setStep] = useState<Step>(1);

  // ── Persistance automatique du draft (partagée avec le desktop via la même clé) ──
  // Résout le bug du reset au changement de viewport desktop↔mobile.
  const [draft, setDraft, clearDraft] = usePersistedFormState<Draft>(
    "create-trip-wizard",
    initialDraft,
    {
      exclude: ["tripDocuments"] as (keyof Draft)[],
      version: DRAFT_VERSION,
    }
  );

  /** D111 — même fin que le grand formulaire : le retour, préparé avant
   *  l'effacement du brouillon, et plus aucune redirection automatique. */
  /** D229 — la route publiée accompagne le retour : le panneau de fin la TRACE. */
  const [publie, setPublie] = useState<
    { retour: Draft | null; route: { from: string; to: string } | null } | null
  >(null);

  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [showExitGuard, setShowExitGuard] = useState(false);
  const [shakeFields, setShakeFields] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const { user } = useUser();

  // ── API ──
  const createTrip = useCreateTrip();
  const updateTrip = useUpdateTrip();
  const isPublishing = createTrip.isPending || updateTrip.isPending;

  // ── Edit mode ──
  const { editTripId, isEditMode, editDraft, isLoadingEdit } = useEditTrip();

  useEffect(() => {
    if (editDraft) setDraft(editDraft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editDraft]);

  // ── Validation ──
  const errors = useMemo<ValidationErrors>(() => {
    if (!showErrors) return EMPTY_ERRORS;
    if (step === 1) return validateStep1(draft, isFr);
    if (step === 2) return validateStep2(draft, isFr);
    return EMPTY_ERRORS;
  }, [showErrors, step, draft, isFr]);

  useEffect(() => {
    setShowErrors(false);
  }, [step]);

  // ── Scroll to top on step change ──
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  // ── Completion % for progress bar ──
  const completionPercent = useMemo(() => {
    if (step === 1) {
      let filled = 0;
      let total = 5;
      if (draft.transportMode) filled++;
      if (draft.from) filled++;
      if (draft.to) filled++;
      if (draft.departureDate) filled++;
      if (draft.arrivalDate) filled++;
      if (draft.transportMode === "plane") { total++; if (draft.flightType) filled++; }
      if (draft.transportMode === "train") { total++; if (draft.trainTripType) filled++; }
      if (draft.transportMode === "car") { total++; if (draft.carTripFlexibility) filled++; }
      return Math.round((filled / total) * 100);
    }
    if (step === 2) {
      // Prix au kilo + capacité (moteur PER_KG) + au moins 1 remise + 1 livraison
      const total = 4;
      let filled = 0;
      if (typeof draft.pricePerKg === "number" && draft.pricePerKg > 0) filled++;
      if (typeof draft.capacityKg === "number" && draft.capacityKg > 0) filled++;
      if (draft.pickupLocations.some((l) => l.enabled)) filled++;
      if (draft.deliveryLocations.some((l) => l.enabled)) filled++;
      return total > 0 ? Math.round((filled / total) * 100) : 0;
    }
    return 100;
  }, [draft, step]);

  // ── Navigation ──
  const goTo = (target: Step) => {
    setDirection(target > step ? "forward" : "backward");
    setStep(target);
  };

  const nextStep = () => {
    if (!canContinueStep(step, draft, isFr)) {
      setShowErrors(true);
      setShakeFields(true);
      setTimeout(() => setShakeFields(false), 600);
      return;
    }
    setShowErrors(false);
    setDirection("forward");
    setStep((prev) => (prev < 3 ? ((prev + 1) as Step) : prev));
  };

  const prevStep = () => {
    setDirection("backward");
    setStep((prev) => (prev > 1 ? ((prev - 1) as Step) : prev));
  };

  const handleClose = () => {
    const hasProgress = draft.transportMode || draft.from || draft.to || draft.pricePerKg !== "";
    if (hasProgress && completionPercent > 30) {
      setShowExitGuard(true);
    } else {
      revenir();
    }
  };

  // ── Save draft (toast only — data already persisted in sessionStorage) ──
  const handleSaveDraft = () => {
    toast.success(isFr ? "Brouillon sauvegardé" : "Draft saved", { closeButton: true });
  };

  // ── Publish / Update trip (API) ──
  const handlePublish = async () => {
    // ── Gate: save as draft if onboarding OR Stripe not done ──
    const carrierPage = (user as any)?.carrierPage;
    const hasOnboarding =
      carrierPage?.onboardingStep === "STRIPE" ||
      carrierPage?.onboardingStep === "COMPLETE";
    const stripeReady =
      carrierPage?.stripeOnboardingComplete && carrierPage?.stripeChargesEnabled;

    if (!hasOnboarding || !stripeReady) {
      const onSuccess = () => {
        clearDraft();
        setFlashToast({
          type: "onboarding_required",
          message: !hasOnboarding
            ? (isFr
              ? "Ton trajet a été sauvegardé en brouillon. Configure ton profil Voyageur pour le publier."
              : "Your trip has been saved as a draft. Set up your Traveler profile to publish it.")
            : (isFr
              ? "Ton trajet a été sauvegardé en brouillon. Configure Stripe pour pouvoir le publier et recevoir des paiements."
              : "Your trip has been saved as a draft. Configure Stripe to publish it and receive payments."),
          persistent: true,
        });
        router.push("/dashboard/trips");
      };

      const onError = (err: any) => {
        // Jamais `message` : le CODE décide, et la générique de ce geste sinon.
        const message = messageDuRefus(
          isFr,
          err,
          isFr ? "Erreur lors de la sauvegarde" : "Failed to save draft"
        );
        toast.error(message, { duration: Infinity, closeButton: true });
      };

      if (isEditMode && editTripId) {
        updateTrip.mutate({ tripId: editTripId, draft, publish: false }, { onSuccess, onError });
      } else {
        createTrip.mutate({ draft, publish: false }, { onSuccess, onError });
      }
      return;
    }
    // ── Fin du gate ──

    if (isEditMode && editTripId) {
      updateTrip.mutate(
        { tripId: editTripId, draft, publish: true },
        {
          onSuccess: () => {
            clearDraft();
            setFlashToast({ type: "success", message: isFr ? "Trajet mis à jour avec succès !" : "Trip updated successfully!" });
            router.push("/dashboard/trips");
          },
          onError: (err: any) => {
            const message = messageDuRefus(isFr, err, isFr ? "Erreur lors de la mise à jour" : "Failed to update trip");
            toast.error(message, { duration: 8000, closeButton: true });
          },
        }
      );
    } else {
      createTrip.mutate(
        { draft, publish: true },
        {
          onSuccess: () => {
            const retour = retourPossible(draft) ? preparerLeRetour(draft) : null;
            // D229 — lu AVANT l'effacement, comme le retour : après, il n'y a
            // plus rien à lire.
            const route =
              draft.fromPlace?.city && draft.toPlace?.city
                ? { from: draft.fromPlace.city, to: draft.toPlace.city }
                : null;
            clearDraft();
            setPublie({ retour, route });
          },
          onError: (err: any) => {
            const message = messageDuRefus(isFr, err, isFr ? "Erreur lors de la publication" : "Failed to publish trip");
            toast.error(message, { duration: 8000, closeButton: true });
          },
        }
      );
    }
  };

  // ── Loading state for edit mode ──
  if (isLoadingEdit) {
    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-white dark:bg-slate-950 md:hidden">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-mango" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[200] flex flex-col bg-white dark:bg-slate-950 md:hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-900">
        <button type="button" onClick={step > 1 ? prevStep : handleClose} className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400">
          {step > 1 ? <ChevronLeft size={22} /> : <X size={22} />}
        </button>
        <div className="text-center">
          <div className="text-corps font-medium text-slate-900 dark:text-white">
            {isEditMode ? (isFr ? "Modifier le trajet" : "Edit trip") : copy.steps[step - 1]}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{step}/3</div>
        </div>
        <div className="w-9" />
      </div>

      {/* Progress bar */}
      <div className="h-[2px] w-full bg-slate-100 dark:bg-slate-900">
        <div className="h-full transition-all duration-500" style={{ width: `${((step - 1) / 3) * 100 + completionPercent / 3}%`, backgroundColor: MANGO.repos }} />
      </div>

      {publie !== null ? (
        <div className="flex-1 overflow-y-auto px-4 pb-10 pt-4">
          <TripPublishedPanel
            copy={copy}
            canPublishReturn={publie.retour !== null}
            route={publie.route}
            onPublishReturnAction={() => {
              if (publie.retour === null) return;
              setDraft(publie.retour);
              setStep(1);
              setPublie(null);
            }}
            onSeeTripsAction={() => router.push("/dashboard/trips")}
          />
        </div>
      ) : (
      <>
      {/* Content */}
      <div ref={contentRef} className={["flex-1 overflow-y-auto px-4 pb-32 pt-4", shakeFields ? "animate-[shake_0.4s_ease]" : ""].join(" ")}>
        {showErrors && <ErrorSummary errors={errors} isFr={isFr} />}
        <TripLiveSummary draft={draft} />
        <div key={step} style={{ animation: `${direction === "forward" ? "slideInRight" : "slideInLeft"} 0.2s ease` }}>
          {step === 1 && <StepTrip copy={copy} isFr={isFr} draft={draft} setDraft={setDraft} errors={errors} />}
          {step === 2 && <StepConditions copy={copy} isFr={isFr} draft={draft} setDraft={setDraft} errors={errors} />}
          {step === 3 && (
            <StepReview copy={copy} isFr={isFr} draft={draft} setDraft={setDraft} onGoTo={goTo} />
          )}
        </div>
      </div>

      {/* Bottom bar */}
      <MobileBottomBar
        step={step}
        canContinue={!showErrors || Object.keys(errors).length === 0}
        isPublishing={isPublishing}
        onBack={prevStep}
        onNext={nextStep}
        onPublish={handlePublish}
        onSaveDraft={isEditMode ? () => {} : handleSaveDraft}
        backLabel={copy.back}
        continueLabel={copy.continue}
        publishLabel={isEditMode ? (isFr ? "Mettre à jour" : "Update") : copy.publish}
        draftLabel={isEditMode ? "" : copy.saveDraft}
      />
      </>
      )}

      {/* Exit guard */}
      {showExitGuard && (
        <div className="fixed inset-0 z-[300] flex items-end bg-black/40">
          <div className="w-full rounded-t-2xl bg-white px-6 pb-8 pt-6 dark:bg-slate-900">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <h3 className="text-base font-medium text-slate-900 dark:text-white">{copy.almostDone}</h3>
            <p className="mt-1 text-corps text-slate-500 dark:text-slate-400">{copy.almostDoneSub}</p>
            <div className="mt-5 flex gap-3">
              <button type="button" onClick={() => { setShowExitGuard(false); revenir(); }} className="flex-1 rounded-lg border border-slate-200 py-3 text-corps text-slate-600 dark:border-slate-700 dark:text-slate-400">{copy.leave}</button>
              <button type="button" onClick={() => setShowExitGuard(false)} className="flex-1 rounded-lg py-3 text-corps font-medium text-slate-900" style={{ backgroundColor: MANGO.repos }}>{copy.stayAndFinish}</button>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        @keyframes slideInRight { from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes slideInLeft { from { opacity: 0; transform: translateX(-30px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes fadeSlide { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-4px); } 40% { transform: translateX(4px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(2px); } }
      `}</style>
    </div>
  );
}
