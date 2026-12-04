/**
 * favoris-state.ts — le cœur d'un favori a UN domicile (D148 1A)
 * ==============================================================
 * Même motif que `booking-draft.ts`, `search-draft.ts` et `payment-choice.ts` :
 * une mémoire de processus, des abonnés prévenus à chaque écriture, lue par
 * `useSyncExternalStore`. **Zéro dépendance nouvelle** — on n'introduit pas un
 * cache de requêtes pour un booléen par trajet.
 *
 * ── CE QUE LE DÉFAUT ÉTAIT, ET POURQUOI IL FAISAIT TROIS SYMPTÔMES ──────────
 * Le cœur était tenu par un `useState` **local à chaque carte**
 * (`favoriteOverride`), et l'écran Favoris chargeait une fois dans un
 * `useState`. L'optimisme marchait donc dans la carte touchée et ne pouvait
 * **rien propager** :
 *   ① le trajet mis en favori n'apparaissait pas dans Favoris ;
 *   ② retiré depuis Favoris, il restait affiché, cœur décoché ;
 *   ③ l'onglet Voyageurs avait le même mal, pour la même raison.
 * *Trois symptômes, une seule cause* — et c'est la maladie de D106.
 *
 * ── POURQUOI DES PRIMITIVES, ET PAS UN OBJET ────────────────────────────────
 * `useSyncExternalStore` compare l'instantané avec `Object.is` : rendre un
 * objet neuf à chaque appel provoque une **boucle de rendu infinie**. Les
 * lectures rendent donc `boolean | null` et `number`, jamais une carte ni un
 * tableau. C'est la contrainte qui décide de toute la forme de ce fichier.
 *
 * ── CE QUE CETTE MÉMOIRE N'EST PAS ──────────────────────────────────────────
 * Ce n'est **pas un cache** : elle ne dédoublonne aucune requête et s'efface au
 * redémarrage. C'est assumé — un booléen par trajet se redemande, et le
 * serveur reste seul juge (`isFavorite` vient de lui). Elle ne porte que
 * l'**écart** entre ce que le serveur a dit et ce que le membre vient de faire.
 *
 * *Une fonction qui répond à une question n'écrit jamais* (CQS, leçon D88) :
 * les lectures ci-dessous sont pures, et la normalisation se fait dans un effet.
 */
import { enregistrerUnOubli } from '@/lib/nettoyage-de-session';
import { useSyncExternalStore } from 'react';

/** L'écart local : `true` = mis en favori, `false` = retiré, absent = rien dit. */
const ecarts = new Map<string, boolean>();

/**
 * Les abonnés. Un compteur de version accompagne la carte pour que les écrans
 * qui lisent PLUSIEURS trajets (la liste) aient un instantané primitif stable.
 */
const listeners = new Set<() => void>();
let version = 0;

function emit(): void {
  version += 1;
  for (const listener of listeners) listener();
}

export function subscribeFavoris(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Un entier qui change à chaque écriture — l'instantané des écrans de liste. */
export function versionDesFavoris(): number {
  return version;
}

/** L'écart local pour ce trajet, ou `null` si le membre n'a rien fait ici. */
export function lireLEcart(tripId: string): boolean | null {
  const v = ecarts.get(tripId);
  return v === undefined ? null : v;
}

/**
 * Le membre a touché le cœur. Écriture SILENCIEUSE si rien ne change : pas
 * d'écriture inutile, donc pas de rendu inutile.
 */
export function poserLEcart(tripId: string, favori: boolean): void {
  if (ecarts.get(tripId) === favori) return;
  ecarts.set(tripId, favori);
  emit();
}

/**
 * Oublier l'écart — **c'est le retour en arrière**, et c'est aussi l'annulation
 * du toast. Rendre la main au serveur plutôt que d'inverser l'écart : inverser
 * supposerait qu'on connaît l'état d'origine, alors que la carte le porte déjà
 * (`trip.isFavorite`). *On n'invente pas une vérité qu'on a déjà sous la main.*
 */
export function oublierLEcart(tripId: string): void {
  if (!ecarts.has(tripId)) return;
  ecarts.delete(tripId);
  emit();
}

/**
 * Tout oublier — appelé à la déconnexion, comme `forgetLastSearch` (D106).
 *
 * Un favori dit quelque chose de celui qui l'a posé : il n'a pas à survivre à
 * sa sortie, ni à s'afficher au visiteur suivant sur le même téléphone.
 */
export function oublierTousLesFavoris(): void {
  if (ecarts.size === 0) return;
  ecarts.clear();
  emit();
}

/**
 * L'état à AFFICHER : l'écart local s'il existe, sinon ce que le serveur a dit.
 *
 * Pure — elle n'écrit rien et ne s'abonne à rien. C'est `useFavori` qui
 * s'abonne ; celle-ci sert aussi aux fiches et aux écrans de liste.
 */
export function estFavori(tripId: string, duServeur: boolean | undefined): boolean {
  return lireLEcart(tripId) ?? duServeur ?? false;
}

/**
 * Le cœur d'un trajet, suivi dans TOUS les écrans qui le montrent.
 *
 * L'instantané est un **booléen**, donc stable par valeur : `useSyncExternalStore`
 * ne rend que si la réponse change vraiment, même si la version a bougé pour un
 * autre trajet.
 */
export function useFavori(tripId: string, duServeur: boolean | undefined): boolean {
  const lire = () => estFavori(tripId, duServeur);
  return useSyncExternalStore(subscribeFavoris, lire, lire);
}

/**
 * Pour les écrans de LISTE : la version, qui change à chaque écriture.
 *
 * Un écran qui montre vingt trajets ne peut pas appeler vingt `useFavori` (le
 * nombre de hooks doit être stable). Il lit donc la version, puis filtre avec
 * `estFavori`, qui est pure.
 */
export function useVersionDesFavoris(): number {
  return useSyncExternalStore(subscribeFavoris, versionDesFavoris, versionDesFavoris);
}

/**
 * P0 — cette mémoire part avec la session : un favori est une propriété de la PERSONNE, contrairement au thème qui est une propriété de l'appareil (D147).
 * L'inscription se fait au CHARGEMENT du module, pas dans un composant : un
 * module jamais importé n'a aucun état à vider, et c'est l'invariant voulu.
 */
enregistrerUnOubli('favoris-state', oublierTousLesFavoris);
