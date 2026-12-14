"use client";

/**
 * useTempsRestant — le compte à rebours, recalculé et jamais décrémenté (R41.8 ②).
 * ================================================================================
 * **La règle est pure et vit ailleurs** (`@/lib/compte-a-rebours`). Ce hook ne
 * calcule rien : il **redemande**.
 *
 * ── LA DISTINCTION QUI TIENT TOUT ──────────────────────────────────────────
 * Un minuteur qui **décrémente** une valeur dérive, s'arrête en arrière-plan, et
 * repart faux au réveil. Un minuteur qui **déclenche un recalcul** depuis
 * `expiresAt` est juste à chaque battement, et juste aussi s'il en rate cent.
 *
 * > *Le minuteur n'est pas la source de vérité : il est la raison de relire
 * > l'horloge.*
 *
 * ── POURQUOI `visibilitychange` ET NON `focus` ─────────────────────────────
 * Sur mobile, revenir dans l'application émet `visibilitychange` ; `focus` ne
 * part pas toujours. D320 a payé cette confusion sur TanStack Query —
 * *on écoute l'événement que la plateforme ÉMET, pas celui dont le nom nous
 * arrange.*
 *
 * ── POURQUOI 30 SECONDES, ET PAS UNE ───────────────────────────────────────
 * L'affichage est à la minute : battre chaque seconde ferait 59 rendus inutiles
 * sur 60. Trente secondes garantit qu'une minute affichée n'est jamais fausse de
 * plus d'une demi-minute, pour un soixantième du travail. *Une cadence se règle
 * sur la PRÉCISION affichée, pas sur la précision disponible.*
 */
import { useEffect, useState } from "react";

import { tempsRestant, type TempsRestant } from "@/lib/compte-a-rebours";

/** Le pas de recalcul. Exporté pour que la fiche l'épingle plutôt qu'une constante cachée. */
export const PAS_DE_RECALCUL_MS = 30_000;

export function useTempsRestant(
  echeance: string | Date | null | undefined,
  debut?: string | Date | null
): TempsRestant {
  const [reste, setReste] = useState<TempsRestant>(() => tempsRestant(echeance, new Date(), debut));

  useEffect(() => {
    // Un relevé immédiat : l'état initial peut dater du rendu précédent.
    const relire = () => setReste(tempsRestant(echeance, new Date(), debut));
    relire();

    const minuteur = window.setInterval(relire, PAS_DE_RECALCUL_MS);
    document.addEventListener("visibilitychange", relire);
    return () => {
      window.clearInterval(minuteur);
      document.removeEventListener("visibilitychange", relire);
    };
  }, [echeance, debut]);

  return reste;
}
