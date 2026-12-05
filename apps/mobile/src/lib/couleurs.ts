/**
 * couleurs.ts — le contraste se CALCULE, il ne se cite pas (D208)
 * ================================================================
 * **POURQUOI CE MODULE EXISTE.** Trois lots ont cité un rapport de contraste
 * dans un commentaire : D203 (« `#FFFFFF` sur `#FF9900` donne 2,14 : 1 »),
 * D178 2b, D109. Un nombre écrit dans une phrase ne rougit jamais — il se
 * périme le jour où quelqu'un change la teinte au-dessus de lui. Mesuré le
 * 05/12 : le blanc sur mangue avait **survécu** dans le kit d'envoi, et les
 * deux rouges de refus échouaient sur le thème sombre depuis toujours.
 *
 * *Un seuil d'accessibilité cité dans un commentaire se périme ; un seuil
 * calculé rougit.*
 *
 * ── PUR, ZÉRO IMPORT ────────────────────────────────────────────────────────
 * Le harnais `node` d'A223 doit pouvoir l'éprouver, et `constants/theme.ts`
 * tire `react-native` et `@/global.css`. Les valeurs de marque y sont donc
 * RECOPIÉES, et une fiche les confronte à l'original — le motif de
 * `gabarit-de-page.ts` (D201) et de `search-filters.ts` (D102).
 *
 * ── LA FORMULE ──────────────────────────────────────────────────────────────
 * WCAG 2.1, §1.4.3. La luminance relative linéarise chaque canal sRGB
 * (seuil 0,04045, exposant 2,4), puis le rapport vaut (L_clair + 0,05) /
 * (L_sombre + 0,05). Le 0,05 modélise la lumière ambiante réfléchie par
 * l'écran : sans lui, deux noirs purs auraient un rapport infini.
 */

/** Le rapport minimal d'un TEXTE normal sur son fond (WCAG 2.1 AA, §1.4.3). */
export const SEUIL_AA_TEXTE = 4.5;

/**
 * Le rapport minimal d'un GRAND texte, et d'un composant d'interface
 * (§1.4.11) : une icône porteuse de sens, la bordure d'un champ actif.
 */
export const SEUIL_AA_GRAND = 3;

/** Recopié de `Brand.mango`. La surface de marque, claire dans les DEUX thèmes. */
export const MANGUE = '#FF9900';

/** Recopié de `Brand.teal`. La seconde couleur de la charte. */
export const TEAL = '#0F766E';

/** Recopié de `Brand.encreSurMangue`. L'encre de cette surface, et la seule. */
export const ENCRE_SUR_MANGUE = '#1A1A1A';

/** Recopiés de `Colors.light` / `Colors.dark` — les quatre fonds à éprouver. */
export const FONDS = {
  clair: { page: '#ffffff', element: '#F0F0F3' },
  sombre: { page: '#000000', element: '#212225' },
} as const;

/**
 * Le rouge d'un refus, PAR THÈME.
 *
 * Recopiés du ton `alerte` de `ton-du-statut.ts`, qui avait déjà tranché la
 * question pour les pastilles d'état. *On ne choisit pas une couleur quand le
 * dépôt en a déjà arbitré une pour le même sens.*
 */
export const REFUS = { clair: '#B91C1C', sombre: '#FCA5A5' } as const;

function canal(octet: number): number {
  const v = octet / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/**
 * La luminance relative d'une couleur sRGB notée `#rrggbb`.
 *
 * Refuse toute autre notation plutôt que de rendre un nombre faux : un
 * `rgba(…)` passé ici donnerait `NaN`, et **toute comparaison avec `NaN` est
 * fausse**, donc un seuil le laisserait passer en silence (A224 lot 3).
 */
export function luminanceRelative(hex: string): number {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
    throw new Error(`luminanceRelative : « ${hex} » n'est pas un #rrggbb.`);
  }
  const n = Number.parseInt(hex.slice(1), 16);
  return (
    0.2126 * canal((n >> 16) & 0xff) +
    0.7152 * canal((n >> 8) & 0xff) +
    0.0722 * canal(n & 0xff)
  );
}

/** Le rapport de contraste entre deux couleurs, de 1 (identiques) à 21. */
export function contraste(a: string, b: string): number {
  const la = luminanceRelative(a);
  const lb = luminanceRelative(b);
  const haut = Math.max(la, lb);
  const bas = Math.min(la, lb);
  return (haut + 0.05) / (bas + 0.05);
}

/** Ce texte est-il lisible sur ce fond, au sens d'AA ? */
export function lisible(encre: string, fond: string, seuil: number = SEUIL_AA_TEXTE): boolean {
  return contraste(encre, fond) >= seuil;
}
