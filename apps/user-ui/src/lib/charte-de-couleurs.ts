/**
 * charte-de-couleurs.ts — LE domicile de la couleur de marque (D185)
 * ===================================================================
 * **CE FICHIER EST LA SEULE SOURCE.** `tailwind.config.ts` l'importe pour
 * produire les utilitaires (`bg-mango`, `dark:text-mango-on-dark`…), et les rares
 * endroits qui ne peuvent pas employer de classe l'importent aussi.
 *
 * Mesuré le 04/12 avant ce lot : `#FF9900` et sa famille étaient écrits **en dur
 * ~700 fois** dans `src`, dont **25 fichiers portant chacun son propre
 * `const MANGO.repos = "#FF9900"`** et deux portant `mangoTint`. *Une source de vérité
 * qu'on n'importe pas est un commentaire* (D110) — ici elle avait été réécrite
 * vingt-sept fois pour le prouver.
 *
 * ── LES NOMS DISENT LE RÔLE, PAS LA TEINTE ──────────────────────────────────
 * Même règle que `lib/icones.ts` sur le téléphone : *une icône se nomme par ce
 * qu'elle VEUT DIRE* (D143). `mango600` aurait été un nuancier, c'est-à-dire une
 * invitation à inventer `mango650`. Les rôles, eux, se **lisent dans les
 * usages** : 58 des 65 emplois de `#F08700` étaient des `hover:bg-`, et les 9
 * de `#E07A00` tous des `active:bg-`.
 *
 * ── QUAND EMPLOYER CE MODULE, ET QUAND NE PAS L'EMPLOYER ────────────────────
 * **Par défaut : une classe Tailwind.** `className="bg-mango"` plutôt que
 * `style={{ backgroundColor: MANGO.repos }}` — la classe suit le mode sombre, les
 * variantes et les modificateurs d'opacité, un style en ligne non.
 *
 * Ce module sert les trois cas où la classe est impossible, et une fiche vérifie
 * qu'il n'en sert pas un quatrième :
 *   ① un attribut SVG (`fill`, `stroke`) ;
 *   ② une valeur de dégradé composée (`conic-gradient(…)`) ;
 *   ③ une propriété CSS qu'aucun utilitaire ne couvre.
 */

/**
 * La famille du mangue, par rôle.
 *
 * **`as const` n'est pas décoratif** : il rend les valeurs littérales, donc la
 * fiche qui confronte ce module à `tailwind.config.ts` compare des chaînes
 * exactes et non `string`.
 */
export const MANGO = {
  /** Au repos : fond, texte, bordure, bordure au focus. */
  repos: '#FF9900',
  /** Au survol d'un aplat. */
  survol: '#F08700',
  /** Pendant l'appui. */
  appui: '#E07A00',
  /** Le mangue ÉCLAIRCI pour rester lisible sur un fond sombre (texte). */
  surSombre: '#FFB84D',
  /** La bordure ou l'anneau de focus, sur un fond sombre. */
  focusSombre: '#FFAE33',
  /** Le fond très clair d'un bloc mis en avant. */
  fondClair: '#FFF6E8',
  /** Le même, plus affirmé — bloc d'information chaud. */
  fondChaud: '#FAEEDA',
  /** La base d'un dégradé en apparence sombre. */
  encre: '#1F1408',
  /**
   * Le mangue ASSOMBRI, pour une petite icône sur fond clair — le mangue au
   * repos y manque de contraste.
   *
   * **Trouvé par un balayage en TEINTE, pas en hexadécimal.** Mon recensement
   * initial listait les teintes par fréquence avec un plancher d'affichage, et
   * celle-ci n'avait que deux occurrences : elle est passée dessous. *Un
   * recensement qui trie par fréquence cache ce qui est rare, et ce qui est rare
   * est exactement ce qui a dérivé.*
   */
  profond: '#CC7A00',
} as const;

/**
 * La correspondance rôle → nom de jeton Tailwind, **écrite une fois**.
 *
 * Elle existe pour que la fiche puisse vérifier que `tailwind.config.ts` et ce
 * module ne divergent pas : le jeton `mango-hover` doit valoir `MANGO.survol`,
 * et rien ne doit manquer d'un côté ou de l'autre.
 */
export const JETONS_DU_MANGUE = {
  DEFAULT: MANGO.repos,
  hover: MANGO.survol,
  active: MANGO.appui,
  'on-dark': MANGO.surSombre,
  'focus-dark': MANGO.focusSombre,
  tint: MANGO.fondClair,
  'tint-strong': MANGO.fondChaud,
  ink: MANGO.encre,
  deep: MANGO.profond,
} as const;
