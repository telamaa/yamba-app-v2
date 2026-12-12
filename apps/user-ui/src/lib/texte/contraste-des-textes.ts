/**
 * contraste-des-textes.ts — le contraste minimal d'un texte du site (R39, D306)
 * ==============================================================================
 * **Pur, zéro import** : frontière A224. Jumeau de `plancher-de-lisibilite.ts` —
 * *un texte se LIT s'il est assez grand ET assez contrasté ; les deux règles ont
 * la même forme, elles ont donc le même voisinage.*
 *
 * ── CE QUE LA MESURE A TROUVÉ, LE 12/12/2026 ────────────────────────────────
 * En partant d'un **seuil** et non d'une couleur : la table de Tailwind
 * recalculée (WCAG 2.1) contre le blanc et contre `slate-950` donne **sept**
 * couleurs de texte employées à l'état de base qui échouent AA (4,5:1) sur fond
 * clair — **260 occurrences**.
 *
 * **Et la forme du défaut est une PERMUTATION, pas un mauvais choix :**
 *
 * | base → variante sombre | n | clair | sombre |
 * |---|---|---|---|
 * | `slate-400` → `slate-500` | **144** | 2,56 ✗ | 4,24 ✗ |
 * | `slate-400` → (aucune) | 71 | 2,56 ✗ | 7,87 ✓ |
 * | `slate-300` → `slate-600` | 17 | 1,48 ✗ | 2,66 ✗ |
 * | `slate-300` → `slate-700` | 8 | 1,48 ✗ | 1,95 ✗ |
 * | `slate-400` → `slate-600` | 3 | 2,56 ✗ | 2,66 ✗ |
 *
 * **172 des 244 échouent dans les DEUX thèmes.**
 *
 * > **ET DEUX DES CHIFFRES CI-DESSUS ÉTAIENT FAUX DANS MON PREMIER JET** —
 * > `slate-700` sur fond sombre (écrit 2,36, mesuré **1,95**) et sur fond clair
 * > (écrit 10,88, mesuré **10,35**). C'est la fiche qui les a corrigés, parce
 * > qu'elle **recalcule** la table depuis `tailwindcss/colors` au lieu de croire
 * > ce module. *Un chiffre qu'une fiche ne recalcule pas est un chiffre qu'on
 * > finira par croire à tort.* Le remède n'est donc pas une
 * couleur nouvelle : c'est **l'échange des deux côtés**. *Deux valeurs justes
 * posées du mauvais côté donnent un défaut qu'aucune relecture de palette ne
 * voit — il faut mesurer contre le FOND* (D249, puis D305, puis ce lot).
 */

/** Le contraste minimal d'un texte à lire — WCAG 2.1 AA, petit texte. */
export const CONTRASTE_MINIMAL = 4.5;

/** Celui d'un graphique porteur de sens — WCAG 1.4.11. */
export const CONTRASTE_MINIMAL_DUN_GRAPHIQUE = 3;

/**
 * **Les couleurs de texte qui échouent AA sur fond CLAIR, avec leur mesure.**
 * Les valeurs sont calculées, pas estimées : `(L₁+0,05)/(L₂+0,05)` sur la
 * luminance relative WCAG, contre `#ffffff`.
 */
export const SUR_FOND_CLAIR: Readonly<Record<string, number>> = {
  "slate-300": 1.48,
  "slate-400": 2.56,
  "slate-500": 4.76,
  "slate-600": 7.58,
  "slate-700": 10.35,
  "gray-400": 2.54,
  "zinc-400": 2.56,
  "amber-400": 1.67,
  "amber-500": 2.15,
  "emerald-400": 1.92,
  "emerald-500": 2.54,
  "green-500": 2.28,
  "teal-500": 2.49,
};

/** Les mêmes, contre `slate-950` — le fond d'une carte en thème sombre. */
export const SUR_FOND_SOMBRE: Readonly<Record<string, number>> = {
  "slate-300": 13.59,
  "slate-400": 7.87,
  "slate-500": 4.24,
  "slate-600": 2.66,
  "slate-700": 1.95,
};

/**
 * **L'ÉCHANGE : la paire juste pour une base donnée.**
 *
 * La règle tient en une phrase : *le gris FONCÉ va du côté CLAIR.* Une paire
 * dont les deux côtés échouent n'a pas besoin d'une teinte nouvelle, seulement
 * d'être lue dans le bon ordre.
 */
export const PAIRE_JUSTE: Readonly<Record<string, string>> = {
  // `slate-400 dark:slate-500` → 2,56 / 4,24  ⇒  4,76 / 7,87
  "text-slate-400 dark:text-slate-500": "text-slate-500 dark:text-slate-400",
  // `slate-300 dark:slate-600` → 1,48 / 2,66  ⇒  7,58 / 13,59
  "text-slate-300 dark:text-slate-600": "text-slate-600 dark:text-slate-300",
  // `slate-300 dark:slate-700` → 1,48 / 1,95  ⇒  10,35 / 13,59
  "text-slate-300 dark:text-slate-700": "text-slate-700 dark:text-slate-300",
  // `slate-400 dark:slate-600` → 2,56 / 2,66  ⇒  7,58 / 7,87
  "text-slate-400 dark:text-slate-600": "text-slate-600 dark:text-slate-400",
};

/** Et la base sans variante : elle en reçoit une, pour garder le sombre intact. */
export const PAIRE_POUR_UNE_BASE_SEULE: Readonly<Record<string, string>> = {
  "text-slate-400": "text-slate-500 dark:text-slate-400",
  "text-slate-300": "text-slate-500 dark:text-slate-300",
};

/** Une couleur de texte échoue-t-elle AA sur un fond clair ? */
export function echoueSurFondClair(couleur: string): boolean {
  const r = SUR_FOND_CLAIR[couleur];
  return r !== undefined && r < CONTRASTE_MINIMAL;
}

/**
 * **Les couleurs de texte à l'ÉTAT DE BASE d'un source qui échouent sur fond
 * clair** — les variantes (`dark:`, `hover:`, `focus:`, `placeholder:`) sont
 * exclues : elles ne décrivent pas ce qu'on voit au repos, en thème clair.
 *
 * *On vise un usage, jamais une orthographe* : le préfixe est lu, pas devine.
 */
export function couleursDeBaseQuiEchouent(source: string): string[] {
  const trouvees: string[] = [];
  const net = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const m of net.matchAll(/(?<![\w:-])text-([a-z]+-\d00)\b/g)) {
    const avant = net.slice(Math.max(0, (m.index ?? 0) - 13), m.index ?? 0);
    if (/(dark|hover|focus|group-hover|placeholder|active|disabled):$/.test(avant)) continue;
    if (echoueSurFondClair(m[1])) trouvees.push(m[1]);
  }
  return trouvees;
}
