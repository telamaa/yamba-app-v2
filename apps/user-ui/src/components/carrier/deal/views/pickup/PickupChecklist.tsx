/**
 * PickupChecklist.tsx
 * ===================
 * Bloc 2 — checklist de vérification physique (5 items, TOUS obligatoires).
 * Composant contrôlé : le parent tient le Set des items cochés.
 * Item coché = fond emerald clair + bordure (fidèle au mockup).
 */

"use client";

import { elider } from "@/lib/elision"; // ANO-WEB-49
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  CLE_COLIS_OUVERT_VOYAGEUR,
  NAMESPACE_DES_INTERDITS,
  ligneDesInterdits,
} from "@/lib/ce-qui-ne-voyage-pas";
import type { PickupChecklistItemId } from "@/components/carrier/deal/deal.types";
import PickupBlock from "./PickupBlock";

export const PICKUP_CHECKLIST_ITEMS: PickupChecklistItemId[] = [
  "CONTENT_MATCHES",
  "WEIGHT_OK",
  "NO_FORBIDDEN",
  "PACKAGING_OK",
  "ITEMS_IDENTIFIED",
];

type Props = {
  shipperFirstName: string;
  weightKg: string;
  checked: Set<PickupChecklistItemId>;
  onToggleAction: (id: PickupChecklistItemId) => void;
  compact?: boolean;
};

export default function PickupChecklist({
                                          shipperFirstName,
                                          weightKg,
                                          checked,
                                          onToggleAction,
                                          compact = false,
                                        }: Props) {
  const t = useTranslations("carrierDealPickup");
  // D259 — les interdits ont leur dictionnaire, le même nom sur les deux fronts.
  const tInterdits = useTranslations(NAMESPACE_DES_INTERDITS);

  const labels: Record<PickupChecklistItemId, string> = compact
    ? {
      CONTENT_MATCHES: t("checklist.items.CONTENT_MATCHES_short"),
      WEIGHT_OK: t("checklist.items.WEIGHT_OK_short", { weight: weightKg }),
      NO_FORBIDDEN: t("checklist.items.NO_FORBIDDEN_short"),
      PACKAGING_OK: t("checklist.items.PACKAGING_OK_short"),
      ITEMS_IDENTIFIED: t("checklist.items.ITEMS_IDENTIFIED_short"),
    }
    : {
      CONTENT_MATCHES: t("checklist.items.CONTENT_MATCHES", { shipperFirstName, queShipper: elider("que", shipperFirstName) }),
      WEIGHT_OK: t("checklist.items.WEIGHT_OK", { weight: weightKg }),
      NO_FORBIDDEN: t("checklist.items.NO_FORBIDDEN"),
      PACKAGING_OK: t("checklist.items.PACKAGING_OK"),
      ITEMS_IDENTIFIED: t("checklist.items.ITEMS_IDENTIFIED"),
    };

  const allChecked = PICKUP_CHECKLIST_ITEMS.every((id) => checked.has(id));

  return (
    <PickupBlock
      num={1}
      state={allChecked ? "done" : "active"}
      title={t("checklist.title")}
      sub={compact ? t("checklist.subShort") : t("checklist.sub")}
      compact={compact}
    >
      {/* **D259 — LE COLIS SE REMET OUVERT.** Les cinq cases le présupposent —
          « j'ai vu et identifié CHAQUE article » — et rien ne le disait, ni à
          l'Expéditeur qui emballe, ni au Voyageur qui coche. Ce n'est PAS une
          sixième case : la checklist est validée 5/5 côté serveur (B3). */}
      <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        {tInterdits(CLE_COLIS_OUVERT_VOYAGEUR)}
      </p>

      <ul className="space-y-2">
        {PICKUP_CHECKLIST_ITEMS.map((id) => {
          const isChecked = checked.has(id);
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onToggleAction(id)}
                aria-pressed={isChecked}
                className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                  isChecked
                    ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40"
                    : "border-transparent bg-slate-50 hover:border-slate-300 active:bg-slate-100 dark:bg-slate-900/50 dark:hover:border-slate-700"
                }`}
              >
                <span
                  className={`mt-px flex h-5 w-5 flex-shrink-0 items-center justify-center rounded border-[1.5px] transition-colors ${
                    isChecked
                      ? "border-emerald-700 bg-emerald-700 text-white dark:border-emerald-600 dark:bg-emerald-600"
                      : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900"
                  }`}
                  aria-hidden="true"
                >
                  {isChecked && <Check size={14} strokeWidth={3} />}
                </span>
                <span
                  className={`leading-relaxed ${
                    compact ? "text-[13px]" : "text-[13px] sm:text-[14px]"
                  } ${
                    isChecked
                      ? "text-emerald-950 dark:text-emerald-100"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {labels[id]}
                </span>
              </button>
              {/* **D259 — ON NE FAIT PAS CERTIFIER UNE LISTE QU'ON NE MONTRE
                  PAS.** La case nommait trois exemples quand la page du trajet
                  en nomme six : espèces, animaux vivants et matières
                  dangereuses disparaissaient là où quelqu'un engage sa
                  responsabilité. La liste vient de sa source, et elle est la
                  même sur les deux fronts. */}
              {id === "NO_FORBIDDEN" && (
                <p className="mt-1 pl-[2.25rem] text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {ligneDesInterdits(tInterdits)}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </PickupBlock>
  );
}
