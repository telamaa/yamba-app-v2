/**
 * noms-accessibles.ts — un nom accessible est dans la langue du lecteur (R50.1).
 * ==============================================================================
 * **Pur, un seul import** (la liste des surfaces balayées) : frontière A224.
 *
 * ── LE CONSTAT, COMPTÉ ──────────────────────────────────────────────────────
 * Douze `aria-label` étaient écrits comme des chaînes LITTÉRALES : dix en
 * anglais, un en français — donc faux dans l'autre interface — et un légitime,
 * le nom de marque. **Onze défauts.**
 *
 * ── POURQUOI PERSONNE NE LES AVAIT VUS ──────────────────────────────────────
 * **Un `aria-label` ne s'affiche jamais.** Aucune recette à l'œil ne peut le
 * trouver ; le contrôle i18n de la CI compare FR et EN **entre eux**, donc une
 * chaîne absente des deux ne lui manque pas ; et `tsc` type une chaîne littérale
 * sans se poser de question. *Une surface que seul un lecteur d'écran atteint
 * n'est auditée par rien — sauf par une fiche qui la vise exprès.*
 *
 * ── CE QUE LA FICHE VISE, ET CE QU'ELLE NE VISE PAS ─────────────────────────
 * Elle vise **la forme littérale**, pas la langue : deviner la langue d'une
 * chaîne est un pari, alors que `aria-label="..."` est un fait. *On vise ce qui
 * se mesure.* Une chaîne littérale n'est traduisible par rien, quelle que soit
 * sa langue — c'est donc la bonne cible.
 */
import { SURFACES_QUI_AJOUTENT_UNE_PHOTO } from "@/lib/photos/tuile-dajout";

/**
 * Les `aria-label` littéraux tolérés, et leur raison.
 *
 * Même forme que le recensement d'A224 lot 5 : la raison est **obligatoire** et
 * la fiche exige qu'elle dépasse vingt caractères — *une exception sans raison
 * est une omission déguisée*. Et elle **rougit si le fichier nommé a disparu**,
 * pour qu'une exception ne survive pas à son objet.
 */
export const NOMS_LITTERAUX_TOLERES: Record<string, string> = {
  "components/layout/header/HeaderLogo.tsx":
    "« Yamba » est un nom de marque : il s'écrit pareil dans les deux langues, et le traduire serait une faute. C'est la seule chaîne du site qui n'a pas à passer par un dictionnaire.",
};

/**
 * Les clés PARTAGÉES que ce lot a cessé de retaper en dur.
 *
 * **Six des onze défauts étaient des RECOPIES de clés existantes** —
 * `common.actions.swap` portait déjà les deux langues pendant que deux écrans
 * l'écrivaient en dur, l'un en anglais et l'autre en français, donc divergents
 * entre eux en plus de l'être de la source. *Une source de vérité qu'on
 * n'importe pas est un commentaire* (D110).
 */
export const CLES_DE_NOM_ACCESSIBLE: readonly string[] = [
  "actions.back",
  "actions.close",
  "actions.remove",
  "actions.swap",
  "datePicker.prevMonth",
  "datePicker.nextMonth",
];

/**
 * Les composants dont le nom accessible est **requis par la signature**, et le
 * nom de la prop qui le porte.
 *
 * *Un nom qu'on recommande dans un commentaire s'oublie ; un nom qu'on exige
 * dans une signature ne peut pas s'oublier* (D98 2A, D105 2A, puis R48.2).
 */
export const NOMS_EXIGES_PAR_LA_SIGNATURE: Record<string, string> = {
  "components/ui/TuileDAjoutDePhoto.tsx": "libelle",
  "components/trips/create/TripFormUi.tsx": "ariaLabel",
};

/**
 * Un `aria-label` écrit comme chaîne littérale — ce que la fiche interdit.
 *
 * `[^"{]` exclut d'emblée `aria-label={…}` : seule la forme en guillemets est
 * visée. *On vise un usage, jamais une orthographe* — ici l'usage fautif est
 * précisément « une chaîne qu'aucun dictionnaire ne peut atteindre ».
 */
export const NOM_LITTERAL = /aria-label="[^"{]*"/;

/** Les surfaces de R48.2 sont balayées aussi : un lot n'en défait pas un autre. */
export const SURFACES_HERITEES = SURFACES_QUI_AJOUTENT_UNE_PHOTO;
