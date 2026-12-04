/**
 * alerte-brouillon.ts — le brouillon d'une alerte, partagé entre l'écran et ses
 * pages poussées (D197).
 * ==============================================================================
 * Même motif que `search-draft.ts`, et pour la même raison : les deux villes se
 * choisissent dans de VRAIES pages qui glissent depuis la droite (le motif natif
 * des deux OS), et *une page poussée ne RETOURNE pas de valeur* — `revenir()` ne
 * transporte rien.
 *
 * D'où ce brouillon EN MÉMOIRE de processus. La page écrit, se referme, l'écran
 * lit. L'app tuée = le brouillon disparaît, comme un formulaire abandonné :
 * c'est voulu, ce n'est pas une préférence à persister.
 *
 * ── CE QU'IL NE CONTIENT PAS ────────────────────────────────────────────────
 * Aucune date calculée. Le brouillon garde le CHOIX (« 3 mois ») et, pour le
 * choix personnalisé, les deux bornes saisies ; la traduction en fenêtre est une
 * règle, et elle vit dans `@packages/alertes/periode`, partagée avec le site.
 * *Un brouillon garde ce que le membre a dit, pas ce qu'on en déduit.*
 */
import type { ChoixDePeriode } from '@packages/alertes/periode';

import { enregistrerUnOubli } from '@/lib/nettoyage-de-session';

/** Un lieu choisi — la forme que le sélecteur natif produit. */
export type LieuChoisi = {
  ville: string;
  pays: string | null;
  codePays: string | null;
  placeId: string | null;
  lat: number | null;
  lng: number | null;
};

export type BrouillonDAlerte = {
  depart: LieuChoisi | null;
  arrivee: LieuChoisi | null;
  periode: ChoixDePeriode;
  /** Les deux bornes du choix « personnalisé », en ISO. */
  debutChoisi: string | null;
  finChoisie: string | null;
  villesProches: boolean;
  parEmail: boolean;
};

/**
 * Les deux bascules commencent ALLUMÉES, comme sur le site.
 *
 * Une alerte dont l'e-mail serait éteint par défaut ne préviendrait personne :
 * le membre croirait avoir demandé à être prévenu. *Un réglage par défaut qui
 * annule l'objet du geste n'est pas un réglage prudent, c'est un piège.*
 */
const VIDE: BrouillonDAlerte = {
  depart: null,
  arrivee: null,
  periode: '3mois',
  debutChoisi: null,
  finChoisie: null,
  villesProches: true,
  parEmail: true,
};

let brouillon: BrouillonDAlerte = VIDE;
const abonnes = new Set<() => void>();

function prevenir(): void {
  for (const abonne of abonnes) abonne();
}

/** `useSyncExternalStore` exige une référence STABLE tant que rien ne change. */
export function lireLeBrouillon(): BrouillonDAlerte {
  return brouillon;
}

export function ecrireDansLeBrouillon(patch: Partial<BrouillonDAlerte>): void {
  brouillon = { ...brouillon, ...patch };
  prevenir();
}

/** Après une création réussie, et à la sortie de session. */
export function viderLeBrouillon(): void {
  brouillon = VIDE;
  prevenir();
}

export function sAbonnerAuBrouillon(abonne: () => void): () => void {
  abonnes.add(abonne);
  return () => {
    abonnes.delete(abonne);
  };
}

/**
 * Cette mémoire part avec la session. L'inscription se fait au CHARGEMENT du
 * module, pas dans un composant : *un module jamais importé n'a aucun état à
 * vider*, et c'est l'invariant voulu.
 */
enregistrerUnOubli('alerte-brouillon', viderLeBrouillon);
