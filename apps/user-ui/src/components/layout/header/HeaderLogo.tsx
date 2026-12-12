"use client";

import { Link } from "@/i18n/navigation";
import YambaSymbol from "@/components/brand/YambaSymbol";
import { HEADER_COLORS } from "./header.constants";

type Props = {
  /** Mode compact (logo plus petit après scroll). */
  compact?: boolean;
  /** Variante mobile : tailles légèrement réduites pour l'écran étroit. */
  mobile?: boolean;
};

/**
 * Logo Yamba (symbole M1 « Porter ») + mot « Yamba » + badge BETA en exposant.
 *
 * Le mot reste du texte dans la police système du site (SF Pro sur Mac,
 * Segoe UI sur Windows, Roboto sur Android) pour coller au reste de l'interface.
 * Le badge BETA est en exposant orange, comme dans le footer.
 */
export default function HeaderLogo({ compact = false, mobile = false }: Props) {
  const symbolSize = compact ? 28 : mobile ? 26 : 32;
  const labelSize = mobile ? "text-[15px]" : "text-xl";
  /**
   * **R33.8 / D298 — « BETA » EST UNE EXCEPTION AU PLANCHER, PAS UNE DISPENSE
   * DE LISIBILITÉ.**
   *
   * Le plancher du site est de 12 px et ne régit pas ce qui ne porte pas de
   * phrase (D289) : cette pastille se lit **une fois**, elle n'informe pas. Mais
   * elle était à **8 px sur téléphone**, ce qui n'est une taille pour rien.
   *
   * Elle passe au `PLANCHER_DES_PASTILLES_PX` — 10 px, c'est-à-dire la taille
   * qu'elle portait **déjà** sur grand écran : *on ne choisit pas un nombre, on
   * reprend celui qui était jugé acceptable là où quelqu'un l'avait regardé.*
   */
  const betaSize = "text-[10px]";

  return (
    <Link href="/" className="flex items-center gap-2 md:gap-2.5" aria-label="Yamba">
      <YambaSymbol size={symbolSize} className="shrink-0 transition-all" />

      <span
        className={`${labelSize} font-semibold tracking-tight text-slate-900 dark:text-white`}
      >
        Yamba
        <span
          className={`ml-1 align-super ${betaSize} font-semibold`}
          style={{ color: HEADER_COLORS.mango }}
        >
          BETA
        </span>
      </span>
    </Link>
  );
}
