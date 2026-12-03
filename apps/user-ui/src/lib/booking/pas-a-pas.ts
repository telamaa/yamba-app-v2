/**
 * pas-a-pas.ts — les quatre étapes de la réservation, en un seul endroit (D164 1C)
 * ================================================================================
 * **Pur, zéro import.** La liste des étapes et la façon de les ANNONCER vivaient en
 * double : `STEP_KEYS` était recopié à l'identique dans `BookingStepperMobile.tsx` et
 * `BookingStepperDesktop.tsx`. Deux copies d'une liste ordonnée, c'est une divergence qui
 * attend son tour — *et on ne compte pas les copies en lisant un fichier* (D110, D105).
 *
 * ── CE QUI N'EST PAS ICI, ET POURQUOI ──────────────────────────────────────────────────
 * Aucune traduction. `etiquetteDuPasAPas` reçoit des textes **déjà traduits** et se
 * contente de les joindre : la règle est le JOINT, pas les mots. C'est ce qui permet de
 * l'éprouver dans un harnais qui n'a ni React ni next-intl (frontière A224).
 */

/** Les quatre étapes, DANS L'ORDRE. L'ordre est la règle : il nomme l'étape 1. */
export const ETAPES_DE_RESERVATION = ['parcel', 'recipient', 'charter', 'payment'] as const;

export type CleDEtape = (typeof ETAPES_DE_RESERVATION)[number];

/** Combien d'étapes. Dérivé, jamais écrit en chiffre — un 4 recopié est un 4 qui mentira. */
export const NOMBRE_DETAPES = ETAPES_DE_RESERVATION.length;

/**
 * La clé de l'étape numéro `n` (1 → 4, comme l'affichage, pas comme un tableau).
 *
 * **Totale et bornée** : hors plage, on rend la première étape plutôt que `undefined`.
 * *Un pas-à-pas qui reçoit un numéro absurde doit afficher quelque chose de faux mais
 * lisible, jamais un écran vide* — c'est la doctrine de D163 sur l'icône inconnue.
 */
export function cleDEtape(numero: number): CleDEtape {
  const index = Math.trunc(numero) - 1;
  return ETAPES_DE_RESERVATION[index] ?? ETAPES_DE_RESERVATION[0];
}

/**
 * **L'ÉTIQUETTE ACCESSIBLE DU PAS-À-PAS.**
 *
 * Le pas-à-pas du téléphone écrivait le compte à l'écran (« Colis · étape 1 sur 4 ») à
 * côté de quatre pastilles numérotées : *trois fois la même chose pour l'œil*. Celui du
 * bureau ne l'écrivait **nulle part** — donc jamais pour un lecteur d'écran, puisqu'une
 * pastille colorée n'annonce rien.
 *
 * Le compte quitte l'écran et rejoint l'étiquette, sur les DEUX fronts : *une information
 * qui n'existe que pour l'œil est absente pour une partie des lecteurs.*
 *
 * La virgule n'est pas décorative : elle fait marquer une pause aux lecteurs d'écran, là
 * où un ` · ` se lit « point médian » ou ne se lit pas du tout.
 */
export function etiquetteDuPasAPas(nomDeLEtape: string, compteDesEtapes: string): string {
  const nom = nomDeLEtape.trim();
  const compte = compteDesEtapes.trim();
  if (nom === '') return compte;
  if (compte === '') return nom;
  return `${nom}, ${compte}`;
}
