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

/* ══ D229 — LE TRAJET PREND LA ROUTE, PUIS LA MAISON CÉLÈBRE ═════════════ */

/**
 * **CE QUI S'AJOUTE, ET CE QUI NE SE REMPLACE PAS.**
 * --------------------------------------------------
 * La page de fin de publication ne disait rien de ce qui venait d'être créé :
 * une coche et un titre, alors que le produit tout entier est un ITINÉRAIRE.
 * D229 trace donc la ligne du trajet AVANT la marque — et la marque, l'auréole
 * et la volée restent exactement celles de la maison (D152/D162/D183),
 * arbitrées en recette par D220.
 *
 * *Remplacer l'effet ici seulement ferait diverger trois écrans qu'un lot a mis
 * d'accord.*
 *
 * **POURQUOI UNE LIGNE ET PAS AUTRE CHOSE.** Le critère n'est pas le goût,
 * c'est la collision de vocabulaire : le rail du voyage (D219) est déjà
 * vertical, par crans, avec un point mangue qui progresse. Une carte dont des
 * points convergent lui emprunterait ses points ; un compteur de kilos
 * emprunterait celui de la barre de gain. Une ligne horizontale, continue, en
 * un seul trait, n'emprunte à aucun effet existant — et elle montre la seule
 * chose dont l'écran parle : **l'itinéraire est en ligne.**
 */

/** Les deux villes apparaissent d'abord : on sait D'OÙ la ligne part. */
export const DUREE_DES_VILLES_MS = 220;

/**
 * 900 ms pour le trait. En dessous, on ne voit pas qu'il se TRACE (il est juste
 * là, donc l'effet n'a pas eu lieu) ; au-dessus, il devient une attente, et la
 * marque qu'il précède arrive trop tard pour être lue comme sa conséquence.
 */
export const DUREE_DE_LA_LIGNE_MS = 900;

/**
 * La durée TOTALE de la séquence, marque et auréole comprises.
 *
 * Elle se CALCULE : un total recopié se périme au premier réglage de durée, et
 * une fiche le tient aux deux bornes de la fenêtre demandée (1,5 à 2,5 s). *Un
 * effet qui s'allonge d'un réglage à l'autre finit par faire attendre.*
 */
export function dureeTotaleDeLaSequenceMs(): number {
  return (
    DUREE_DES_VILLES_MS +
    DUREE_DE_LA_LIGNE_MS +
    RETARD_DE_LAUREOLE_MS +
    DUREE_DE_LAUREOLE_MS
  );
}

/** Les bornes de la fenêtre dans laquelle la séquence doit tenir. */
export const SEQUENCE_MIN_MS = 1500;
export const SEQUENCE_MAX_MS = 2500;

/**
 * **INTERRUPTIBLE VEUT DIRE « SAUTE À LA FIN », PAS « ANNULE ».**
 * ---------------------------------------------------------------
 * Toucher pendant l'effet le termine immédiatement ; l'état final est le même
 * par tous les chemins (D220 ⑧). La fonction existe pour que cette règle ait
 * une fiche plutôt que de vivre comme un `if` dans un gestionnaire de geste.
 */
export function etatFinalApresInterruption(): { ligne: number; villes: number } {
  return { ligne: 1, villes: 1 };
}

/**
 * **LA LIGNE EST TRACÉE D'EMBLÉE QUAND LE MOUVEMENT EST RÉDUIT.**
 * ---------------------------------------------------------------
 * Elle ne disparaît pas : une ligne qui relie deux villes PORTE une
 * information — d'où part le trajet, où il va —, là où une pastille de la volée
 * n'en porte aucune. Même arbitrage que la marque (D152) et son auréole.
 */
export function traceDeLaLigne(animationsReduites: boolean | null): number {
  return devraitAnimer(animationsReduites) ? 0 : 1;
}
