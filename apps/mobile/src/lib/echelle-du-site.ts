/**
 * echelle-du-site.ts — lire les tailles du SITE sans l'importer (R40.2, D313)
 * ===========================================================================
 * **Pur, zéro import d'infrastructure** : frontière A223.
 *
 * ── POURQUOI CE FICHIER EXISTE ───────────────────────────────────────────────
 * Les fiches de parité comparent une taille du téléphone à celle du site, et
 * elles la lisaient en cherchant `text-[13px]` dans le source du site. D313 a
 * nommé les quinze pas de l'échelle du site (`text-corps`, `text-aide`…) : trois
 * de ces fiches sont devenues **rouges pour une adoption, pas pour un défaut**.
 *
 * *Une garde qui ne comprend qu'une écriture punit celui qui adopte l'autre* —
 * et une garde de PARITÉ qui épingle l'orthographe du front voisin lui interdit
 * de progresser.
 *
 * ── POURQUOI ON LIT, ET POURQUOI ON N'IMPORTE PAS ───────────────────────────
 * **Un `import` à travers une frontière de projet est une dépendance de build**
 * (D93) : `targetDefaults.test.dependsOn = ["^build"]` ferait BÂTIR user-ui avant
 * `nx test @yamba-app/mobile`, et coupleraient les deux contrôles de CI. Les cinq
 * fiches de parité lisent donc le site avec `readFileSync` ; cette table se lit de
 * la même façon, depuis le source de son module.
 */

/** Les pas de Tailwind, en pixels à racine 16 px — les mêmes des deux côtés. */
const PAS_DE_TAILWIND: Readonly<Record<string, number>> = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 30,
};

/**
 * **La table des rôles du site, extraite de son propre module.**
 *
 * On lit le source plutôt qu'un JSON : *la table n'a qu'un domicile, et c'est
 * celui du site* — dupliquer les valeurs ici recréerait la divergence que D133 a
 * payée sur les tons de statut.
 */
export function rolesDuSite(sourceDuModule: string): Record<string, number> {
  const bloc = sourceDuModule.slice(
    sourceDuModule.indexOf('export const ROLES_DE_TAILLE'),
    sourceDuModule.indexOf('} as const;', sourceDuModule.indexOf('export const ROLES_DE_TAILLE'))
  );
  const table: Record<string, number> = {};
  for (const m of bloc.matchAll(/(\w+):\s*"(\d+(?:\.\d+)?)px"/g)) {
    table[m[1]] = Number(m[2]);
  }
  return table;
}

/**
 * **La taille en pixels d'une liste de classes du site**, quelle que soit son
 * écriture : le littéral `text-[13px]`, le pas `text-sm`, le rôle `text-corps`.
 * Le dernier déclaré gagne, comme en CSS à spécificité égale.
 */
export function tailleDuSite(classes: string, roles: Record<string, number>): number | null {
  const connues = { ...PAS_DE_TAILWIND, ...roles };
  const motif = new RegExp(
    `text-(?:\\[(\\d+(?:\\.\\d+)?)px\\]|(${Object.keys(connues).join('|')}))(?![\\w-])`,
    'g'
  );
  let trouvee: number | null = null;
  for (const m of classes.matchAll(motif)) {
    trouvee = m[1] !== undefined ? Number(m[1]) : connues[m[2]];
  }
  return trouvee;
}
