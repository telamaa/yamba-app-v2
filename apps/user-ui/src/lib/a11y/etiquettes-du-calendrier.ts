/**
 * etiquettes-du-calendrier.ts — les mots que `react-day-picker` écrit lui-même (R50.2).
 * ======================================================================================
 * **Pur, zéro import** : frontière A224.
 *
 * ── LE DÉFAUT, VU À L'ÉCRAN AVANT D'ÊTRE LU DANS LE CODE ────────────────────
 * Sur la page **française**, la cellule du jour annonce à un lecteur d'écran :
 *
 *     Today, mardi 15 décembre 2026
 *
 * **R50.1 ne pouvait pas le trouver, et c'est structurel** : son motif vise
 * `aria-label="…"`, une chaîne littérale **dans notre JSX**. Ici l'attribut est
 * *produit* par la bibliothèque et n'existe dans aucun fichier du dépôt — ni le
 * motif, ni le miroir FR/EN (aucune clé n'est en jeu), ni `tsc`, ni l'œil ne
 * pouvaient le dire. *Un balayage de code ne voit que le code ; ce que la page
 * REND se voit dans la page.*
 *
 * ── LA CAUSE, LUE DANS LA SOURCE DE LA BIBLIOTHÈQUE ─────────────────────────
 * `react-day-picker@9.14.0`, `labels/labelDayButton.js` :
 *
 * ```js
 * if (modifiers.today)    label = `Today, ${label}`;
 * if (modifiers.selected) label = `${label}, selected`;
 * ```
 *
 * **`locale` ne gouverne que le FORMAT de la date**, jamais ces mots-là. Les
 * trois instances de `DayPicker` du dépôt passaient `locale` et **aucune ne
 * passait `labels`**.
 *
 * ── POURQUOI CE MODULE PLUTÔT QU'UN `labels={{…}}` PAR ÉCRAN ────────────────
 * Parce que trois copies d'une règle divergent (D110, et R48.2 l'a payé cinq
 * fois le même jour). Le composant reçoit les trois mots **déjà traduits** et
 * rend les fonctions que la bibliothèque attend : *la traduction appartient à
 * l'appelant, la composition appartient à ce module.*
 *
 * ── LE FORMAT EST RECOPIÉ DE LA BIBLIOTHÈQUE, ET C'EST GARDÉ ────────────────
 * Remplacer `labelDayButton` oblige à reproduire le format de la date, que la
 * bibliothèque écrit `format(date, "PPPP")`. **Le jeton est donc une recopie** —
 * la seule du lot, nommée ici et **confrontée à la source installée par une
 * fiche** : si une version future change de format, elle rougit. *Une recopie
 * nommée et gardée est une dette ; une recopie muette est un piège.*
 */
import { format } from "date-fns";
import type { Locale } from "date-fns";

/** Les trois mots que la bibliothèque écrit, déjà traduits par l'appelant. */
export type MotsDuCalendrier = {
  /** « Aujourd'hui » — préfixe de la cellule du jour. */
  readonly aujourdhui: string;
  /** « sélectionné » — suffixe de la cellule choisie. */
  readonly selectionne: string;
  /**
   * « Semaine 51 » — **une FONCTION, et c'est une correction (R54.1)**.
   *
   * Le premier jet recevait le gabarit `"Semaine {n}"` et faisait le `.replace`
   * ici. Impossible : `next-intl` **valide et formate à l'APPEL**, donc
   * `t("datePicker.week")` sans son paramètre jette
   * `FORMATTING_ERROR: The intl string context variable "n" was not provided`.
   *
   * *L'interpolation appartient à celui qui traduit, pas à celui qui compose* —
   * l'appelant passe donc `(n) => t("datePicker.week", { n })`, et l'ICU reste
   * du côté d'ICU.
   */
  readonly semaine: (numero: number) => string;
};

/**
 * Les trois clés i18n correspondantes, **écrites une fois**, pour que la fiche
 * puisse vérifier qu'elles existent dans les deux dictionnaires.
 */
export const CLES_DU_CALENDRIER: readonly string[] = [
  "datePicker.today",
  "datePicker.selected",
  "datePicker.week",
];

/**
 * Le jeton de format de `react-day-picker`, **recopié**, et gardé par une fiche
 * qui lit `node_modules/react-day-picker/dist/cjs/labels/labelDayButton.js`.
 */
export const FORMAT_DE_LA_BIBLIOTHEQUE = "PPPP";

/**
 * Les `labels` à passer à `DayPicker`.
 *
 * La signature reprend celle de la bibliothèque : `labelDayButton` et
 * `labelGridcell` reçoivent `(date, modifiers)` et rendent la chaîne annoncée ;
 * `labelWeekNumber` reçoit le numéro.
 */
export function etiquettesDuCalendrier(mots: MotsDuCalendrier, locale: Locale) {
  const formaterLaDate = (date: Date) =>
    format(date, FORMAT_DE_LA_BIBLIOTHEQUE, { locale });
  /**
   * Deux subtilités, toutes deux lues dans les `.d.ts` installés plutôt que
   * devinées :
   *
   *   · `Modifiers` vaut `Record<string, boolean>` — un type plus étroit n'est
   *     **pas assignable**, par contravariance des paramètres ;
   *   · **les deux fonctions n'ont pas la même signature** : `labelGridcell`
   *     reçoit un `modifiers` **optionnel**, `labelDayButton` non. Le paramètre
   *     partagé doit donc l'être, et le `?.` plus bas n'est pas décoratif.
   *
   * *Le type d'un rappel se lit chez celui qui l'appelle.*
   */
  const nomDuJour = (date: Date, modifiers?: Record<string, boolean>) => {
    let nom = formaterLaDate(date);
    if (modifiers?.today) nom = `${mots.aujourdhui}, ${nom}`;
    if (modifiers?.selected) nom = `${nom}, ${mots.selectionne}`;
    return nom;
  };
  return {
    labelDayButton: nomDuJour,
    labelGridcell: nomDuJour,
    labelWeekNumber: (numero: number) => mots.semaine(numero),
  };
}
