/**
 * use-horloge.ts — une seule horloge pour tout un fil (D173)
 * ===========================================================
 * « il y a 5 min » devient faux au bout d'une minute : il faut donc un réveil.
 *
 * **MAIS UN RÉVEIL PAR BULLE SERAIT UNE ERREUR DE CONCEPTION.** Sur un fil de
 * cinquante messages, cinquante `setInterval` se déclencheraient à cinquante
 * instants différents, chacun provoquant son propre rendu — là où une seule
 * horloge partagée provoque UN rendu qui met tout à jour.
 *
 * Ce hook rend donc l'instant courant, et c'est l'ÉCRAN qui le descend à ses
 * bulles. *Un hook qui s'abonne par élément fait varier le nombre d'abonnements
 * avec la longueur de la liste* — la même raison qui a fait choisir
 * `useVersionDesFavoris` plutôt qu'un hook par trajet (D148 1A).
 *
 * L'intervalle est NETTOYÉ au démontage : un fil quitté ne doit pas continuer à
 * réveiller l'application en arrière-plan.
 */
import { useEffect, useState } from 'react';

import { CADENCE_DE_RAFRAICHISSEMENT_MS } from '@/lib/instant-relatif';

export function useHorloge(actif = true): number {
  const [maintenant, setMaintenant] = useState(() => Date.now());

  useEffect(() => {
    if (!actif) return;
    const minuteur = setInterval(() => setMaintenant(Date.now()), CADENCE_DE_RAFRAICHISSEMENT_MS);
    return () => clearInterval(minuteur);
  }, [actif]);

  return maintenant;
}
