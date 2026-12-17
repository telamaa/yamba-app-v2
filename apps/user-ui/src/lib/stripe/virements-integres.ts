/**
 * virements-integres.ts — ce que le composant Virements intégré doit savoir (R62 lot 2, D341).
 * =============================================================================================
 * **Pur, zéro import de composant** : le harnais de fiches du site est `testEnvironment: node` et
 * ne rend rien (frontière A223/A224). *Une règle qu'on veut éprouver sort de l'écran.*
 *
 * ── CE QU'IL PORTE, ET POURQUOI CHAQUE MORCEAU EST ICI ──────────────────────
 *   ① **le nom de l'usage** — il doit être exactement celui de la liste fermée du serveur, et une
 *      fiche le compare au SOURCE du service (`readFileSync`, jamais un `import` : une dépendance
 *      de build coupleraient deux contrôles de CI, D93) ;
 *   ② **l'apparence** — les jetons de la charte, en clair et en sombre, pour que l'écran de Stripe
 *      ne soit pas un rectangle étranger au milieu de la page ;
 *   ③ **la condition de montage** — sans clé publiable, on n'affiche pas une boîte vide.
 */
import { MANGO } from "@/lib/charte-de-couleurs";

/**
 * **L'usage demandé au serveur.** Il n'y en a qu'un ici, et c'est délibéré : *un composant qui
 * demanderait « tout » ferait signer au serveur une autorisation que personne n'a décidée*
 * (D341 § 1J).
 */
export const USAGE_DU_RIB = "rib" as const;

/** Le composant Connect monté par cet écran, sous le nom que Stripe lui donne. */
export const COMPOSANT_DES_VIREMENTS = "payouts" as const;

/**
 * ⚠️ **LA FENÊTRE SUDO EST RÉCLAMÉE DEUX FOIS, ET IL FAUT LE SAVOIR.**
 *
 * `fetchClientSecret` n'est **pas** appelée une seule fois : Stripe la rappelle quand la session
 * expire. L'appel repasse donc par `POST /carrier/account-session`, qui exige sudo pour cet
 * usage — *un secret qui se renouvelle renouvelle aussi sa condition.*
 *
 * La fenêtre dure **15 minutes** (D65) et la session de compte est de courte durée : dans la vie
 * réelle, le membre qui reste sur l'écran plus longtemps que sa fenêtre verra la porte se
 * redemander. **C'est le comportement voulu**, pas un défaut — mais écrit ici, parce qu'un
 * deuxième code e-mail surprend si personne ne l'a annoncé.
 */
export const LE_SECRET_SE_RENOUVELLE = true;

/**
 * Les jetons d'apparence de Connect, **tirés de la charte** et non recopiés.
 *
 * *Une source de vérité qu'on n'importe pas est un commentaire* (D110) : les couleurs viennent de
 * `charte-de-couleurs.ts`, jamais d'un littéral posé ici.
 *
 * Les bornes sont celles du SDK (`exportedTypes/shared.d.ts`) : `borderRadius` au plus 24 px,
 * `spacingUnit` entre 8 et 20 px, `fontSizeBase` entre 1 et 40 px. On reste dans les valeurs de la
 * maison — rayon `rounded-xl` = 12 px, comme la tuile de photo (R48.2).
 */
export function apparenceDeConnect(sombre: boolean): Readonly<Record<string, string>> {
  return sombre
    ? {
        colorPrimary: MANGO.surSombre,
        colorBackground: "#020617", // slate-950, le fond du <body> en sombre
        colorText: "#f8fafc", // slate-50
        colorDanger: "#f87171", // red-400 — lisible sur fond sombre
        borderRadius: "12px",
        spacingUnit: "10px",
        buttonPrimaryColorBackground: MANGO.repos,
        buttonPrimaryColorBorder: MANGO.repos,
        buttonPrimaryColorText: MANGO.encre,
      }
    : {
        colorPrimary: MANGO.repos,
        colorBackground: "#ffffff",
        colorText: "#0f172a", // slate-900
        colorDanger: "#dc2626", // red-600
        borderRadius: "12px",
        spacingUnit: "10px",
        buttonPrimaryColorBackground: MANGO.repos,
        buttonPrimaryColorBorder: MANGO.repos,
        buttonPrimaryColorText: MANGO.encre,
      };
}

/**
 * ⚠️ **SANS CLÉ PUBLIABLE, ON N'AFFICHE RIEN — ET SURTOUT PAS UNE BOÎTE VIDE.**
 *
 * Le dépôt a déjà payé ce défaut une fois : `StepPayment` porte un garde-fou parce que le Payment
 * Element *« peut échouer à se charger APRÈS un intent valide […] Sans ce garde-fou, l'échec est
 * silencieux : une boîte vide. »* Même famille ici, un cran plus tôt : en développement la clé est
 * souvent absente, et le composant rendrait un cadre muet.
 *
 * *Un écran qui ne peut pas aboutir ne s'affiche pas* (A209) — l'appelant retombe alors sur le lien
 * vers le tableau de bord hébergé, qui, lui, ne demande aucune clé publiable.
 */
export function peutMonterLesVirements(clePubliable: string | undefined | null): boolean {
  return typeof clePubliable === "string" && clePubliable.trim().length > 0;
}
