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

/* ── LA RÈGLE DE CONFLIT (D147 1A) ───────────────────────────────────────── */

/**
 * Les sources possibles d'un thème, pour UN lecteur sur UN appareil.
 *
 * Jumelle de `LocaleSources` dans `locale.ts`, et **leur ordre est l'inverse**.
 * C'est l'arbitrage de D147 : *un thème est une propriété de l'écran qu'on
 * regarde — téléphone OLED la nuit, poste de bureau en plein jour — là où une
 * langue est une propriété de la personne qui lit*, et l'emporte donc sur
 * l'appareil (D44), parce qu'elle décide aussi la langue des e-mails.
 */
export type ThemeSources = {
  /** Ce que CET appareil a mémorisé (`localStorage` sur le web, trousseau sur mobile). */
  local?: unknown;
  /** `User.themePreference` — ce que le COMPTE porte. N'AMORCE qu'un appareil neuf. */
  compte?: unknown;
};

/**
 * **L'appareil gagne, le compte amorce, le défaut ferme la marche.**
 *
 * *Pourquoi « local absent » et non « local = system »* : les deux ne disent pas
 * la même chose. **Absent** signifie « ce membre n'a jamais réglé le thème sur
 * CET appareil », donc le compte a quelque chose à dire. **`system`** signifie
 * « il a réglé, et il a choisi de suivre l'OS » — et ce choix doit survivre à la
 * valeur du compte, sinon on le lui reprend à chaque synchronisation. C'est la
 * leçon de D106 mot pour mot : *quand on persiste un état, on se demande ce que
 * sa valeur VIDE signifie* — ici elle a deux sens, donc elle ne peut pas être
 * `system`.
 *
 * **Elle vit ICI et non dans un front** parce que les DEUX en ont besoin, et
 * qu'un arbitrage de contrat recopié dans deux applications dérive (D110). Le
 * dépôt duplique octet pour octet quand il n'y a pas de domicile commun
 * (`pricing-example.ts`, `search-facets.ts`, `parcel-weight.ts`) — ici il y en a
 * un.
 */
export function choisirLeTheme({ local, compte }: ThemeSources): ThemePreference {
  if (isThemePreference(local)) return local;
  if (isThemePreference(compte)) return compte;
  return DEFAULT_THEME_PREFERENCE;
}

/**
 * Faut-il pousser ce choix au serveur ? Seulement s'il DIFFÈRE de ce que le
 * compte porte déjà — sinon chaque ouverture d'écran écrirait en base.
 *
 * *Une fonction qui répond à une question n'écrit jamais* (CQS, leçon D88) :
 * celle-ci décide, l'appelant écrit.
 */
export function faudraitPousserLeTheme(choix: ThemePreference, compte?: unknown): boolean {
  return choix !== compte;
}
