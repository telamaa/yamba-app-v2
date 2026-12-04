/**
 * BookingStepperMobile.tsx
 * ========================
 * Compact mobile stepper. Pulls its own labels from i18n.
 *
 * D164 1B — **le compte des étapes a quitté l'écran.** Quatre pastilles numérotées PUIS
 * « Colis · étape 1 sur 4 » : trois fois la même chose pour l'œil. Il reste le NOM de
 * l'étape ; le compte vit dans l'étiquette accessible, donc il ne disparaît pas pour qui
 * ne voit pas les pastilles. L'ordre des étapes vient de `lib/booking/pas-a-pas.ts` : il
 * était recopié ici ET dans le jumeau de bureau.
 */

"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { TEAL_DONE } from "./BookingFormUi";
import type { Step } from "./booking.types";
import {
  NOMBRE_DETAPES,
  cleDEtape,
  etiquetteDuPasAPas,
} from "@/lib/booking/pas-a-pas";
import { MANGO } from "@/lib/charte-de-couleurs";

type Props = {
  current: Step;
};

export default function BookingStepperMobile({ current }: Props) {
  const t = useTranslations("booking");
  // Dérivé du module : un `[1, 2, 3, 4]` écrit à la main est un cinquième étape qui
  // n'apparaîtra jamais ici.
  const steps = Array.from({ length: NOMBRE_DETAPES }, (_, i) => (i + 1) as Step);
  const currentLabel = t(`steps.${cleDEtape(current)}`);
  const indicator = t("steps.indicator", { current, total: NOMBRE_DETAPES });

  return (
    <div className="border-b border-slate-200 dark:border-slate-800">
      {/* Les pastilles sont la FORME du compte, que la phrase ci-dessous dit en mots :
          annoncées une à une, elles ne donneraient que « 1 2 3 4 ». */}
      <div aria-hidden className="flex items-center justify-center gap-1 px-4 py-3.5">
        {steps.map((step, index) => {
          const isActive = step === current;
          const isDone = step < current;
          return (
            <div key={step} className="flex items-center">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-medium"
                style={{
                  backgroundColor: isActive
                    ? MANGO.repos
                    : isDone
                      ? TEAL_DONE
                      : "transparent",
                  borderColor: isActive
                    ? MANGO.repos
                    : isDone
                      ? TEAL_DONE
                      : "rgba(148, 163, 184, 0.5)",
                  color: isActive || isDone ? "white" : "#94A3B8",
                }}
                aria-current={isActive ? "step" : undefined}
              >
                {isDone ? <Check size={12} /> : step}
              </span>
              {index < steps.length - 1 && (
                <span
                  className="h-px w-5"
                  style={{
                    backgroundColor:
                      step < current
                        ? TEAL_DONE
                        : "rgba(148, 163, 184, 0.3)",
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="pb-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
        {/* Le compte vit ici et NON à l'écran : `sr-only` le garde pour un lecteur
            d'écran (motif de la maison), là où un `aria-label` sur un <div> nu n'est
            annoncé par personne. */}
        <span className="sr-only">
          {etiquetteDuPasAPas(currentLabel, indicator)}
        </span>
        <strong aria-hidden className="font-medium text-slate-900 dark:text-white">
          {currentLabel}
        </strong>
      </div>
    </div>
  );
}
