"use client";

/**
 * useHorloge — une seule horloge pour tout un fil (D173)
 * =======================================================
 * « il y a 5 min » devient faux au bout d'une minute : il faut un réveil.
 *
 * **MAIS UN RÉVEIL PAR MESSAGE SERAIT UNE ERREUR DE CONCEPTION.** Sur un fil de
 * cinquante bulles, cinquante `setInterval` se déclencheraient à cinquante
 * instants différents, chacun provoquant son propre rendu — là où une horloge
 * partagée provoque UN rendu qui met tout à jour.
 *
 * Jumeau de `apps/mobile/src/hooks/use-horloge.ts`, à la directive `"use
 * client"` près. La cadence vient du module partagé, pas d'un littéral : les
 * deux produits ne se rafraîchissent pas à deux vitesses.
 */
import { useEffect, useState } from "react";

import { CADENCE_DE_RAFRAICHISSEMENT_MS } from "@/lib/instant-relatif";

export function useHorloge(actif = true): number {
  const [maintenant, setMaintenant] = useState(() => Date.now());

  useEffect(() => {
    if (!actif) return;
    const minuteur = setInterval(() => setMaintenant(Date.now()), CADENCE_DE_RAFRAICHISSEMENT_MS);
    return () => clearInterval(minuteur);
  }, [actif]);

  return maintenant;
}
