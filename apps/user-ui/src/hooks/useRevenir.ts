"use client";

/**
 * useRevenir — le seul endroit du site qui appelle `router.back()` (D193)
 * =======================================================================
 * La règle vit dans `lib/revenir.ts`, pure et jouable par le harnais. Ce hook
 * n'en est que le bras.
 *
 * **IL EMPLOIE LE ROUTEUR DE `@/i18n/navigation`, ET CE N'EST PAS UN DÉTAIL.**
 * `localePrefix` vaut `"always"` : une URL sans `/fr` ou `/en` ne répond pas.
 * Les trois appelants n'importaient pas le même routeur — deux le localisé, un
 * celui de `next/navigation` — et un repli poussé par le second aurait perdu la
 * langue. *Trois appelants, deux routeurs : l'écart ne se voyait pas tant que
 * personne ne poussait d'URL.*
 */
import { useCallback } from "react";

import { useRouter } from "@/i18n/navigation";
import { gesteDeRetour } from "@/lib/revenir";

/**
 * Rend un geste de retour qui aboutit toujours.
 *
 * @param repli la destination quand l'onglet n'a rien derrière lui — un lien
 *   partagé ouvert dans une fenêtre neuve, par exemple.
 */
export function useRevenir(repli: string): () => void {
  const router = useRouter();

  return useCallback(() => {
    const geste = gesteDeRetour(
      typeof window === "undefined" ? undefined : window.history.length,
      repli
    );
    if (geste.geste === "revenir") router.back();
    else router.push(geste.vers);
  }, [router, repli]);
}
