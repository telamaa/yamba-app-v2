/**
 * theme.ts — la liste UNIQUE des thèmes de Yamba (D147)
 * =====================================================
 * Jumelle de `locale.ts`, et pour la même raison : sans elle, la liste
 * `system | light | dark` existerait en QUATRE copies — le défaut par défaut de
 * Prisma, le schéma Zod de `PATCH /auth/me/preferences`, le provider du site et
 * le réglage du mobile. *Une source de vérité que l'on n'importe pas est un
 * commentaire* (D110).
 *
 * Fichier volontairement **SANS zod** : le mobile l'importe par un alias dédié
 * (`@packages/api-contracts/theme`) sans embarquer les schémas d'API — son
 * `tsconfig.json` de Metro ne déclare pas `@packages/api-contracts` exprès,
 * pour que zod reste hors du bundle (A223).
 *
 * **CE QUE CETTE LISTE N'EST PAS : un ordre d'affichage.** L'ordre dans lequel
 * les trois choix se présentent à l'écran appartient à l'écran — le site les
 * montre « Automatique, Clair, Sombre » parce que le défaut se lit d'abord.
 * Mélanger les deux rôles ferait d'un changement de maquette un changement de
 * contrat.
 */

/** Les trois valeurs admises pour `User.themePreference`. */
export const THEME_PREFERENCES = ["system", "light", "dark"] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];

/**
 * **`system` est le défaut, et c'est un choix de D147, pas une commodité.**
 * Un membre qui n'a jamais rien réglé doit recevoir ce que son appareil
 * annonce — l'inverse (forcer le clair) est précisément le défaut que l'audit
 * a trouvé sur le site, où `DEFAULT_THEME = "light"` servait le clair à un
 * visiteur en sombre système sans que rien ne le signale.
 */
export const DEFAULT_THEME_PREFERENCE: ThemePreference = "system";

export function isThemePreference(value: unknown): value is ThemePreference {
  return (
    typeof value === "string" &&
    (THEME_PREFERENCES as readonly string[]).includes(value)
  );
}

/**
 * Normalise une valeur venue de l'extérieur (champ en base écrit avant D147,
 * corps de requête, stockage local d'une version précédente) vers un thème
 * admis. Absente, vide ou inconnue → `system`.
 *
 * Le repli existe parce qu'un champ Prisma AJOUTÉ après coup est **absent** des
 * documents déjà écrits : Mongo ne le remplit pas, et un `select` rend alors
 * `undefined` là où le type promet une chaîne. `repair-absent-scalars.ts` le
 * comble en base ; cette fonction protège le chemin de lecture en attendant,
 * et après.
 */
export function resolveThemePreference(raw: unknown): ThemePreference {
  return isThemePreference(raw) ? raw : DEFAULT_THEME_PREFERENCE;
}
