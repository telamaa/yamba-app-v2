/**
 * ebauches-de-page.ts — aucune page du site ne reste un bouchon de migration (R51.1).
 * ====================================================================================
 * **Pur, zéro import** : frontière A224.
 *
 * ── LE DÉFAUT, VU DANS LE NAVIGATEUR ────────────────────────────────────────
 * `/fr/help` répond **200** et affiche **« Help (UI only) »** — en anglais,
 * entouré de l'en-tête et du pied de page **français** — et **deux liens de
 * l'accueil** y mènent (le pied de page et le menu de l'en-tête).
 *
 * ── C'EST LA MALADIE D'ANO-WEB-11, QUI AVAIT LAISSÉ DEUX JUMELLES ───────────
 * `become/carrier/page.tsx` porte encore le récit de sa correction : le même
 * bouchon (« Become a carrier (UI only) »), le même remède (une redirection vers
 * l'écran réel). **Il en restait trois ; il en a corrigé une.**
 *
 * *« Grep ton jumeau » contient un singulier tacite : ne cherche pas LE jumeau,
 * COMPTE les copies* (A224 lot 4, mot pour mot).
 *
 * ── CE QUE LA FICHE VISE ────────────────────────────────────────────────────
 * La marque laissée par la migration, `(UI only)`, dans une page de `src/app`.
 * Elle vise **ce texte-là**, et non « une page courte » ou « une page en
 * anglais » : *on vise un fait qui se mesure, jamais une impression.*
 */

/** La marque des bouchons de la migration i18n. */
export const MARQUE_DEBAUCHE = "(UI only)";

/**
 * Les ébauches qui subsistent, et **pourquoi elles ne sont pas corrigées ici**.
 *
 * Même forme que les autres recensements du dépôt : la raison est obligatoire,
 * la fiche exige qu'elle dépasse vingt caractères, et **un fichier disparu la
 * fait rougir**.
 *
 * ⚠️ `/help` n'est pas une dette technique : c'est une **question de produit**.
 * Il n'existe aucun contenu d'aide, et trancher entre « retirer les deux liens »
 * et « écrire la page » n'est pas un arbitrage que le code peut rendre. *Un lot
 * de passage corrige ce que le produit a déjà décidé, et nomme ce qu'il n'a pas
 * décidé.*
 */
export const EBAUCHES_RESTANTES: Record<string, string> = {
  "[locale]/(marketing)/help/page.tsx":
    "Liée DEUX fois depuis l'accueil (pied de page et menu de l'en-tête) et aucun contenu d'aide n'existe dans le produit : retirer les liens ou écrire la page est un arbitrage du propriétaire, pas une correction technique. Nommée dans R51.1.",
};

/** Une page est-elle encore un bouchon de migration ? */
export function estUneEbauche(source: string): boolean {
  return source.includes(MARQUE_DEBAUCHE);
}
