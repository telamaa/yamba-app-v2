/**
 * voyageur-brouillon.ts — l'adresse choisie sur un écran, lue par l'autre (R21.1, D274)
 * ================================================================================
 * **POURQUOI UNE MÉMOIRE ET PAS UN PARAMÈTRE DE ROUTE.** L'adresse du profil
 * Voyageur se choisit sur un écran POUSSÉ (`CityPicker`, page pleine, genre
 * `adresses` — le geste du dépôt depuis A207), et le résultat est attendu par le
 * formulaire du dessous.
 *
 * `expo-router` ne rend rien à l'écran précédent par `router.back()`, et le
 * passer par l'URL de retour en ferait une adresse — *une donnée personnelle
 * dans une adresse est une donnée qui finit dans un journal* (D263, qui a trouvé
 * exactement cela dans le journal du gateway). Même motif que
 * `profil-brouillon.ts`, `search-draft.ts` et `publish-draft.ts`.
 *
 * ── CE QU'ELLE N'EST PAS ────────────────────────────────────────────────────
 * Ce n'est **pas** l'état du formulaire : celui-ci vit dans un `useState`
 * ordinaire. Cette mémoire ne porte QUE ce qu'un autre écran a choisi, et elle
 * est vidée dès que le formulaire l'a lue. *Une mémoire qui garde plus que son
 * objet devient une seconde source de vérité.*
 *
 * Et elle ne garde **jamais** le brouillon entre deux sessions : l'adresse
 * personnelle d'un membre n'a aucune raison de survivre à une déconnexion. Elle
 * s'inscrit donc au registre de nettoyage, comme ses quatre sœurs.
 */
import { enregistrerUnOubli } from '@/lib/nettoyage-de-session';

import type { AdresseChoisie } from '@/lib/profil-voyageur';

/** Ce que l'écran de choix dépose, et que le formulaire ramasse UNE fois. */
let depot: AdresseChoisie | null = null;

/**
 * Déposer l'adresse choisie.
 *
 * **Le nom est posé tout de suite, le détail arrive après** : l'écran de choix
 * se referme sur le libellé sans attendre le réseau, et enrichit ensuite — même
 * règle que `publish-trip/place.tsx`. *Faire patienter sur un réseau lent pour
 * un confort, c'est payer deux fois : l'attente, et l'échec possible.* D'où le
 * fusionnement plutôt que le remplacement.
 */
export function deposerLAdresse(adresse: AdresseChoisie): void {
  depot = { ...(depot ?? {}), ...adresse };
}

/**
 * Ramasser l'adresse, **une seule fois**.
 *
 * Elle est effacée à la lecture : si le formulaire se remonte, il ne doit pas
 * se croire modifié par un choix qu'il a déjà appliqué — le défaut de reprise
 * automatique que D106 a payé sur la recherche.
 */
export function ramasserLAdresse(): AdresseChoisie | null {
  const lu = depot;
  depot = null;
  return lu;
}

/** Vider la mémoire sans la lire — pour le nettoyage de session. */
export function oublierLAdresseDuVoyageur(): void {
  depot = null;
}

enregistrerUnOubli('voyageur-brouillon', oublierLAdresseDuVoyageur);
