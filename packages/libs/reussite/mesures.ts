/**
 * mesures.ts — les mesures d'une célébration, partagées (D152, descendu par D183)
 * ================================================================================
 * PUR : zéro import. Les deux harnais `node` le chargent (A223 pour le mobile,
 * A224 pour le site) — même forme que `back-affordance.ts` (D105),
 * `largeur-de-page.ts` (D110), `gabarit-de-reglages.ts` (D149) et
 * `segment-d-ouverture.ts` (D150).
 *
 * *Un littéral qui vit dans un composant ne protège que ce composant.*
 *
 * ── D183 — POURQUOI CE FICHIER A DÉMÉNAGÉ ───────────────────────────────────
 * Il vivait dans `apps/mobile/src/lib/moment-de-reussite.ts`, et B2 n'existait
 * que sur le téléphone. En le portant sur le site, deux routes s'offraient :
 *
 *   ① **recopier le fichier octet pour octet** avec une fiche comparatrice — la
 *      forme de `pricing-example.ts`, `search-facets.ts`, `parcel-weight.ts`,
 *      `etat-de-versement.ts` et `retrait-annulable.ts` (cinq déjà) ;
 *   ② **le descendre dans un paquet** que les deux fronts importent — la forme
 *      de `@packages/demandes/sections` (D180) et
 *      `@packages/accuses-de-lecture/etats` (D181).
 *
 * ② l'emporte, et pour une raison mesurée plutôt que par goût : **une
 * duplication comparée garde l'ÉGALITÉ de deux fichiers, jamais le COMPORTEMENT
 * d'une règle.** C'est le constat d'A224, écrit noir sur blanc — *« une règle
 * fausse des deux côtés restait verte »*.
 *
 * Le téléphone **ré-exporte** depuis `src/lib/moment-de-reussite.ts` : ses
 * appelants ne changent pas d'une ligne. *Un déménagement qui casse ses
 * appelants se discute ; un déménagement invisible se fait.*
 *
 * ── CE QUE LE SITE EN FAIT DIFFÉREMMENT, ET C'EST LÉGITIME ──────────────────
 * Les NOMBRES sont les mêmes des deux côtés ; le **mécanisme** diffère. Sur le
 * téléphone, `Animated` les consomme et `devraitAnimer` reçoit un booléen
 * ASYNCHRONE (d'où le troisième état `null`). Dans un navigateur,
 * `prefers-reduced-motion` est connu du CSS **synchronement** : c'est donc le
 * CSS qui décide, et le site n'appelle pas `devraitAnimer` depuis JavaScript.
 * *La règle est partagée ; qui l'applique dépend de la plateforme.*
 */

/* ══ Ce qui bouge, et pendant combien de temps ═══════════════════════════ */

/**
 * La marque part à 60 % et arrive à 100 %. **Elle ne dépasse pas.**
 * Un rebond au-delà de 1 (le réflexe « spring ») fait sursauter la coche au
 * moment précis où le membre la lit — et sur un écran qui annonce qu'un trajet
 * est publié, on veut qu'il la LISE, pas qu'il la regarde jouer.
 */
export const ECHELLE_DE_DEPART = 0.6;
export const ECHELLE_FINALE = 1;

/**
 * 320 ms. Au-dessous de ~200 ms une animation n'est pas perçue comme un
 * mouvement mais comme un défaut d'affichage ; au-dessus de ~400 ms elle
 * retient le membre qui veut déjà toucher « Publier le retour ».
 */
export const DUREE_DE_LA_MARQUE_MS = 320;

/**
 * L'auréole part après la marque, pas avec elle : deux choses qui grandissent
 * ensemble se lisent comme une seule qui tremble.
 */
export const RETARD_DE_LAUREOLE_MS = 120;
export const DUREE_DE_LAUREOLE_MS = 420;

/* ══ Qui décide d'animer ═════════════════════════════════════════════════ */

/**
 * **RÉDUIT NE VEUT PAS DIRE ABSENT.**
 * ----------------------------------
 * Quand « Réduire les animations » est actif, la marque s'affiche dans son état
 * FINAL, immédiatement — elle ne disparaît pas. *Le réglage demande de ne rien
 * faire BOUGER, pas de retirer ce qui informe.*
 *
 * `null` = « on ne sait pas encore » : le réglage se lit de façon asynchrone.
 * Tant qu'on l'ignore, **on n'anime pas** — un mouvement qu'on déclenche puis
 * qu'on aurait dû taire ne se rattrape pas, alors qu'une marque posée
 * directement reste correcte pour tout le monde. *Dans le doute, on choisit
 * l'option qui reste juste si la réponse est l'inverse.*
 */
export function devraitAnimer(animationsReduites: boolean | null): boolean {
  return animationsReduites === false;
}

/**
 * L'échelle à poser quand on n'anime pas : la FINALE.
 * Existe pour que la règle « réduit ne veut pas dire absent » ait une fonction
 * et une fiche, plutôt que de vivre comme un ternaire dans un composant.
 */
export function echelleSansAnimation(): number {
  return ECHELLE_FINALE;
}

/* ══ L'haptique ══════════════════════════════════════════════════════════ */

/**
 * **UNE VIBRATION N'EST PAS UN MOUVEMENT.**
 * -----------------------------------------
 * « Réduire les animations » parle de ce qui bouge à l'écran. Le retour
 * haptique reste donc actif quand le mouvement est réduit — c'est même le cas
 * où il compte le plus, puisqu'il devient le SEUL accusé de réception. Les deux
 * systèmes ont leur propre réglage de retours haptiques, et c'est à eux de
 * l'appliquer, pas à nous de le deviner.
 *
 * La fonction existe pour que cette distinction soit TESTÉE : sans elle, un
 * refactor « cohérent » couperait la vibration avec l'animation.
 */
export function devraitVibrer(animationsReduites: boolean | null): boolean {
  return animationsReduites !== null;
}
