// const { createGlobPatternsForDependencies } = require('@nx/next/tailwind');

// The above utility import will not work if you are using Next.js' --turbo.
// Instead you will have to manually add the dependent paths to be included.
// For example
// ../libs/buttons/**/*.{ts,tsx,js,jsx,html}',                 <--- Adding a shared lib
// !../libs/buttons/**/*.{stories,spec}.{ts,tsx,js,jsx,html}', <--- Skip adding spec/stories files from shared lib

// If you are **not** using `--turbo` you can uncomment both lines 1 & 19.
// A discussion of the issue can be found: https://github.com/nrwl/nx/issues/26510

import type { Config } from "tailwindcss";
import defaultTheme from "tailwindcss/defaultTheme";

// D185 — LA couleur de marque vit dans `src/lib/charte-de-couleurs.ts`, et ce
// fichier l'IMPORTE. C'est tout l'objet du lot : un seul domicile, lu par la
// configuration ET par les rares composants qui ne peuvent pas employer de
// classe. Tailwind 3.3+ accepte une configuration TypeScript — `postcss.config.js`
// pointe désormais sur ce fichier.
import { JETONS_DU_MANGUE, NOTATION, TEAL_PROFOND } from "./src/lib/charte-de-couleurs";
// R40.2 / D313 — les quinze pas que le site emploie hors de l'échelle de
// Tailwind, nommés par leur usage. Même patron que la couleur (D185) : le
// littéral n'existe plus QUE dans le module, et la configuration l'IMPORTE.
import { ROLES_DE_TAILLE } from "./src/lib/texte/echelle-des-tailles";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      /**
       * D84 — la police de marque, enfin BRANCHÉE.
       *
       * `next/font` charge Plus Jakarta Sans dans `src/app/layout.tsx` et
       * l'expose en variable `--font-sans` sur le `<html>`. Mais poser la
       * variable ne pose AUCUN `font-family` : c'est `plusJakarta.className`
       * qui le ferait, et ce n'est pas lui qu'on utilise. Sans la ligne
       * ci-dessous, l'utilitaire `font-sans` du `<body>` émettait donc la pile
       * PAR DÉFAUT de Tailwind — `ui-sans-serif, system-ui, sans-serif, …` —
       * et la police était téléchargée, préchargée, puis lue par une seule
       * règle du dépôt : celle de Leaflet. Le coût réseau sans l'identité.
       *
       * La pile système reste DERRIÈRE, et ce n'est pas décoratif : c'est ce
       * qui s'affiche pendant le `display: "swap"`, et ce qui reste si le
       * fichier de police ne part jamais.
       */
      fontFamily: {
        sans: ["var(--font-sans)", ...defaultTheme.fontFamily.sans],
      },

      /**
       * D185 — LA COULEUR DE MARQUE EST IMPORTÉE, PAS ÉCRITE ICI.
       *
       * Son domicile est `src/lib/charte-de-couleurs.ts`, qui porte les rôles,
       * leurs raisons et ce qui n'y appartient pas. Ce fichier ne fait que la
       * brancher sur Tailwind — *une source de vérité qu'on n'importe pas est un
       * commentaire* (D110), et elle avait été réécrite vingt-sept fois.
       *
       * De l'hexadécimal et non une variable CSS, parce que la famille porte de
       * nombreux modificateurs d'opacité (`focus:ring-mango/20`,
       * `dark:bg-mango/10`) qu'une variable casserait.
       */
      /**
       * R39.5 / D309 — `etoile` entre ici parce que les étoiles de notation
       * sont peintes par `currentColor` dans `RatingStars`, et qu'**une couleur
       * en ligne ne peut pas porter de variante sombre** (D307). Le jeton
       * existait depuis D213 ; il lui manquait une classe.
       */
      colors: { mango: JETONS_DU_MANGUE, etoile: NOTATION.etoile, tealProfond: TEAL_PROFOND },
      fontSize: ROLES_DE_TAILLE,
    },
  },
  // `@tailwindcss/line-clamp` est intégré à Tailwind ≥ 3.3 (le plugin avertissait à chaque démarrage)
  plugins: [],
};

export default config;
