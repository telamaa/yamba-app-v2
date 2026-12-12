import { MANGO } from "@/lib/charte-de-couleurs";

// apps/user-ui/src/components/layout/header/header.constants.ts

/**
 * Tokens partagés du Header.
 * Source unique pour les couleurs et seuils utilisés dans tous les sous-composants.
 */
export const HEADER_COLORS = {
  mango: MANGO.repos,
  mangoTint: MANGO.fondClair,
  teal: "#0F766E",
  tealDark: "#2DD4BF",
  /**
   * **R39.3 / D308 — `red-600`, PAS `red-500`.** La pastille « 99+ » écrit du
   * blanc dessus : `#EF4444` rend **3,76:1**, sous le seuil d'un texte (4,5:1).
   * `#DC2626` rend **4,83:1**. *Un fond de pastille se choisit avec l'encre
   * qu'il portera, jamais seul.*
   */
  danger: "#DC2626",
} as const;

/** Hauteur fixe du Header (matche `pt-[78px]` du layout). */
export const HEADER_HEIGHT_PX = 78;

/** Seuil scroll en px à partir duquel le header passe en mode compact. */
export const HEADER_COMPACT_SCROLL_THRESHOLD = 8;

/** Z-index du header et de ses overlays. */
export const HEADER_Z_INDEX = 100;
