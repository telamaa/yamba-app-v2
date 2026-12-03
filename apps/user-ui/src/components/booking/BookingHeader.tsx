/**
 * BookingHeader.tsx
 * =================
 * Top header: title + subtitle + the ONE exit of the tunnel.
 * Pulls its own translations; only the dynamic `subtitle` is passed in.
 *
 * ── D164 1A — POURQUOI LA FLÈCHE A DISPARU ──────────────────────────────────────────────
 * Cet en-tête portait DEUX contrôles côte à côte — une flèche nommée « Retour » et une
 * croix nommée « Fermer » — **branchés sur le même geste** (`exit.requestExit`). Deux
 * noms, un comportement : *un contrôle qui porte un nom et fait autre chose est pire
 * qu'un contrôle absent*, parce qu'on le croit.
 *
 * Et depuis le 17/10, le retour d'une étape **vit dans la barre basse**
 * (`BookingBottomSheet`, `showBackButton={step > 1}`) : la flèche n'était donc même plus
 * nécessaire. Le site de bureau, lui, n'a jamais porté qu'une sortie.
 *
 * **Le prop `onBackAction` est RETIRÉ, pas rendu optionnel** : une charte ne se défait pas
 * par malice, elle se défait par un prop de trop (D105). Ce qu'on ne peut pas passer ne
 * peut pas revenir.
 */

"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { IconButton } from "./BookingFormUi";

type Props = {
  subtitle?: string;
  onCloseAction: () => void;
};

export default function BookingHeader({ subtitle, onCloseAction }: Props) {
  const t = useTranslations("booking");

  return (
    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 md:px-6 md:py-4 dark:border-slate-800">
      <div>
        <div className="text-[14px] font-medium md:text-[15px]">
          {t("title")}
        </div>
        {subtitle && (
          <div className="text-[11px] text-slate-400 md:text-[12px] dark:text-slate-500">
            {subtitle}
          </div>
        )}
      </div>
      <IconButton onClickAction={onCloseAction} ariaLabel={t("close")}>
        <X size={18} />
      </IconButton>
    </div>
  );
}
