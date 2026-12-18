"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { useUiPreferences } from "@/components/providers/UiPreferencesProvider";
import { usePersistedFormState } from "@/hooks/usePersistedFormState";
import { useCreateTrip, useUpdateTrip } from "@/hooks/useTrip";
import { useEditTrip } from "@/hooks/useEditTrip";
import { setFlashToast } from "@/lib/flash-toast";
import type { Draft, Step } from "./create-trip.types";
import { initialDraft } from "./create-trip.state";
import { useTranslations } from "next-intl";
import { intlTagFor } from "@/lib/number-format";
import { buildCreateTripCopy } from "./create-trip.copy";
import useUser from "@/hooks/useUser";
import {
  canContinueStep,
  validateStep1,
  validateStep2,
  type ValidationErrors,
} from "./create-trip.config";
import TripStepper from "./TripStepper";
import { TripPublishedPanel } from "./TripPublishedPanel";
import TripLiveSummary from "./TripLiveSummary";
import StepTrip from "./steps/StepTrip";
import StepConditions from "./steps/StepConditions";
import StepReview from "./steps/StepReview";
import { ErrorSummary } from "./TripFormUi";
import { conteneurDePage } from "@/lib/layout/largeur-de-page";
import { preparerLeRetour, retourPossible } from "@/lib/trips/retour-de-trajet";
import { messageDuRefus } from "@/lib/api/refus-de-l-api";
import { MANGO } from "@/lib/charte-de-couleurs";

const TEAL = "#0F766E";
const EMPTY_ERRORS: ValidationErrors = {};

// Bump ce numéro si tu changes la structure de Draft.
// IMPORTANT: doit rester identique à CreateTripMobile.tsx (même clé sessionStorage).
//   v1 → initial
//   v2 → ajout pickupLocations/deliveryLocations, suppression handoff/pickup moments
// v3 : moteur PER_KG (PR-B) — les brouillons v2 (catégories legacy) sont abandonnés
const DRAFT_VERSION = 3;

