/**
 * formats.ts — LES FORMATS DE DATE NOMMÉS DU SITE (R72 ⑦).
 * ========================================================
 * **Né d'une décision qui ne tenait que là où quelqu'un y avait pensé.**
 *
 * R72 ⑥ a tranché : l'anglais du produit est **britannique**, donc l'heure
 * s'écrit sur **vingt-quatre heures**, parce que Yamba est un produit
 * logistique sur des corridors Europe ↔ Afrique où « 23:45 » se lit sans
 * décodage. La décision vit dans `intlTagFor` (`en-GB`), en une ligne.
 *
 * ⛔ **Et elle était contournée onze fois, sans la moindre intention.** Un
 * appel qui ne passe pas par `intlTagFor` reçoit la locale brute — `"en"` —
 * dont ICU déduit le format **américain** :
 *
 *     new Intl.DateTimeFormat("en",    {hour:"2-digit"})  →  « 02:35 PM »
 *     new Intl.DateTimeFormat("en-GB", {hour:"2-digit"})  →  « 14:35 »
 *
 * Et `format.dateTime(x, { … })` de next-intl formate avec la locale ACTIVE,
 * qui est `"en"`. Huit écrans du parcours de litige et de clôture affichaient
 * donc « December 15 at 02:35 PM » là où le reste du site dit « 14:35 ».
 *
 * > *Une décision de produit qui ne vaut que là où quelqu'un a pensé à
 * > l'appliquer n'est pas une décision.*
 *
 * ── POURQUOI DES FORMATS NOMMÉS, ET PAS `hour12: false` RECOPIÉ ─────────────
 * Ajouter l'option à chaque appel corrigerait les onze et laisserait le
 * douzième arriver en silence — c'est exactement la forme du défaut que ce lot
 * répare (vingt-six formateurs recopiés). *Une source de vérité que l'on
 * n'importe pas est un commentaire* (D110) : ici elle est **nommée**, donc
 * citée par son nom à l'appel, et une fiche interdit l'option en vrac.
 *
 * ⚠️ **`hour12: false` est écrit, et pas seulement `en-GB` déduit** : un format
 * nommé est servi tel quel par next-intl avec la locale active, qui reste
 * `"en"`. *On ne compte pas sur une étiquette pour porter une décision qu'on
 * peut écrire.*
 */
import type { Formats } from "next-intl";

/** L'heure du produit, partout : 24 h, deux chiffres de minutes. */
const HEURE = { hour: "2-digit", minute: "2-digit", hour12: false } as const;

export const formats = {
  dateTime: {
    /** « 15 décembre à 14:35 » / « December 15 at 14:35 ». */
    jourMoisHeure: { day: "numeric", month: "long", ...HEURE },
    /** La même, avec l'année : pour une pièce jointe, qu'on relira plus tard. */
    jourMoisAnneeHeure: { day: "numeric", month: "long", year: "numeric", ...HEURE },
    /** « 15 déc. à 14:35 » — la forme courte, dans une liste. */
    jourMoisCourtHeure: { day: "numeric", month: "short", ...HEURE },
  },
} satisfies Formats;
