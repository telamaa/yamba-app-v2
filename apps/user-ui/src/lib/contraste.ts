/**
 * contraste.ts — LE CONTRASTE SE CALCULE, IL NE SE CITE PAS (D208, porté au site)
 * ================================================================================
 * **Le mobile a ce module depuis D208 ; le site, non.** Ici, les rapports de
 * contraste vivaient dans des commentaires — « 4,69 : 1 », « le mangue au repos
 * manque de contraste » — c'est-à-dire sous la forme qui ne rougit jamais.
 *
 * *Un seuil d'accessibilité cité dans un commentaire se périme ; un seuil
 * calculé rougit.*
 *
 * ── POURQUOI UNE COPIE, ET NON UN IMPORT ────────────────────────────────────
 * Importer `apps/mobile/src/lib/couleurs.ts` d'ici ferait du mobile une
 * dépendance de BUILD du site (`targetDefaults.test.dependsOn = ["^build"]`,
 * D93). Le dépôt duplique donc ses règles pures d'un front à l'autre — neuf
 * paires à ce jour — et une fiche compare les deux CORPS.
 *
 * La formule : WCAG 2.1 §1.4.3. Chaque canal sRGB est linéarisé (seuil 0,04045,
 * exposant 2,4), puis le rapport vaut (L_clair + 0,05) / (L_sombre + 0,05).
 */

/** Le rapport minimal d'un TEXTE normal sur son fond (WCAG 2.1 AA, §1.4.3). */
export const SEUIL_AA_TEXTE = 4.5;

/** Le rapport minimal d'un composant d'interface, icône comprise (§1.4.11). */
export const SEUIL_AA_GRAND = 3;

function canal(octet: number): number {
  const v = octet / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/**
 * La luminance relative d'une couleur sRGB notée `#rrggbb`.
 *
 * Refuse toute autre notation plutôt que de rendre un nombre faux : un
 * `rgba(…)` donnerait `NaN`, et **toute comparaison avec `NaN` est fausse**,
 * donc un seuil le laisserait passer en silence (A224 lot 3).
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
