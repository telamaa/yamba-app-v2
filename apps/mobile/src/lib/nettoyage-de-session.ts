/**
 * nettoyage-de-session.ts — une seule sortie, et rien qui puisse l'oublier (P0)
 * =============================================================================
 * **LE DÉFAUT QUE CE MODULE CORRIGE, ET IL A ÉTÉ VU À L'ÉCRAN.** Un membre
 * connecté avec le compte A, déconnecté pour inactivité, s'est reconnecté avec
 * le compte B : l'application a gardé les données de A — sa dernière recherche
 * en particulier, affichée telle quelle au compte suivant.
 *
 * La cause n'était pas un nettoyage absent. `signOut()` nettoyait SIX choses
 * correctement. Mais `session-context.tsx` a **deux** sorties, et la seconde —
 * celle qui se déclenche quand le serveur refuse un rafraîchissement, donc le
 * cas de l'inactivité — n'en nettoyait que DEUX :
 *
 * ```
 *                              signOut()   session perdue
 *   setUser / setStatus            ✅            ✅
 *   clearPublishMemory()           ✅            ✅
 *   forgetLastSearch()             ✅            ❌
 *   oublierTousLesFavoris()        ✅            ❌
 *   desarmerLeVerrou()             ✅            ❌
 *   setThemeDuCompte(null)         ✅            ❌
 * ```
 *
 * *La règle était écrite, correcte, et sur une seule des deux branches* — le
 * motif de D104, transposé d'une sortie d'écran à une sortie de session. Et le
 * commentaire qui justifie la duplication (« on n'appelle pas `signOut()` ici :
 * il parle au serveur, et le serveur a déjà refusé ») était **juste** : en
 * dupliquant la décision réseau, on a laissé tomber le nettoyage avec elle.
 *
 * ── POURQUOI UN REGISTRE, ET PAS UNE LISTE D'APPELS ─────────────────────────
 * La correction évidente — recopier les six appels dans la seconde branche —
 * aurait rendu l'application correcte **aujourd'hui** et reproduit le défaut à
 * la septième mémoire. Elle existe déjà, cette septième : **six mémoires de
 * processus n'étaient vidées par AUCUNE des deux sorties**, dont
 * `auth-flow-state.ts` qui porte l'adresse e-mail de connexion et n'a jamais eu
 * de fonction d'oubli.
 *
 * Donc chaque mémoire **déclare** son oubli ici, et la sortie **balaie le
 * registre**. Une fiche recense `src/lib` et exige de tout module à mémoire
 * mutable qu'il soit inscrit ou NOMMÉ avec sa raison : un module neuf qui
 * oublie de s'inscrire fait rougir la CI. *Ce qui empêche la récidive est la
 * structure, pas la mémoire de celui qui corrige* (la leçon de D105).
 *
 * ── L'INSCRIPTION AU CHARGEMENT N'EST PAS UN HASARD ─────────────────────────
 * Un module ne s'inscrit que s'il est évalué, et il n'est évalué que s'il est
 * importé. **C'est exactement l'invariant qu'il faut** : un module jamais
 * importé n'a aucun état à vider. Le registre ne force donc rien à se charger —
 * il n'importe AUCUNE mémoire, c'est l'inverse qui a lieu. Pas de cycle, et pas
 * de bundle alourdi.
 *
 * ── CE QUI RESTE SUR L'APPAREIL, ET C'EST UNE LISTE FERMÉE ──────────────────
 * **Le thème** et **la langue** survivent, et eux seuls. Ce sont des propriétés
 * de l'APPAREIL, pas de la personne : les reprendre au visiteur suivant serait
 * un changement qu'il n'a pas demandé (D147). Tout le reste part — y compris ce
 * qui pourrait sembler anodin, parce que *« anodin » est un jugement qu'on porte
 * sur une donnée dont on a oublié ce qu'elle contient*.
 *
 * Ce module est PUR et sans aucun import : le harnais `testEnvironment: node`
 * doit pouvoir l'éprouver (A223).
 */

/** Ce qu'une mémoire promet : s'effacer, sans rien demander et sans jeter. */
export type Oubli = () => void | Promise<void>;

type Inscription = {
  /** Le nom du module, pour que le recensement et les messages soient lisibles. */
  readonly module: string;
  readonly oubli: Oubli;
};

/**
 * Une `Map` et non un tableau : un module rechargé à chaud (Metro) s'inscrirait
 * deux fois et son oubli serait appelé deux fois. Inoffensif pour la plupart,
 * mais *un nettoyage idempotent par chance n'est pas idempotent*.
 */
const inscriptions = new Map<string, Inscription>();

/**
 * Déclare l'oubli d'une mémoire. À appeler **au niveau du module**, pas dans un
 * composant : une inscription faite au montage disparaîtrait avec lui.
 */
export function enregistrerUnOubli(module: string, oubli: Oubli): void {
  inscriptions.set(module, { module, oubli });
}

/** Les modules inscrits, pour le recensement. Triés, pour que l'ordre ne varie pas. */
export function modulesInscrits(): string[] {
  return [...inscriptions.keys()].sort();
}

/**
 * **LA SORTIE UNIQUE.** Appelée par les quatre cas de déconnexion (geste du
 * membre, inactivité, session expirée, jeton révoqué — les trois derniers
 * passant par le même canal `laSessionEstPerdue`) **et avant toute connexion**,
 * parce qu'un compte peut en remplacer un autre sans déconnexion visible.
 *
 * **Aucun oubli ne peut interrompre les suivants.** Un `throw` au milieu
 * laisserait la moitié des mémoires pleines, ce qui est précisément la fuite
 * qu'on répare — et ce serait le pire moment pour échouer silencieusement à
 * moitié. Chaque oubli est donc isolé, et le résultat DIT ce qui a échoué au
 * lieu de le taire.
 */
export type ResultatDuNettoyage = {
  /** Les modules vidés sans incident. */
  readonly vides: string[];
  /** Ceux dont l'oubli a jeté. Non vide = une fuite possible, à remonter. */
  readonly echoues: string[];
};

export async function nettoyerLaSession(): Promise<ResultatDuNettoyage> {
  const vides: string[] = [];
  const echoues: string[] = [];
  // On fige la liste : un oubli qui inscrirait une mémoire modifierait la Map
  // pendant son parcours.
  for (const { module, oubli } of [...inscriptions.values()]) {
    try {
      await oubli();
      vides.push(module);
    } catch {
      echoues.push(module);
    }
  }
  return { vides: vides.sort(), echoues: echoues.sort() };
}
