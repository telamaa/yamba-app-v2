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
  /**
   * **L'ENCRE SUR UN FOND TEINTÉ CLAIR (D213).**
   *
   * `fondClair` n'avait pas d'encre associée, et quatre teintes se partageaient
   * le rôle : `#B45309` (×7), `#9A3412` (×5), `#854F0B` (×5), `#C2410C` (×1).
   *
   * **LA MAJORITÉ A PERDU, ET C'EST LA FICHE QUI L'A DIT.** `#B45309` tenait
   * 4,69 : 1 sur `fondClair` — mais **4,38 sur `fondChaud`**, sous les 4,5
   * d'AA. Un rôle nommé « encre d'un fond teinté » doit tenir sur **les deux**
   * fonds teintés. *On choisit par le compte, et le contraste tranche.*
   *
   * La valeur retenue n'est pas choisie non plus : c'est celle du ton
   * « attention » de `ton-du-statut.ts`, déjà arbitrée — **exactement d'où D208
   * a tiré son rouge de refus**. Elle donne 6,62 et 6,18. *Quand on corrige une
   * classe de défaut, la première question est « où est-ce déjà arbitré ? »*
   */
  encreSurFondClair: '#92400E',
} as const;

/**
 * **LE FOND D'UN AVATAR SANS PHOTO (D186).**
 *
 * Mesuré le 04/12 : cette chaîne de quarante-quatre caractères était **recopiée
 * douze fois à l'identique**, dans douze fichiers — réservation, tableau de
 * bord, deal Voyageur, photos, notation. *Une chaîne recopiée douze fois n'est
 * pas une valeur, c'est une décision de design qui n'a pas trouvé son domicile*
 * — le `max-w-7xl` de D110, en version colorée.
 *
 * **Nommée par son RÔLE**, parce que c'est ce qu'elle fait : remplir le rond
 * d'initiales quand un membre n'a pas de photo. `violet1`/`violet2` auraient été
 * deux teintes ; ceci est un élément d'interface.
 *
 * **Pourquoi une chaîne de dégradé et non deux jetons de couleur** : un dégradé
 * n'est pas une couleur. Tailwind le produirait par `bg-gradient-to-br from-… to-…`,
 * soit trois classes et deux jetons pour une valeur qui n'est employée qu'ici —
 * et jamais avec une variante ni une opacité. *On ne décompose pas une valeur
 * atomique pour le plaisir de la nommer en morceaux.*
 *
 * Les deux teintes qui la composent n'entrent donc PAS dans la charte : elles
 * n'ont pas d'existence propre. `#534AB7` a d'ailleurs un second usage, sans
 * rapport (un fond d'avatar d'exemple dans `MessagesPreview`) — *deux usages
 * d'une même teinte ne sont pas un rôle*, et celui-là est recensé, pas promu.
 */
export const DEGRADE_DE_L_AVATAR = 'linear-gradient(135deg, #534AB7, #7F77DD)';

/**
 * **LA COULEUR DE LA NOTATION (D213) — et c'est D185 qui l'a demandée.**
 *
 * Son recensement laissait passer `#BA7517` avec cette raison, écrite en
 * toutes lettres : *« couleur des ÉTOILES de notation — un concept à elle, qui
 * mérite son propre nom et **non une place forcée dans `mango`** »*. Neuf
 * occurrences l'attendaient : trois `<Star fill stroke>`, un fond d'icône de
 * charte, un dégradé.
 *
 * *Un recensement qui nomme le rôle de ce qu'il laisse passer fait la moitié du
 * lot suivant.*
 *
 * **Pourquoi hors de `MANGO`** : une étoile de notation n'est pas du mangue
 * assombri, c'est un ambre qui dit « évaluation ». La forcer dans la famille
 * aurait rendu `profond` ambigu — deux rôles sous un nom, exactement ce que
 * D185 s'interdit.
 */
/**
 * ⛔ **R77.36 — L'APLAT TEAL PROFOND, MESURÉ SUR LES MAQUETTES.**
 *
 * La carte financière dominante de « Mes versements » est un aplat **profond**,
 * dans les DEUX thèmes : c'est une surface de MARQUE, pas une surface de thème
 * — un libellé qui prendrait la couleur du thème deviendrait noir sur teal en
 * clair.
 *
 * ⚠️ **La spécification §5 chiffre `#0D3935 → #0B5149 → #11655B`, et ses
 * propres maquettes disent autre chose.** Relevé de pixels sur les trois
 * captures, ligne du milieu de la barre : `#102F33` à gauche → `#104144` à
 * droite, milieu **`#10383C`**. Les valeurs écrites sont plus claires et plus
 * vertes que celles livrées.
 *
 * > **Entre un document et l'image qu'il décrit, c'est l'image qui a été
 * > regardée.** Le texte d'une spécification est une intention ; le pixel
 * > d'une maquette est la décision.
 *
 * Le site portait `bg-teal-800` / `dark:bg-teal-900` (#115E59 / #134E4A) —
 * nettement plus clair. *Deux fronts qui peignent le même aplat avec deux
 * couleurs ne le peignent pas.* Le jumeau mobile lit la même valeur dans
 * `Brand.tealProfond`.
 */
export const TEAL_PROFOND = '#10383C';

export const NOTATION = {
  /** L'étoile pleine, et le fond de l'icône de charte qui l'accompagne. */
  etoile: '#BA7517',
  /**
   * Le dégradé de l'étoile, ENTIER. D185 : *« un dégradé n'est pas une couleur
   * […] on ne décompose pas une valeur atomique pour le plaisir de la nommer
   * en morceaux »*. Sa seconde teinte, `#EF9F27`, n'a aucune existence propre —
   * le recensement la renvoyait d'ailleurs « à arbitrer avec la couleur de
   * notation », ce que ce lot fait.
   */
  degradeDeLEtoile: 'linear-gradient(135deg, #BA7517, #EF9F27)',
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
  // D213 — `mango-on-tint` : l'encre d'un fond teinté clair.
  'on-tint': MANGO.encreSurFondClair,
} as const;
