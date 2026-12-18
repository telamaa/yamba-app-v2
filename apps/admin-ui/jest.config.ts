/**
 * jest.config.ts — le harnais de tests du BACK-OFFICE (R75.1).
 * ===========================================================
 * Le dernier des trois à l'obtenir, et c'était le plus exposé.
 *
 * ── POURQUOI SI TARD, ET CE QUE LE RETARD A COÛTÉ ───────────────────────────
 * A223 a ouvert le harnais du mobile (2 109 lignes de logique pure qu'aucun
 * contrôle n'exécutait), A224 celui du site (de 0 à 208 fiches). **`admin-ui`
 * n'a jamais eu son lot** : mesuré le 18/12/2026, **66 fichiers, 6 419 lignes,
 * ZÉRO fiche**, absent de la matrice de tests de `ci.yml` — sur la surface où
 * un opérateur **rembourse de l'argent**, **suspend un compte** et **efface des
 * données personnelles**.
 *
 * ⚠️ La dette était déjà ÉCRITE, dans l'en-tête de
 * `apps/user-ui/src/lib/le-focus-ne-part-plus-sur-le-site.spec.ts` :
 * *« DETTE NOMMÉE : `apps/admin-ui` n'a aucune cible de test »*. Nommée dans
 * une fiche, jamais promue au backlog. *Une dette écrite dans un en-tête de
 * fiche est une dette que personne ne relit* (D356).
 *
 * ── LA FRONTIÈRE EST CELLE D'A223/A224, RECONDUITE SANS DÉBAT ───────────────
 * `testEnvironment: "node"`, **zéro dépendance nouvelle**, **aucun rendu de
 * composant**. Rendre du React demanderait `@testing-library/react` + `jsdom`
 * sur un poste déjà contraint. Le jour où un composant porte une règle qu'on
 * veut éprouver, **c'est la règle qui sort**, pas le harnais qui grossit.
 *
 * ⛔ **Et cette frontière a DÉCIDÉ le lot qui l'accompagne.** R75 proposait
 * d'ajouter une bibliothèque de graphiques ; une bibliothèque dessine dans un
 * COMPOSANT, que ce harnais ne peut pas exécuter — elle aurait donc ajouté du
 * code non gardé exactement là où il en manque. D'où le choix inverse : garder
 * le SVG écrit à la main et en **SORTIR les mathématiques** (`lib/graphiques.ts`,
 * pur, zéro import), qui sont la seule partie où un graphique peut être FAUX.
 *
 * ── RÉSOLUTION ──────────────────────────────────────────────────────────────
 * Déclarée ici ET dans `tsconfig.spec.json`, jamais héritée du `tsconfig.json`
 * de l'application : celui-là est écrit pour Next (`moduleResolution: bundler`,
 * `jsx: preserve`, `noEmit`), que ts-jest ne sait pas émettre. `admin-ui`
 * n'importe **aucun** `@packages` (constat d'`email-recipient.spec.ts`), donc
 * un seul alias suffit — on déclare ce qui sert, pas ce qui pourrait servir.
 */
export default {
  displayName: '@yamba-app/admin-ui',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]sx?$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'json'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  coverageDirectory: '../../coverage/apps/admin-ui',
};