export default function CreateTripWizard() {
  const { lang } = useUiPreferences();
  const router = useRouter();
  const isFr = lang === "fr";
  // R72 ③ — les libellés viennent des dictionnaires `messages/{fr,en}/createTrip.json`,
  // plus d'un ternaire `isFr`. L'objet `copy` garde EXACTEMENT la même forme : les dix
  // composants qui le reçoivent en prop ne changent pas d'une ligne.
  const t = useTranslations("createTrip");
  const copy = useMemo(() => buildCreateTripCopy(t, intlTagFor(lang)), [t, lang]);

  const [step, setStep] = useState<Step>(1);

  // ── Persistance automatique du draft (remplace le localStorage manuel) ──
  // On exclut tripDocuments car les File[] ne sont pas sérialisables en JSON
  const [draft, setDraft, clearDraft] = usePersistedFormState<Draft>(
    "create-trip-wizard",
    initialDraft,
    {
      exclude: ["tripDocuments"] as (keyof Draft)[],
      version: DRAFT_VERSION,
    }
  );

  /**
   * D111 — LA FIN DU TUNNEL. Tant qu'elle est posée, le formulaire laisse la
   * place au panneau de fin. Le RETOUR y est déjà préparé : on le calcule au
   * moment du succès, AVANT d'effacer le brouillon — après, il n'y aurait
   * plus rien à inverser.
   */
  /** D229 — la route publiée accompagne le retour : le panneau de fin la TRACE. */
  const [publie, setPublie] = useState<
    { retour: Draft | null; route: { from: string; to: string } | null } | null
  >(null);

  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [shakeFields, setShakeFields] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const contentRef = useRef<HTMLDivElement>(null);

  // ── API ──
  const createTrip = useCreateTrip();
  const updateTrip = useUpdateTrip();
  const isPublishing = createTrip.isPending || updateTrip.isPending;
  const { user } = useUser();

  // ── Edit mode ──
  const { editTripId, isEditMode, editDraft, isLoadingEdit } = useEditTrip();

  useEffect(() => {
    if (editDraft) {
      setDraft(editDraft);
    }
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
      setTimeout(() => {
        const firstError = contentRef.current?.querySelector("[style*='color: rgb(255, 153, 0)']");
        firstError?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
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

  // ── Save draft (toast only — data already persisted in sessionStorage) ──
  const handleSaveDraft = () => {
    toast.success(isFr ? "Brouillon sauvegardé" : "Draft saved", { closeButton: true });
  };

  // ── Publish / Update trip (API) ──
  const handlePublish = async () => {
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
        updateTrip.mutate(
          { tripId: editTripId, draft, publish: false },
          { onSuccess, onError }
        );
      } else {
        createTrip.mutate(
          { draft, publish: false },
          { onSuccess, onError }
        );
      }
      return;
    }

    if (isEditMode && editTripId) {
      updateTrip.mutate(
        { tripId: editTripId, draft, publish: true },
        {
          onSuccess: () => {
            clearDraft();
            setFlashToast({
              type: "success",
              message: isFr ? "Trajet mis à jour avec succès !" : "Trip updated successfully!",
            });
            router.push("/dashboard/trips");
          },
          onError: (err: any) => {
            const message = messageDuRefus(
              isFr,
              err,
              isFr ? "Erreur lors de la mise à jour" : "Failed to update trip"
            );
            toast.error(message, { duration: 8000, closeButton: true });
          },
        }
      );
    } else {
      createTrip.mutate(
        { draft, publish: true },
        {
          onSuccess: () => {
            // On prépare le retour AVANT d'effacer le brouillon, et on ne
            // redirige plus tout seul : une redirection automatique au bout
            // d'une seconde et demie fermait la seule porte qui valait la
            // peine d'être ouverte (D111).
            const retour = retourPossible(draft) ? preparerLeRetour(draft) : null;
            // D229 — les deux villes sont lues AVANT l'effacement du brouillon,
            // pour la même raison que le retour : après, il n'y a plus rien à
            // lire. *Ce qu'on veut montrer après un effacement se capture
            // avant.*
            const route =
              draft.fromPlace?.city && draft.toPlace?.city
                ? { from: draft.fromPlace.city, to: draft.toPlace.city }
                : null;
            clearDraft();
            triggerConfetti();
            setPublie({ retour, route });
          },
          onError: (err: any) => {
            const message = messageDuRefus(
              isFr,
              err,
              isFr ? "Erreur lors de la publication" : "Failed to publish trip"
            );
            toast.error(message, { duration: 8000, closeButton: true });
          },
        }
      );
    }
  };

  // ── Loading state for edit mode ──
  if (isLoadingEdit) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-mango" />
      </div>
    );
  }

  return (
    <main className={conteneurDePage("py-8 sm:py-10")}>
      <div className="mx-auto max-w-3xl">
        {/* ⭐ Card containment : border subtil + shadow double couche + filet gradient en tête */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_1px_2px_rgba(0,0,0,0.3),0_4px_16px_rgba(0,0,0,0.2)]">
          {/* Filet gradient mango → teal — signature visuelle de Yamba */}
          <div
            className="h-[3px]"
            style={{
              background: `linear-gradient(90deg, ${MANGO.repos} 0%, ${MANGO.repos} 50%, ${TEAL} 100%)`,
            }}
          />

          <div className="p-6 sm:p-8">
            {/* Header */}
            <div className="mb-2">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                {isEditMode ? (isFr ? "Modifier le trajet" : "Edit trip") : copy.title}
              </h1>
              <p className="mt-0.5 text-corps text-slate-500 dark:text-slate-400">
                {isEditMode
                  ? (isFr ? "Modifie les informations de ton trajet" : "Update your trip information")
                  : copy.subtitle}
              </p>
            </div>

            {/* D111 — le tunnel terminé laisse la place au panneau de fin :
                plus de stepper, plus de résumé, plus de boutons d'étape. */}
            {publie !== null ? (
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
            ) : (
              <>
            {/* Stepper */}
            <TripStepper step={step} labels={copy.steps} onGoTo={goTo} />

            {/* Error summary */}
            {showErrors && <ErrorSummary errors={errors} isFr={isFr} />}

            {/* Live summary */}
            <TripLiveSummary draft={draft} />

            {/* Step content */}
            <div
              ref={contentRef}
              className={shakeFields ? "animate-[shake_0.4s_ease]" : ""}
              key={step}
              style={{
                animation: `${direction === "forward" ? "slideInRight" : "slideInLeft"} 0.25s ease`,
              }}
            >
              {step === 1 && (
                <StepTrip copy={copy} isFr={isFr} draft={draft} setDraft={setDraft} errors={errors} />
              )}
              {step === 2 && (
                <StepConditions
                  copy={copy}
                  isFr={isFr}
                  draft={draft}
                  setDraft={setDraft}
                  errors={errors}
                />
              )}
              {step === 3 && (
            <StepReview copy={copy} isFr={isFr} draft={draft} setDraft={setDraft} onGoTo={goTo} />
          )}
            </div>

            {/* Bottom bar — à l'intérieur de la card, border interne plus subtil */}
            <div className="mt-6 flex items-center justify-between border-t border-slate-200/70 pt-5 dark:border-slate-800">
              <div className="flex gap-2.5">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={prevStep}
                    className="rounded-lg border border-slate-200 px-5 py-2.5 text-corps text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    {copy.back}
                  </button>
                )}
                {!isEditMode && (
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="rounded-lg border border-slate-200 px-4 py-2.5 text-corps text-slate-500 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    {copy.saveDraft}
                  </button>
                )}
              </div>
              {step < 3 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  className="rounded-lg px-6 py-2.5 text-corps font-medium text-slate-900 transition-colors"
                  style={{ backgroundColor: MANGO.repos }}
                >
                  {copy.continue}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={isPublishing}
                  className="rounded-lg px-6 py-2.5 text-corps font-medium text-white transition-colors disabled:opacity-50"
                  style={{ backgroundColor: TEAL }}
                >
                  {isPublishing
                    ? (isFr ? (isEditMode ? "Mise à jour..." : "Publication...") : (isEditMode ? "Updating..." : "Publishing..."))
                    : (isEditMode ? (isFr ? "Mettre à jour" : "Update") : copy.publish)}
                </button>
              )}
            </div>
              </>
            )}
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes slideInLeft {
          from { opacity: 0; transform: translateX(-20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes fadeSlide {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-4px); }
          40% { transform: translateX(4px); }
          60% { transform: translateX(-3px); }
          80% { transform: translateX(2px); }
        }
      `}</style>
    </main>
  );
}

function triggerConfetti() {
  const colors = [MANGO.repos, "#0F766E", MANGO.surSombre, "#5DCAA5", MANGO.repos];
  if (!document.getElementById("confetti-style")) {
    const style = document.createElement("style");
    style.id = "confetti-style";
    style.textContent = `@keyframes confetti-fall { 0% { transform: translateY(-10px) rotate(0deg); opacity: 1; } 100% { transform: translateY(100vh) rotate(720deg); opacity: 0; } }`;
    document.head.appendChild(style);
  }
  for (let i = 0; i < 40; i++) {
    const piece = document.createElement("div");
    Object.assign(piece.style, {
      position: "fixed",
      top: "0",
      left: `${Math.random() * 100}vw`,
      width: "8px",
      height: "8px",
      borderRadius: "2px",
      backgroundColor: colors[Math.floor(Math.random() * colors.length)],
      animation: `confetti-fall ${1 + Math.random()}s ease-out forwards`,
      animationDelay: `${Math.random() * 0.5}s`,
      zIndex: "9999",
      pointerEvents: "none",
    });
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 2500);
  }
}
