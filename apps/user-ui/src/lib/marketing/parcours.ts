/**
 * parcours.ts — les huit étapes du produit, en UN seul endroit (R55.1 ⑤, D346)
 * ============================================================================
 * **Pourquoi ce module existe.** Les huit étapes (quatre Expéditeur, quatre
 * Voyageur) vivaient dans `HowItWorksSection.tsx`, c'est-à-dire **dans le
 * composant qui s'en sert**. Au moment où une page dédiée les affiche aussi,
 * cette liste devient une **source de vérité** — et *une règle écrite DANS le
 * composant qui s'en sert ne protège qu'une page* (D93).
 *
 * La page **ne recopie aucune phrase** de la section : les deux lisent les mêmes
 * clés i18n (`home.how.*`). *Deux textes pour une même explication divergent*
 * (D110) — et ici la divergence porterait sur ce que le produit PROMET.
 *
 * ── CE QUE CE MODULE NE CONTIENT PAS, ET POURQUOI ───────────────────────────
 * **Aucune icône.** Une icône est un composant React : la mettre ici ferait
 * entrer `lucide-react` dans un module que le harnais d'A224 doit pouvoir
 * charger (`testEnvironment: node`, zéro rendu). Les deux surfaces associent
 * elles-mêmes un glyphe à chaque identifiant — *ce qui se teste sort de
 * l'écran ; ce qui se dessine y reste.*
 */

/** Les deux faces du produit. Union fermée : pas de troisième onglet surprise. */
export const FACES_DU_PARCOURS = ["send", "travel"] as const;
export type FaceDuParcours = (typeof FACES_DU_PARCOURS)[number];

/**
 * Les étapes, **dans l'ordre où elles arrivent au membre**.
 *
 * L'identifiant est la clé i18n : `home.how.<face>.<id>.title` et `.description`
 * — **littérale côté dictionnaire**, jamais inventée. Une fiche vérifie que les
 * seize entrées existent dans les DEUX langues : une clé calculée se type
 * toujours et manque au dictionnaire en silence (leçon D179 3a, D83).
 */
export const ETAPES_DU_PARCOURS: Readonly<Record<FaceDuParcours, readonly string[]>> = {
  send: ["find", "book", "handoff", "delivered"],
  travel: ["publish", "accept", "deliver", "paid"],
};

/** La clé i18n du titre d'une étape — littérale par construction. */
export function cleDuTitre(face: FaceDuParcours, etape: string): string {
  return `${face}.${etape}.title`;
}

/** La clé i18n de la description d'une étape. */
export function cleDeLaDescription(face: FaceDuParcours, etape: string): string {
  return `${face}.${etape}.description`;
}

/**
 * L'ancre de la section d'accueil (R55.1 ⑤).
 *
 * Elle n'existait pas : le lien du pied de page et celui du menu pointaient
 * `/how-it-works`, qui rendait **404**, et la section n'offrait **aucune ancre**
 * — donc aucune des deux destinations possibles n'était atteignable. *Une
 * section sans ancre est une section qu'on ne peut pas citer.*
 */
export const ANCRE_DU_PARCOURS = "comment-ca-marche";
