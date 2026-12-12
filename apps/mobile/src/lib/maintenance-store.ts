/**
 * maintenance-store.ts — un seul endroit le sait, un seul endroit le dit (R32.5, D293)
 * =====================================================================================
 * **Pourquoi une mémoire de module et non un contexte React.**
 *
 * C'est `client.ts` qui apprend la maintenance — au moment où un refus arrive —
 * et `client.ts` n'est pas un composant. Le motif est celui de
 * `publish-draft.ts`, `booking-draft.ts` et `search-draft.ts` : un objet, un
 * `Set` d'abonnés, `useSyncExternalStore`. *Une donnée que du code non-React
 * produit n'a pas sa place dans un contexte React.*
 *
 * **Et il n'y a qu'UN endroit qui l'affiche**, parce que la condition est
 * globale : trente écrans écrivent, et les faire tous réagir serait trente
 * copies d'un même message — le défaut que D166 a compté (dix-huit endroits
 * affichant l'anglais du serveur). *Une condition globale se dit à un seul
 * endroit.*
 */
import { useSyncExternalStore } from 'react';

import type { EtatDeMaintenance } from '@/lib/maintenance';

let etat: EtatDeMaintenance | null = null;
const abonnes = new Set<() => void>();

function prevenir() {
  abonnes.forEach((abonne) => abonne());
}

/** La MÊME référence tant que rien n'a changé — contrat de `useSyncExternalStore`. */
export function getMaintenance(): EtatDeMaintenance | null {
  return etat;
}

export function subscribeMaintenance(abonne: () => void): () => void {
  abonnes.add(abonne);
  return () => {
    abonnes.delete(abonne);
  };
}

/**
 * **Un refus de maintenance vient d'arriver.**
 *
 * Idempotent par comparaison de VALEUR : deux refus identiques ne réveillent
 * pas l'arbre. *Une écriture qui repose la même valeur réveille tout l'arbre
 * pour rien* — le défaut payé par D286 sur les mesures de pastilles.
 */
export function signalerUneMaintenance(nouveau: EtatDeMaintenance): void {
  if (etat !== null && etat.message === nouveau.message && etat.minutes === nouveau.minutes) return;
  etat = nouveau;
  prevenir();
}

/**
 * **Une écriture a réussi : c'est fini.**
 *
 * *Le signal de fin d'un état est souvent le succès de ce qu'il empêchait.*
 * Sans effet quand il n'y avait rien à lever — même raison que ci-dessus.
 */
export function leverLaMaintenance(): void {
  if (etat === null) return;
  etat = null;
  prevenir();
}

export function useMaintenance(): EtatDeMaintenance | null {
  return useSyncExternalStore(subscribeMaintenance, getMaintenance, getMaintenance);
}
