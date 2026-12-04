/**
 * revenir.ts — un retour retombe toujours quelque part, côté site (D193)
 * ======================================================================
 * Même défaut que sur le téléphone, autre mécanique. Next ne tient pas sa
 * propre pile : `router.back()` délègue à l'historique du NAVIGATEUR. Un membre
 * qui ouvre un lien partagé — la page publique d'un trajet, par exemple — dans
 * un onglet neuf n'a aucune entrée derrière lui. Toucher « retour » le fait
 * alors **sortir du site**, ou ne fait rien.
 *
 * **CE QU'ON PEUT SAVOIR, ET CE QU'ON NE PEUT PAS.** Il n'existe pas de
 * `canGoBack()` en Next. `window.history.length` compte l'historique de
 * l'ONGLET, pas celui du site : il vaut 1 quand l'onglet vient d'être ouvert,
 * et davantage dès que le visiteur a navigué ailleurs avant d'arriver chez
 * nous.
 *
 * C'est donc une condition **suffisante et non nécessaire** : `length <= 1`
 * prouve qu'il n'y a rien derrière, l'inverse ne prouve rien. On corrige le cas
 * certain — celui du lien partagé, qui est précisément celui qui nous a été
 * rapporté — et on laisse l'ambigu se comporter comme aujourd'hui. *Une
 * correction partielle qui dit où elle s'arrête vaut mieux qu'une heuristique
 * qui prétend tout couvrir.*
 *
 * Le module est PUR : il décide, il n'agit pas. L'appel au routeur reste chez
 * l'appelant, qui est un composant client.
 */

/** Le geste à exécuter — même vocabulaire que `apps/mobile/src/lib/retour.ts`. */
export type GesteDeRetour =
  | { readonly geste: "revenir" }
  | { readonly geste: "aller"; readonly vers: string };

/**
 * `historique` est `window.history.length`, ou `undefined` au rendu serveur —
 * où l'on ne sait rien, donc où l'on ne décide rien d'irréversible.
 *
 * Au rendu serveur on répond « revenir » : le bouton n'y est de toute façon pas
 * cliquable, et supposer l'absence d'historique y ferait rendre un lien vers le
 * repli, c'est-à-dire un balisage différent de celui du client — une
 * désynchronisation d'hydratation pour rien.
 */
export function gesteDeRetour(historique: number | undefined, repli: string): GesteDeRetour {
  if (typeof historique === "number" && historique <= 1) {
    return { geste: "aller", vers: repli };
  }
  return { geste: "revenir" };
}

/** Les replis des écrans qui en ont besoin, nommés une fois. */
export const REPLIS = {
  /** La fiche publique d'un trajet s'ouvre depuis la recherche. */
  trajetPublic: "/search",
  /** Le tunnel de création se quitte vers la liste des trajets. */
  creationDeTrajet: "/dashboard/trips",
  /** L'embarquement Voyageur se quitte vers le tableau de bord. */
  embarquementVoyageur: "/dashboard",
} as const;
