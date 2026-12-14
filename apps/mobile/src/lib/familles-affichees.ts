/**
 * familles-affichees.ts — combien de familles on montre avant de replier (R41.2).
 * ===============================================================================
 * **Pur, zéro import.** Dupliqué À L'OCTET PRÈS entre le site et l'application
 * native — **septième fichier du dépôt sous ce régime**, après
 * `pricing-example.ts`, `search-facets.ts`, `parcel-weight.ts`, `price-gauge.ts`,
 * `bag-products.ts` et `capacite-restante.ts`.
 *
 * *Deux copies d'un même seuil sont deux seuils* : si l'un montrait trois
 * familles et l'autre quatre, personne ne le verrait — et c'est exactement
 * ainsi que `maskEmail` (D92) et la mise en forme d'un prix (D99 1A) ont dérivé.
 * Une fiche compare les deux fichiers octet pour octet.
 *
 * ── POURQUOI TROIS ─────────────────────────────────────────────────────────
 * Le choix vient de la demande. Ce qu'il faut retenir, c'est le PRINCIPE : une
 * liste de choix qui dépasse le premier écran demande un effort de lecture
 * avant la première décision. On montre assez pour que le choix commence, et on
 * replie le reste **en annonçant combien** — *un repli qui ne dit pas ce qu'il
 * cache se lit comme une fin de liste.*
 */

/** Au-delà, les familles acceptées passent sous un repli. */
export const FAMILLES_VISIBLES_AVANT_REPLI = 3;

/**
 * Coupe une liste de familles en « ce qu'on montre » et « ce qu'on replie ».
 *
 * **Jamais de repli pour UNE SEULE famille cachée** : « Voir la 1 autre » coûte
 * un geste pour gagner une ligne. Le seuil de repli est donc *strictement
 * supérieur* à la limite + 1 — sinon un trajet qui accepte quatre familles
 * afficherait un accordéon pour une seule.
 */
export function partagerLesFamilles<T>(familles: readonly T[]): { visibles: T[]; repliees: T[] } {
  const liste = Array.isArray(familles) ? [...familles] : [];
  if (liste.length <= FAMILLES_VISIBLES_AVANT_REPLI + 1) return { visibles: liste, repliees: [] };
  return {
    visibles: liste.slice(0, FAMILLES_VISIBLES_AVANT_REPLI),
    repliees: liste.slice(FAMILLES_VISIBLES_AVANT_REPLI),
  };
}
