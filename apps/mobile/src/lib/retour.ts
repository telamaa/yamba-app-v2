/**
 * retour.ts — un retour retombe toujours quelque part (D193)
 * ==========================================================
 * **CE QUE CE MODULE CORRIGE N'EST PAS UN AVERTISSEMENT, C'EST UN BLOCAGE.**
 *
 * `router.back()` sur une pile vide fait écrire à React Navigation :
 *
 *     The action 'GO_BACK' was not handled by any navigator.
 *     This is a development-only warning and won't be shown in production.
 *
 * La dernière phrase invite à classer sans suite. C'est l'inverse qu'il faut
 * lire : **en production l'avertissement disparaît et le retour ne se produit
 * toujours pas.** Le membre touche le chevron, rien ne bouge, et rien ne lui dit
 * pourquoi. *Un défaut silencieux en production n'est pas un défaut moindre,
 * c'est le même défaut sans son témoin.*
 *
 * **LA PILE EST VIDE PLUS SOUVENT QU'ON NE CROIT.** `_layout.tsx` branche
 * `useLinkingURL` : l'app s'ouvre sur un lien profond, et onze écrans paramétrés
 * (`[id]`, `[slug]`, `[document]`…) en sont les cibles. S'y ajoutent une
 * notification touchée depuis l'écran verrouillé et toute redirection au
 * démarrage. Dans ces trois cas, l'écran affiché est le PREMIER de la pile.
 * *Un écran atteignable par un lien est un écran qui peut être le premier.*
 *
 * **POURQUOI CE FICHIER EST PUR.** Il ne connaît ni `expo-router`, ni React : il
 * ne fait que DÉCIDER. L'appel au routeur vit dans `hooks/use-retour.ts`. C'est
 * la frontière A223 — le harnais de fiches tourne en `testEnvironment: node` et
 * ne sait pas charger `expo-router`. *Quand un harnais ne peut pas charger ton
 * code, il te dit où est la frontière : on déplace le code, pas la frontière*
 * (D102).
 */

/**
 * Où atterrir quand il n'y a rien derrière et que l'écran n'a pas nommé de
 * parent. L'accueil des onglets : la seule destination dont on soit certain
 * qu'elle existe toujours et qu'elle n'est jamais un cul-de-sac.
 */
export const REPLI_PAR_DEFAUT = '/(tabs)' as const;

/**
 * Le geste à exécuter.
 *
 * `remplacer` et non `empiler` : un repli ne doit pas laisser derrière lui une
 * entrée fantôme vers un écran où le membre n'est jamais passé — sans quoi le
 * retour suivant le ramènerait à un endroit qu'il n'a pas visité.
 */
export type GesteDeRetour =
  | { readonly geste: 'revenir' }
  | { readonly geste: 'remplacer'; readonly vers: string }
  /**
   * Quelques écrans servent DEUX contextes et n'ont donc pas de route parente :
   * c'est l'appelant qui sait d'où l'on vient, et il le dit par un rappel.
   * *Une exception prévue par la règle vaut mieux qu'une échappatoire autour
   * d'elle* — sans ce cas, ces écrans réécriraient `canGoBack()` à la main.
   */
  | { readonly geste: 'deleguer' };

/**
 * La règle, et elle tient en une ligne : on revient s'il y a où revenir, sinon
 * on remplace par le repli.
 *
 * `repli` est la destination que l'écran juge naturelle au-dessus de lui — la
 * fiche d'un envoi au-dessus d'une notation, l'onglet Suivi au-dessus d'un
 * envoi. Absent, on retombe sur l'accueil : *un repli imparfait vaut toujours
 * mieux qu'un écran dont on ne sort pas.*
 */
export function gesteDeRetour(peutRevenir: boolean, repli?: string | (() => void)): GesteDeRetour {
  if (peutRevenir) return { geste: 'revenir' };
  if (typeof repli === 'function') return { geste: 'deleguer' };
  const vers = repli?.trim();
  return { geste: 'remplacer', vers: vers && vers.length > 0 ? vers : REPLI_PAR_DEFAUT };
}
