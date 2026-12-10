/**
 * useBookingDraft.ts
 * ==================
 * Shared persisted state for the booking wizard.
 * Both BookingWizard.tsx (desktop) and BookingMobile.tsx (mobile)
 * call this hook — the state lives in sessionStorage so it survives
 * a viewport switch.
 *
 * Note: `photos` is excluded from persistence because File objects
 * are not JSON-serializable.
 *
 * ⚠️ La clé est portée par le TRAJET. Sans ça (défaut trouvé le 17/10), un
 * brouillon commencé sur le trajet A était restauré tel quel sur le trajet B
 * dans le même onglet : poids, description, destinataire, garantie — et
 * surtout `pickupLocationId` / `deliveryLocationId`, dont les identifiants
 * sont des rangs (`TRAIN_STATION-0`) et « correspondaient » donc à un lieu
 * d'un AUTRE trajet, sans la moindre erreur visible.
 */

"use client";

import { useCallback, useEffect, useState } from "react";
import { usePersistedFormState } from "@/hooks/usePersistedFormState";
import { DRAFT_VERSION, initialDraft } from "@/components/booking/booking.state";
import type { Draft, Step } from "@/components/booking/booking.types";

import useUser from "@/hooks/useUser";
import { cleCloisonnee } from "@/lib/cloisonnement-par-membre";

const DRAFT_KEY = "booking-wizard";
const STEP_KEY = "booking-wizard-step";

/** `initial` : brouillon de départ pour CE trajet (famille acceptée, poids
 *  mémorisé) — voir `buildInitialDraft`. Défaut : le brouillon vierge. */
export function useBookingDraft(initial: Draft = initialDraft, tripId?: string) {
  const scope = tripId ? `${DRAFT_KEY}:${tripId}` : DRAFT_KEY;
  const [draft, setDraft, clearDraftRaw] = usePersistedFormState<Draft>(
    scope,
    initial,
    {
      exclude: ["photos"] as (keyof Draft)[],
      version: DRAFT_VERSION,
    }
  );

  const [step, setStep, clearStep] = usePersistedStep(
    tripId ? `${STEP_KEY}:${tripId}` : STEP_KEY,
    1
  );

  const clear = useCallback(() => {
    clearDraftRaw();
    clearStep();
  }, [clearDraftRaw, clearStep]);

  return {
    draft,
    setDraft,
    step,
    setStep,
    clear,
  };
}

/**
 * Simple sessionStorage-backed state for the current step.
 * usePersistedFormState requires `T extends object`, but step is just a
 * number, so we roll our own minimal version here.
 */
function usePersistedStep(
  cleNue: string,
  initial: Step
): [Step, (value: Step | ((prev: Step) => Step)) => void, () => void] {
  /**
   * **R00.5 — l'étape du tunnel appartient au membre.** Elle vivait sous une clé
   * nue, donc B reprenait le tunnel de A à l'étape où A l'avait laissé — sur le
   * même trajet, avec le brouillon de A derrière.
   */
  const { user } = useUser();
  const key = cleCloisonnee(user?.id ?? null, cleNue);
  const [step, setStepRaw] = useState<Step>(initial);

  // Hydrate from sessionStorage on mount (client only)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          typeof parsed === "number" &&
          parsed >= 1 &&
          parsed <= 4
        ) {
          setStepRaw(parsed as Step);
        }
      }
    } catch {
      // ignore parse errors, fall back to initial
    }
  }, [key]);

  const setStep = useCallback(
    (value: Step | ((prev: Step) => Step)) => {
      setStepRaw((prev) => {
        const next =
          typeof value === "function"
            ? (value as (prev: Step) => Step)(prev)
            : value;
        if (typeof window !== "undefined") {
          try {
            window.sessionStorage.setItem(key, JSON.stringify(next));
          } catch {
            // ignore quota errors
          }
        }
        return next;
      });
    },
    [key]
  );

  const clear = useCallback(() => {
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(key);
      } catch {
        // ignore
      }
    }
    setStepRaw(initial);
  }, [key, initial]);

  return [step, setStep, clear];
}
