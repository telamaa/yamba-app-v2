/**
 * BookingStepperDesktop.tsx
 * =========================
 * Horizontal stepper with numbered circles + labels.
 * Pulls its own labels from i18n.
 *
 * D164 1B/1C — ce pas-à-pas ne disait le COMPTE nulle part : une pastille colorée
 * n'annonce rien, donc l'étape courante n'existait que pour l'œil. La phrase `sr-only`
 * la dit, exactement comme sur le téléphone. Et l'ordre des étapes vient désormais de
 * `lib/booking/pas-a-pas.ts` — il était recopié dans les DEUX pas-à-pas.
 */

"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { TEAL_DONE } from "./BookingFormUi";
import type { Step } from "./booking.types";
import {
  ETAPES_DE_RESERVATION,
  NOMBRE_DETAPES,
  cleDEtape,
  etiquetteDuPasAPas,
} from "@/lib/booking/pas-a-pas";
import { MANGO } from "@/lib/charte-de-couleurs";

type Props = {
  current: Step;
  onStepClickAction?: (step: Step) => void;
};

export default function BookingStepperDesktop({
                                                current,
                                                onStepClickAction,
                                              }: Props) {
  const t = useTranslations("booking");
  const steps = Array.from({ length: NOMBRE_DETAPES }, (_, i) => (i + 1) as Step);

  return (
    <div className="flex items-center justify-center gap-0 lg:justify-end">
      {/* Le compte, en mots, pour qui ne voit pas les pastilles (D164 1B). */}
      <span className="sr-only">
        {etiquetteDuPasAPas(
          t(`steps.${cleDEtape(current)}`),
          t("steps.indicator", { current, total: NOMBRE_DETAPES }),
        )}
      </span>
      {steps.map((step, index) => {
        const isActive = step === current;
        const isDone = step < current;
        const isFuture = step > current;
        const isClickable = !isFuture && step !== current && onStepClickAction;
        const label = t(`steps.${ETAPES_DE_RESERVATION[index]}`);

        return (
          <div key={step} className="flex items-center">
            <button
              type="button"
              disabled={!isClickable}
              onClick={() => isClickable && onStepClickAction(step)}
              className={[
                "flex items-center gap-2.5",
                isClickable ? "cursor-pointer" : "cursor-default",
              ].join(" ")}
              aria-current={isActive ? "step" : undefined}
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full border text-[12px] font-medium transition-colors"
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
              >
                {isDone ? <Check size={14} /> : step}
              </span>
              <span
                className={[
                  "text-[13px] transition-colors",
                  isActive
                    ? "font-medium text-slate-900 dark:text-white"
                    : isDone
                      ? "text-slate-600 dark:text-slate-300"
                      : "text-slate-400 dark:text-slate-500",
                ].join(" ")}
              >
                {label}
              </span>
            </button>
            {index < steps.length - 1 && (
              <span
                className="mx-4 h-px w-12"
                style={{
                  backgroundColor:
                    step < current ? TEAL_DONE : "rgba(148, 163, 184, 0.3)",
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
