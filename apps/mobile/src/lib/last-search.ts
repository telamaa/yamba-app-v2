/**
 * last-search.ts — la mémoire de la dernière recherche (D106).
 * =============================================================
 * Le défaut, en une phrase : **rien ne gardait la trace qu'une recherche
 * avait eu lieu**, donc revenir sur l'accueil rendait une page vierge.
 *
 * Le mécanisme exact :
 *   · les résultats vivent dans un `useState` LOCAL de l'écran d'accueil ;
 *   · la recherche large d'atterrissage part d'un drapeau UNE-FOIS
 *     (`consumeBrowseOnLanding`), consommé au premier montage ;
 *   · une recherche large ne pose NI ville NI date, donc le brouillon
 *     (`search-draft`, lui, persistant) reste vide et ne peut rien rejouer.
 *
 * Les trois réunis : au moindre remontage de l'écran, l'état retombe au repos
 * et l'Expéditeur, qui avait des résultats, lit « Recherche un trajet… ».
 *
 * Ce module ne garde PAS les résultats — ils seraient périmés, et le serveur
 * est le seul à savoir ce qui est encore publié. Il garde **l'intention** :
 * ce qu'on avait demandé. L'écran la rejoue, et le serveur répond à jour.
 *
 * Mémoire de PROCESSUS, comme `welcome-state.ts` : volontairement non
 * persistée. Un lancement à froid repart de l'accueil, c'est le comportement
 * voulu ; ce qu'on répare, c'est la session en cours.
 *
 * ⚠️ CQS (règle du dépôt, D83) : `readLastSearch` répond sans jamais écrire.
 * La lecture qui normalise en répondant a déjà coûté un
 * « Cannot update a component while rendering a different component ».
 */
import { enregistrerUnOubli } from '@/lib/nettoyage-de-session';

/** Ce qu'on avait demandé : assez pour rejouer, rien de plus. */
export type LastSearchIntent = {
  from?: string;
  to?: string;
  dateFrom?: string;
  dateTo?: string;
  mode: string;
  sort: string;
  weightKg?: number | null;
  superTripper?: boolean;
  profileVerified?: boolean;
  instantBooking?: boolean;
  verifiedTicket?: boolean;
  families?: readonly string[];
};

let derniere: LastSearchIntent | null = null;

/** Retenir ce qui vient d'être demandé. Appelé à CHAQUE recherche lancée. */
export function rememberLastSearch(intent: LastSearchIntent): void {
  derniere = intent;
}

/** Ce qu'on avait demandé, ou `null` si rien n'a encore été cherché. */
export function readLastSearch(): LastSearchIntent | null {
  return derniere;
}

/** Oublier — la déconnexion, par exemple : les filtres de confiance et les
 *  résultats d'un membre n'ont pas à survivre à sa sortie. */
export function forgetLastSearch(): void {
  derniere = null;
}

/**
 * Faut-il rejouer la dernière recherche au montage de l'écran ?
 *
 * Deux conditions, et la seconde compte autant que la première : il faut une
 * intention mémorisée, ET un écran réellement AU REPOS. Rejouer par-dessus
 * des résultats déjà affichés provoquerait un clignotement — le défaut du
 * 11/10 que `keepResults` avait justement corrigé.
 */
export function shouldReplayLastSearch(
  intent: LastSearchIntent | null,
  etat: 'idle' | 'loading' | 'results' | 'error' | 'empty'
): boolean {
  return intent !== null && etat === 'idle';
}

/**
 * CE QUE LE REJEU DOIT REPOSER SUR L'ÉCRAN — et c'est le défaut de D237.
 * ======================================================================
 * D106 rejouait l'intention vers le SERVEUR et ne remettait rien sur l'écran :
 * `setSort`, `setMode`, `setWeightKg`, `setTrust` et `setFamilies` n'étaient
 * appelés que par les gestes de l'utilisateur. Après un remontage, le serveur
 * appliquait donc « Prix le plus bas » pendant que la feuille de filtres
 * affichait « Pertinence » cochée — **D100 à l'envers**.
 *
 * Et le pire venait ensuite : le geste suivant renvoyait le tri de l'ÉTAT, donc
 * `relevance`, et **annulait en silence le tri choisi**.
 *
 * *Rejouer une intention sans la REPOSER sur l'écran, c'est fabriquer l'écart
 * que l'on vient de corriger.*
 *
 * La règle est ici, pure, parce que l'écran ne peut pas être éprouvé (frontière
 * A223) et que c'est la seule partie qui mérite de l'être : une valeur
 * INCONNUE ne doit jamais devenir une option cochée qui n'existe pas. Le
 * serveur, lui, dégrade un tri inconnu sur `relevance` (`.catch`) — l'écran
 * fait la même chose, sinon les deux se contredisent une fois de plus.
 */
export type FiltresDeLEcran<Tri extends string, Mode extends string, Famille extends string> = {
  mode: Mode;
  sort: Tri;
  weightKg: number | null;
  trust: Record<'superTripper' | 'profileVerified' | 'instantBooking' | 'verifiedTicket', boolean>;
  families: readonly Famille[];
};

/** Un membre d'une liste connue, ou le repli. Jamais la valeur brute. */
function connu<T extends string>(valeur: string, liste: readonly T[], repli: T): T {
  return (liste as readonly string[]).includes(valeur) ? (valeur as T) : repli;
}

/**
 * L'intention mémorisée, traduite en états d'écran.
 *
 * Les listes sont passées en ARGUMENT et non importées : ce module est chargé
 * par la mémoire de session, et *une règle pure qui tire les listes de l'écran
 * finit par tirer l'écran*. L'appelant les connaît, lui.
 */
export function filtresDeLIntention<Tri extends string, Mode extends string, Famille extends string>(
  intention: LastSearchIntent,
  connus: { tris: readonly Tri[]; triParDefaut: Tri; modes: readonly Mode[]; modeParDefaut: Mode; familles: readonly Famille[] }
): FiltresDeLEcran<Tri, Mode, Famille> {
  return {
    mode: connu(intention.mode, connus.modes, connus.modeParDefaut),
    sort: connu(intention.sort, connus.tris, connus.triParDefaut),
    // Un poids non fini (NaN venu d'une sérialisation, Infinity) n'est pas un
    // poids : il vaut « rien de choisi », qui n'enlève aucun trajet (D101).
    weightKg:
      typeof intention.weightKg === 'number' && Number.isFinite(intention.weightKg)
        ? intention.weightKg
        : null,
    trust: {
      superTripper: intention.superTripper === true,
      profileVerified: intention.profileVerified === true,
      instantBooking: intention.instantBooking === true,
      verifiedTicket: intention.verifiedTicket === true,
    },
    // Une famille inconnue est RETIRÉE, pas repliée : une pastille cochée que
    // la liste ne contient pas serait un filtre invisible et indécochable.
    families: (intention.families ?? []).filter((f): f is Famille =>
      (connus.familles as readonly string[]).includes(f)
    ),
  };
}

/**
 * P0 — cette mémoire part avec la session : une dernière recherche porte un corridor et des filtres de confiance qui disent quelque chose de celui qui partait (D106) — c'est elle qui a été VUE au compte suivant.
 * L'inscription se fait au CHARGEMENT du module, pas dans un composant : un
 * module jamais importé n'a aucun état à vider, et c'est l'invariant voulu.
 */
enregistrerUnOubli('last-search', forgetLastSearch);
