/**
 * tuile-de-photo.ts — le côté de la tuile d'ajout, et il est PUR (R48.1 / D337).
 * ==============================================================================
 * Ce nombre vivait dans `components/ui/tuile-dajout-de-photo.tsx`, et la fiche
 * qui voulait le confronter au plancher tactile **n'a pas pu charger le
 * composant** : il tire `react-native`, que le harnais (`testEnvironment: node`,
 * A223) ne sait pas transformer.
 *
 * *Quand une fiche ne peut pas charger ton code, elle te dit où est la frontière :
 * déplace le code, pas la frontière.* C'est la quatrième fois que ce dépôt la
 * rencontre (D102 `search.api.ts`, D105 `BackButton`, A223 à l'origine) — et
 * chaque fois le remède est le même : la **règle** sort de l'écran.
 */

/**
 * Le côté de la tuile, **et celui des vignettes qu'elle accompagne** : les deux
 * doivent être égaux ou la grille boite.
 *
 * **84 et non 72** : c'est la taille des vignettes de `photo-shelf.tsx`, que
 * quatre écrans sur cinq montent. Le tunnel de réservation dessine les siennes à
 * 72 et passe donc son propre côté — *un composant qui impose une taille unique
 * obligerait l'un des deux appelants à mentir.*
 */
export const COTE_DE_LA_TUILE = 84;

/** La cible tactile minimale du dépôt, recopiée pour que la fiche compare ici. */
export const PLANCHER_TACTILE = 44;

/** La tuile est-elle assez grande pour qu'on la vise ? */
export function tuileAssezGrande(cote: number): boolean {
  return Number.isFinite(cote) && cote >= PLANCHER_TACTILE;
}
