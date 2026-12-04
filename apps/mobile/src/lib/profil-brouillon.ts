/**
 * profil-brouillon.ts — le lieu choisi sur un écran, lu par un autre (D178 2b)
 * =============================================================================
 * **POURQUOI UNE MÉMOIRE ET PAS UN PARAMÈTRE DE ROUTE.** Le choix d'un pays ou
 * d'une ville se fait sur un écran POUSSÉ (`CityPicker`, page pleine — le geste
 * natif du dépôt depuis le lot « publier un trajet », A207), et le résultat est
 * attendu par l'écran du dessous.
 *
 * Le passer par `router.back()` avec des paramètres ne marche pas : `expo-router`
 * ne rend rien à l'écran précédent. Le passer par l'URL de retour en ferait une
 * adresse — *une donnée personnelle dans une adresse est une donnée qui finit
 * dans un journal.* Même motif que `search-draft.ts` (D103) et
 * `booking-draft.ts` : une mémoire de processus, et le même registre de
 * nettoyage de session.
 *
 * ── CE QU'ELLE N'EST PAS ────────────────────────────────────────────────────
 * Ce n'est pas l'état du formulaire. L'écran Profil garde le sien dans un
 * `useState` ordinaire ; cette mémoire ne porte QUE ce qu'un autre écran a
 * choisi, et elle est vidée dès que l'écran l'a lu. *Une mémoire qui garde plus
 * que son objet devient une seconde source de vérité.*
 *
 * ── LE LIEU EST UN TOUT, ICI AUSSI ──────────────────────────────────────────
 * La règle serveur (`appliquerLeLieu`, D178) refuse une ville sans pays et un
 * pays sans ville. L'écran applique la MÊME règle avant d'envoyer — non pour se
 * substituer au serveur, mais pour ne pas lui faire refuser ce qu'on savait
 * incomplet. *Le serveur reste seul juge ; le client évite juste de lui poser
 * une question dont il connaît la réponse.*
 */
import { enregistrerUnOubli } from '@/lib/nettoyage-de-session';

/** Un lieu choisi : le pays et sa ville, avec l'identifiant Google s'il existe. */
export type LieuChoisi = {
  readonly pays: string;
  readonly codePays: string;
  readonly ville: string;
  readonly placeId: string;
};

/** Ce que l'écran de choix dépose, et que l'écran Profil ramasse UNE fois. */
let depot: Partial<LieuChoisi> | null = null;

/**
 * Le choix d'un pays : il **invalide la ville**, parce qu'une ville d'un autre
 * pays est fausse par construction.
 */
export function deposerLePays(pays: string, codePays: string): void {
  depot = { pays: pays.trim(), codePays: codePays.trim().toUpperCase(), ville: '', placeId: '' };
}

/**
 * Le choix d'une ville. Le pays du lieu choisi l'emporte quand Google le donne :
 * il vient du tiers, pas de la frappe.
 */
export function deposerLaVille(ville: string, placeId: string, codePays?: string, pays?: string): void {
  depot = {
    ...(depot ?? {}),
    ville: ville.trim(),
    placeId: placeId.trim(),
    ...(codePays && codePays.trim().length === 2
      ? { codePays: codePays.trim().toUpperCase() }
      : {}),
    ...(pays && pays.trim().length > 0 ? { pays: pays.trim() } : {}),
  };
}

/**
 * Ramasser le dépôt — et le VIDER. Deux raisons : l'écran ne doit pas réappliquer
 * le même choix à chaque reprise de focus, et *une fonction qui répond à une
 * question ne doit pas laisser l'état qui l'a provoquée* (CQS, leçon D88, ici
 * dans l'autre sens : la lecture consomme explicitement, elle ne ment pas).
 */
export function ramasserLeLieu(): Partial<LieuChoisi> | null {
  const lu = depot;
  depot = null;
  return lu;
}

/** Tout oublier — à la déconnexion : un lieu de vie est une donnée personnelle. */
export function oublierLeBrouillonDuProfil(): void {
  depot = null;
}

enregistrerUnOubli('profil-brouillon', oublierLeBrouillonDuProfil);

/* ══ Les règles PURES de l'envoi ═══════════════════════════════════════════ */

/** L'état du lieu dans le formulaire, tel que l'écran le tient. */
export type LieuDuFormulaire = {
  readonly codePays: string;
  readonly pays: string;
  readonly ville: string;
  readonly placeId: string;
};

/**
 * Ce qu'il faut envoyer au serveur pour ce lieu, comparé à ce qu'il porte déjà.
 *
 * Trois sorties, et elles correspondent une à une aux trois états que le serveur
 * accepte :
 *   • `null` → **rien n'a changé**, on n'envoie pas le lieu. Le piège inverse est
 *     réel : enregistrer son prénom ne doit pas effacer un lieu qu'on n'a pas
 *     touché ;
 *   • `{ countryCode: null }` → **effacement** du lieu entier ;
 *   • les quatre champs → écriture complète.
 *
 * Et une quatrième réponse possible : `'incomplet'`, quand il y a un pays sans
 * ville ou l'inverse. L'écran le DIT au membre au lieu de laisser le serveur
 * refuser — même règle, dite plus tôt.
 */
export type EnvoiDuLieu =
  | null
  | 'incomplet'
  | { readonly countryCode: null }
  | {
      readonly countryCode: string;
      readonly country: string | null;
      readonly city: string;
      readonly cityPlaceId: string | null;
    };

export function envoiDuLieu(
  forme: LieuDuFormulaire,
  serveur: { readonly countryCode: string | null; readonly city: string | null }
): EnvoiDuLieu {
  const code = forme.codePays.trim().toUpperCase();
  const ville = forme.ville.trim();
  const codeServeur = (serveur.countryCode ?? '').trim().toUpperCase();
  const villeServeur = (serveur.city ?? '').trim();

  if (code === codeServeur && ville === villeServeur) return null;
  if (code.length === 0 && ville.length === 0) return { countryCode: null };
  if (code.length !== 2 || ville.length === 0) return 'incomplet';

  return {
    countryCode: code,
    country: forme.pays.trim() || null,
    city: ville,
    cityPlaceId: forme.placeId.trim() || null,
  };
}
