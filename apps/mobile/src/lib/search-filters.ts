/**
 * search-filters.ts — les filtres de recherche, tels que le CONTRAT les nomme.
 * ============================================================================
 * D102 2A — zéro import, et c'est la raison d'être du fichier. Ces listes
 * vivaient d'abord dans `lib/api/search.api.ts`, qui tire le client HTTP,
 * lequel remonte jusqu'à `expo-constants` : une fiche ne pouvait pas les lire
 * (le harnais est `testEnvironment: node`, sans transformation Expo — frontière
 * assumée d'A223 : une règle qu'on veut tester SORT de l'écran).
 *
 * Les familles sont la TROISIÈME copie de la même liste (contrat
 * `PARCEL_FAMILIES`, site `SEARCH_FAMILIES`, ici). Les deux premières
 * existaient déjà sans que rien ne les compare : une famille ajoutée au
 * serveur et oubliée sur un front disparaîtrait de ses filtres, sans erreur et
 * sans log. Une fiche confronte désormais les trois, le contrat lu au
 * `readFileSync` et jamais importé (D93).
 */

import { CIBLE_TACTILE_MINIMALE } from './icones';

export const SEARCH_FAMILIES = [
  'DOCUMENTS_PAPERS',
  'CLOTHES_TEXTILE',
  'FOOD_DRY_SEALED',
  'ELECTRONICS_DEVICES',
  'COSMETICS_CARE',
  'PARTS_TOOLS',
  'TOYS_CHILDCARE',
  'MISC_ACCESSORIES',
] as const;
export type SearchFamily = (typeof SEARCH_FAMILIES)[number];

/** Les quatre signaux de confiance, dans l'ordre du panneau du site. */
export const TRUST_FILTERS = [
  'superTripper',
  'profileVerified',
  'instantBooking',
  'verifiedTicket',
] as const;
export type TrustFilter = (typeof TRUST_FILTERS)[number];

/* ══ La géométrie d'une pastille (D262 2A/2B) ════════════════════════════ */

/**
 * **LA CIBLE TACTILE SE CALCULE, ELLE NE SE RECOPIE PAS.**
 *
 * Les pastilles de confiance et de familles portaient `minHeight: 34` sans
 * `hitSlop`, alors que le dépôt nomme sa cible depuis D105 :
 * `CIBLE_TACTILE_MINIMALE = 48` dans `lib/icones.ts`. **Trois fichiers
 * l'importaient, et aucun n'était un écran** — *une source de vérité qu'on
 * n'importe pas est un commentaire* (D110).
 *
 * **Et le remède n'est PAS `minHeight: 48`.** `icones.ts` écrit lui-même que
 * « le GLYPHE est plus petit que sa cible — c'est la zone tactile qui porte le
 * minimum, jamais le dessin », et `back-affordance.ts` l'applique déjà (icône
 * de 22 + `hitSlop` de 12). Ici le DESSIN fait 44 — la cible d'Apple, et le mot
 * même de R13.2 (« 44 pt / 48 dp ») — et la marge porte le reste.
 *
 * `MARGE_TACTILE_DE_PASTILLE` est **DÉRIVÉE**, jamais écrite : si la constante
 * du dépôt bouge, la marge suit. *Ce qui empêche une charte de se défaire n'est
 * pas la mémoire, c'est la structure* (D105 — le `BackButton` sans prop
 * `size`).
 */

/** Le DESSIN d'une pastille : 44 pt, la cible d'Apple (HIG). */
export const HAUTEUR_DE_PASTILLE = 44;

/**
 * Ce qu'il manque pour atteindre la cible de Material, réparti de part et
 * d'autre. Vaut 2 — soit **exactement la moitié de l'écart entre pastilles**
 * (`Spacing.one`, 4) : les zones tactiles se touchent **sans se chevaucher**.
 * Deux cibles qui se recouvrent rendent un toucher ambigu, et une fiche
 * l'interdit.
 */
export const MARGE_TACTILE_DE_PASTILLE = (CIBLE_TACTILE_MINIMALE - HAUTEUR_DE_PASTILLE) / 2;

/** L'écart entre deux pastilles, en points. Recopié de `Spacing.one` —
 *  `constants/theme.ts` n'est pas pur, et la fiche doit pouvoir lire ceci. */
export const ECART_ENTRE_PASTILLES = 4;
