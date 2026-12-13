/**
 * titre-de-section.ts — l'en-tête d'une section du tableau de bord (R38.6, D305)
 * ==============================================================================
 * **Pur, zéro import** : frontière A224.
 *
 * ── POURQUOI CE FICHIER EXISTE ───────────────────────────────────────────────
 * Mesuré le 12/12/2026 : `text-[11px] font-medium uppercase tracking-wider`
 * — le littéral tel qu'il était CE JOUR-LÀ. R40.2 l'avait réécrit en `text-mention`
 * et R40.3 l'aurait réécrit en `text-badge` : *un renommage global traverse les
 * commentaires, et réécrire une mesure DATÉE la falsifie.*
 * vivait dans **cinq** fichiers du tableau de bord — `HomeClient`,
 * `HomeQuickLinks`, `DashboardSidebar`, `TripsClient`, `ShipmentsClient` — et
 * **deux d'entre eux portaient les deux gris PERMUTÉS**.
 *
 * C'est `max-w-7xl` de D110 en version colorée : *une chaîne recopiée cinq fois
 * n'est pas une valeur, c'est une décision de design qui n'a pas trouvé son
 * domicile* — et une source de vérité qu'on n'importe pas est un commentaire.
 *
 * ── CE QUE LA PERMUTATION COÛTAIT, MESURÉ CONTRE LE FOND ─────────────────────
 * | la paire | thème clair | thème sombre |
 * |---|---|---|
 * | `text-slate-500 dark:text-slate-400` (3 fichiers) | **4,76:1** | **7,87:1** |
 * | `text-slate-500 dark:text-slate-400` (2 fichiers) | **2,56:1** | **4,24:1** |
 *
 * La seconde **échoue AA (4,5:1) des deux côtés**. Et **2,56:1 est le chiffre
 * exact** que `barre-mobile-du-site.ts` cite pour le défaut que D249 a corrigé
 * dans la barre d'onglets : *deux valeurs justes posées du mauvais côté donnent
 * un défaut qu'aucune relecture de palette ne voit — il faut mesurer contre le
 * FOND.* Un défaut corrigé dans un composant ne protège pas ses jumeaux : on
 * COMPTE les copies (D88, A224 lot 4).
 *
 * ── ET LA TAILLE SUIT LE PLANCHER ───────────────────────────────────────────
 * 11 px coiffait des listes écrites à 13 et 14 px. *Un en-tête écrit plus petit
 * que tout ce qu'il coiffe n'est pas une hiérarchie, c'est une signature.* Il est
 * au plancher (`text-xs`, D298) ; ce qui le distingue reste la CAPITALE et
 * l'interlettrage, qui sont des signaux de rôle, pas de taille.
 */

/** Le gris de l'en-tête, du côté où il passe AA : 4,76:1 en clair, 7,87:1 en sombre. */
export const GRIS_DU_TITRE = "text-slate-500 dark:text-slate-400";

/**
 * **L'en-tête d'une section du tableau de bord.** Un seul domicile, et une fiche
 * interdit le littéral ailleurs.
 */
export const CLASSE_DU_TITRE_DE_SECTION =
  `text-xs font-medium uppercase tracking-wider ${GRIS_DU_TITRE}` as const;

/**
 * La paire INTERDITE, nommée pour que la fiche la cherche par ce qu'elle EST et
 * non par une orthographe : *on vise un usage, jamais une orthographe.*
 */
export const PAIRE_PERMUTEE = "text-slate-500 dark:text-slate-400";
