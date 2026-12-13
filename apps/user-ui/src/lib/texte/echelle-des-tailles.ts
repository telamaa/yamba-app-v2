/**
 * echelle-des-tailles.ts — l'échelle des tailles de texte du site (R40, D312)
 * ===========================================================================
 * **Pur, zéro import** : frontière A224. Troisième module de la famille, après
 * `plancher-de-lisibilite.ts` (assez grand) et `contraste-des-textes.ts` (assez
 * contrasté) — *un texte se lit s'il est assez grand, assez contrasté, et s'il
 * appartient à une échelle ; les trois règles ont la même forme.*
 *
 * ── CE QUE LA MESURE A TROUVÉ, LE 13/12/2026 ────────────────────────────────
 * **24 tailles distinctes écrites en dur, 1 323 occurrences**, et l'échelle de
 * Tailwind contournée presque partout. *On ne compte pas une dette par la valeur
 * qui choque, on la compte par ce qui n'a pas de nom.*
 *
 * **Et 513 de ces 1 323 étaient EXACTEMENT l'échelle de Tailwind**, écrite en
 * valeur arbitraire : `text-[12px]` ×302, `[14px]` ×163, `[16px]` ×21, `[18px]`
 * ×10, `[20px]` ×11, `[24px]` ×2, `[30px]` ×4. *Une valeur arbitraire qui vaut
 * exactement un jeton n'est pas un choix, c'est un jeton qu'on n'a pas employé.*
 *
 * ── ET L'ÉQUIVALENCE A ÉTÉ VÉRIFIÉE DANS LE RENDU ───────────────────────────
 * Elle dépend du `font-size` de la racine : la supposer, c'est parier sur une
 * valeur qu'on n'a pas lue. Mesuré dans Chrome — racine **16 px** — puis gelé
 * ici, et une fiche le recalcule depuis le thème de Tailwind.
 */

/** Les pas de l'échelle de Tailwind, en pixels, à racine 16 px. */
export const PAS_DE_TAILWIND: Readonly<Record<string, number>> = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  "2xl": 24,
  "3xl": 30,
  "4xl": 36,
  "5xl": 48,
};

/** Une taille en pixels tombe-t-elle exactement sur un pas de l'échelle ? */
export function pasDeLEchelle(px: number): string | null {
  for (const [nom, valeur] of Object.entries(PAS_DE_TAILWIND)) {
    if (valeur === px) return nom;
  }
  return null;
}

/**
 * **L'ÉCHELLE QUE LE SITE A INVENTÉE SANS LA NOMMER — dette de R40.**
 *
 * Les 15 valeurs restantes, avec leur compte au 13/12/2026. Elles n'ont **aucun**
 * équivalent dans l'échelle de Tailwind, donc les réduire **change l'apparence du
 * produit** : c'est un arbitrage de design, pas une correction, et il appartient
 * au propriétaire du produit.
 *
 * *Un lot qui mesure une dette et en rembourse la part sans risque vaut mieux
 * qu'un lot qui arbitre à la place de son propriétaire.*
 *
 * **Et le motif inscrit par D304 était faux pour 189 des 191 demi-unités** :
 * `12.5` ×140 et `13.5` ×49 ne sont pas des ajustements, c'est une **convention**.
 * Une valeur employée 140 fois a été choisie ; seule une valeur employée une fois
 * a été ajustée — et les deux singletons (`11.5`, `14.5`) ont donc été rangés.
 */
export const HORS_ECHELLE_AU_13_12: Readonly<Record<string, number>> = {
  "10": 39,
  "11": 34,
  "12.5": 140,
  "13": 401,
  "13.5": 49,
  "15": 86,
  "17": 16,
  "19": 12,
  "22": 19,
  "26": 5,
  "28": 2,
  "32": 2,
  "38": 1,
  "44": 1,
  "52": 1,
};

/** Le total de la dette, à sa date — *un chiffre porte sa date, ou il ment* (D225). */
export const TOTAL_HORS_ECHELLE_AU_13_12 = 808;

/**
 * **Les tailles écrites en dur d'un source.** Exportée pour que les fiches
 * comptent la même chose : *deux balayages d'une même règle finissent par compter
 * deux choses différentes.*
 */
export function taillesEnDur(source: string): string[] {
  const net = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  return [...net.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].map((m) => m[1]);
}

/**
 * **LA TAILLE D'UNE LISTE DE CLASSES, QUELLE QUE SOIT SA FORME** — un littéral
 * (`text-[13px]`) ou un jeton (`text-xs`).
 *
 * **Elle existe parce que l'adoption de l'échelle a cassé une fiche** : celle de
 * D127 comparait la taille du pays à celle de la ville en lisant `text-\[(\d+)px\]`,
 * et `CLASSE_DU_PAYS` est devenu `text-xs`. *Une fiche qui lit une taille doit lire
 * l'ÉCHELLE, pas une orthographe* — sinon employer le jeton casse la garde, et la
 * garde pousse à ne pas l'employer.
 *
 * Le dernier gagne, comme en CSS à spécificité égale dans l'ordre d'écriture : on
 * rend la DERNIÈRE taille déclarée, préfixes responsives exclus.
 */
export function tailleEnPx(classes: string): number | null {
  let trouvee: number | null = null;
  for (const m of classes.matchAll(/(?<![\w:-])text-(?:\[(\d+(?:\.\d+)?)px\]|(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl))(?![\w-])/g)) {
    trouvee = m[1] !== undefined ? Number(m[1]) : PAS_DE_TAILWIND[m[2]];
  }
  return trouvee;
}
