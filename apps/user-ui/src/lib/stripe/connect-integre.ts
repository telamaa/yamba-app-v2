/**
 * connect-integre.ts — ce que TOUT composant Connect intégré partage (R62 lots 2 et 5, D341).
 * =============================================================================================
 * **Pur, zéro import de composant** : le harnais de fiches du site est `testEnvironment: node` et ne
 * rend rien (frontière A223/A224). *Une règle qu'on veut éprouver sort de l'écran.*
 *
 * ── POURQUOI CE FICHIER NAÎT AU LOT 5, ET PAS AVANT ─────────────────────────
 * L'apparence et la condition de montage vivaient dans `virements-integres.ts`, écrites pour **un**
 * composant. Le lot 5 en monte un **second** (l'activation). Mesuré avant d'écrire : il n'existait
 * **qu'une** copie.
 *
 * > *Une seconde copie naît toujours le jour où la première suffisait encore* (D110).
 *
 * C'est le **troisième** déplacement de cette forme en deux jours — `useIsDarkMode` au lot 2,
 * `casesDeLaGrille` à R48.2 ②, celui-ci. *Le bon moment pour extraire, c'est à la deuxième
 * DEMANDE, pas à la deuxième copie.*
 *
 * ⚠️ **Et `peutMonterLesVirements` n'a pas été « réutilisée » sous son ancien nom** : un prédicat
 * qui parle de virements et sert à l'activation est un **mensonge de nommage**. Il est renommé, et
 * l'ancien domicile ne garde que ce qui lui appartient vraiment.
 */
import { MANGO } from "@/lib/charte-de-couleurs";

/**
 * ⚠️ **LE SECRET SE RENOUVELLE, ET LA CONDITION AVEC LUI.**
 *
 * `fetchClientSecret` n'est **pas** appelée une seule fois : Stripe la rappelle quand la session
 * expire. L'appel repasse donc par `POST /carrier/account-session`, **avec ses gardes** — pour
 * l'usage `rib`, la fenêtre sudo (D65).
 *
 * > *Un secret qui se renouvelle renouvelle aussi sa condition.*
 *
 * Écrit ici plutôt que découvert en recette : un deuxième code e-mail surprend si personne ne l'a
 * annoncé.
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
 *
 * ⚠️ **Les deux teintes de fond et de texte sont écrites en hexadécimal, et c'est une FRONTIÈRE,
 * pas une dette** : `appearance.variables` n'accepte que des chaînes — aucune classe Tailwind n'y
 * entre — et la valeur doit être EXACTEMENT celle du fond de la page, sinon le cadre de Stripe se
 * voit comme un rectangle rapporté. Elles sont recensées comme telles dans `couleurs-nommees`.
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
 * Le dépôt a déjà payé ce défaut : `StepPayment` porte un garde-fou parce que le Payment Element
 * *« peut échouer à se charger APRÈS un intent valide […] Sans ce garde-fou, l'échec est
 * silencieux : une boîte vide. »* Même famille ici, un cran plus tôt : en développement la clé est
 * souvent absente, et le composant rendrait un cadre muet.
 *
 * *Un geste qui ne peut pas aboutir ne s'affiche pas* (A209) — l'appelant retombe alors sur le
 * parcours HÉBERGÉ, qui, lui, ne demande aucune clé publiable.
 */
export function peutMonterUnComposantConnect(clePubliable: string | undefined | null): boolean {
  return typeof clePubliable === "string" && clePubliable.trim().length > 0;
}
