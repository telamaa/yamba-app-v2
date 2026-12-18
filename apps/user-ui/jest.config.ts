/**
 * jest.config.ts — le harnais de tests du site (A224).
 * ====================================================
 * Ce que ce harnais exécute, et ce qu'il n'exécute PAS.
 *
 * IL EXÉCUTE la logique PURE de `src/lib/` : les règles, les mises en forme,
 * les projections de prix, les régimes de navigation. **35 fichiers, ~2 900
 * lignes** écrits sans React ni Next exprès pour cela — et qu'aucun des
 * dix-neuf contrôles de la CI ne voyait, sur la plus grosse application du
 * dépôt. C'est mot pour mot le constat d'A223 pour le mobile, qui avait
 * 2 109 lignes dans le même cas.
 *
 * IL N'EXÉCUTE PAS les composants. Rendre du React demanderait
 * `@testing-library/react` + `jsdom`, donc des dépendances de plus sur un
 * poste déjà contraint, et un environnement qui n'a rien à voir avec ce que
 * Next produit. Le choix est celui de la FRONTIÈRE, pas celui de l'ambition :
 * le jour où un composant portera une règle qu'on veut tester, c'est la règle
 * qu'il faudra sortir — pas le harnais qu'il faudra grossir. C'est déjà
 * arrivé trois fois, et chaque fois pour le mieux : `lib/layout/tunnel.ts`
 * (D93), `lib/search-facets.ts` (D100 5A), `lib/parcel-weight.ts` (D101 2B).
 *
 * Conséquence : `testEnvironment: "node"`, **zéro dépendance nouvelle**
 * (`jest@30`, `ts-jest` et `@types/jest` sont déjà à la racine du dépôt, et
 * `@nx/jest/plugin` est déjà déclaré dans `nx.json` — poser ce fichier suffit
 * à faire apparaître la cible `test`).
 *
 * La résolution est DÉCLARÉE ici et dans `tsconfig.spec.json`, pas héritée du
 * `tsconfig.json` de l'application : celui-là est écrit pour Next
 * (`moduleResolution: bundler`, `jsx: preserve`, `noEmit`), que ts-jest ne
 * sait pas émettre. Les deux fichiers doivent donc rester alignés sur leurs
 * alias — `alias.spec.ts` le VÉRIFIE, plutôt que de l'espérer (A223).
 */
export default {
  displayName: '@yamba-app/user-ui',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]sx?$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'json'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@packages/pricing$': '<rootDir>/../../packages/libs/pricing/src/index.ts',
    '^@packages/api-contracts/locale$':
      '<rootDir>/../../packages/libs/api-contracts/src/locale.ts',
    '^@packages/api-contracts/theme$':
      '<rootDir>/../../packages/libs/api-contracts/src/theme.ts', // D147
    // R14.1 — les bornes de capacité, dans un fichier SANS import (le
    // navigateur les lit sans embarquer zod). L'ordre compte : cette ligne doit
    // précéder celle du contrat complet, jest prenant la PREMIÈRE qui correspond.
    '^@packages/api-contracts/trip-capacite$':
      '<rootDir>/../../packages/libs/api-contracts/src/trip/capacite.ts',
    // Le contrat COMPLET, pour les fiches seulement (D115 bis) : l'ordre des
    // deux lignes compte, jest prend la PREMIÈRE qui correspond.
    '^@packages/api-contracts$': '<rootDir>/../../packages/libs/api-contracts/src/index.ts',
    '^@packages/libs/maintenance$': '<rootDir>/../../packages/libs/maintenance/index.ts',
    '^@packages/alertes/periode$': '<rootDir>/../../packages/libs/alertes/periode.ts',
    '^@packages/alertes/cycle-de-vie$': '<rootDir>/../../packages/libs/alertes/cycle-de-vie.ts',
    '^@packages/carrefour/ordre$': '<rootDir>/../../packages/libs/carrefour/ordre.ts',
    '^@packages/demandes/sections$': '<rootDir>/../../packages/libs/demandes/sections.ts',
    '^@packages/reussite/mesures$': '<rootDir>/../../packages/libs/reussite/mesures.ts',
    '^@packages/accuses-de-lecture/etats$': '<rootDir>/../../packages/libs/accuses-de-lecture/etats.ts',
    // R57.1 — les mentions légales sont une DONNÉE partagée, pas de la prose.
    '^@packages/legal/mentions$': '<rootDir>/../../packages/libs/legal/mentions-legales.ts',
    '^@packages/legal/versions$': '<rootDir>/../../packages/libs/legal/versions.ts',
    '^@packages/legal/documents$': '<rootDir>/../../packages/libs/legal/documents.generated.ts',
    '^@packages/legal/markdown$': '<rootDir>/../../packages/libs/legal/markdown.ts',
    // D172 — CINQUIÈME endroit où cet alias doit figurer, et c'est une fiche de
    // ce harnais qui l'a trouvé : `tsconfig.base`, le webpack de deux services,
    // les DEUX programmes TypeScript du site, et ici.
    '^@packages/noms$': '<rootDir>/../../packages/libs/noms/src/index.ts',
    // R64 — le dépouilleur de commentaires, UN pour tout le dépôt. Il y en
    // avait 54, un par fiche, en quatre variantes de motif.
    '^@packages/source/sans-commentaires$':
      '<rootDir>/../../packages/libs/source/sans-commentaires.ts',
  },
  coverageDirectory: '../../coverage/apps/user-ui',
};
