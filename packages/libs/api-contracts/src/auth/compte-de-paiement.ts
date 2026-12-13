/**
 * compte-de-paiement.ts — l'état du compte de paiement d'un Voyageur (R41.15 / D322)
 * ===================================================================================
 * **Une seule règle, deux écrivains.** Les trois drapeaux Stripe d'un
 * `CarrierPage` sont écrits à **deux endroits** : le rafraîchissement
 * d'onboarding (`auth-service/carrier.controller.ts`, qui appelle
 * `accounts.retrieve`) et le webhook `account.updated`
 * (`deal-service/stripe-webhook.controller.ts`, A87). *Deux copies d'une même
 * dérivation sont deux dérivations* — elles finissent par diverger, et ce
 * dépôt l'a payé six fois (`pricing-example`, `search-facets`, `parcel-weight`,
 * `price-gauge`, `bag-products`, `capacite-restante`).
 *
 * ── LE DÉFAUT QUE CE MODULE CORRIGE ────────────────────────────────────────
 * `CarrierPage.isVerified` est lu sur le profil public, sur les cartes de
 * trajet, dans la fiche de réservation, dans la fiche de demande — **et il
 * donne +3 points de classement** dans le flux (`feed-ranking.ts`). Mesuré le
 * 13/12/2026 : **rien dans tout le dépôt ne le posait jamais à `true`.**
 * Toutes les occurrences étaient des `select`.
 *
 * *Un badge sans écrivain est pire qu'un badge absent : il finira par être posé
 * à la main en base, sans règle.* Et son jumeau de la ligne voisine,
 * `isSuperCarrier`, EN A un (`reputation.service.ts` : `level === "TOP"`) —
 * *lis les lignes voisines ensemble : toute différence est soit une décision,
 * soit un bug.*
 *
 * ── CE QUE LE BADGE DIT, ET CE QU'IL NE DIT PAS ────────────────────────────
 * Il dit : **Stripe accepte de verser de l'argent sur ce compte**, ce qui
 * suppose que son titulaire a rempli son dossier et passé les contrôles
 * d'identité de Stripe. C'est l'**échelon 3** de l'échelle d'identité (D322).
 *
 * Il ne dit **pas** « identité vérifiée » : ce mot est réservé à l'échelon 4
 * (un contrôle de pièce déclenché au seuil), qui n'existe pas encore. *Un badge
 * dit ce qui a été vérifié et par qui, jamais un « vérifié » nu.*
 *
 * ── POURQUOI UNE PROJECTION STOCKÉE PLUTÔT QU'UN CALCUL À LA LECTURE ───────
 * `isVerified` est **dérivé** de deux des trois drapeaux. On pourrait le
 * calculer à chaque lecture — mais il est lu par la recherche et par le
 * classement, qui sélectionnent ce seul champ ; le recalculer obligerait
 * chaque lecteur à sélectionner les deux colonnes et à refaire la conjonction,
 * soit **autant de copies de la règle que de lecteurs**. La projection reste
 * donc en base, et c'est ce module qui garantit que les deux écrivains la
 * calculent pareil.
 */

/** Les trois drapeaux tels que Stripe les rend (compte connecté). */
export type DrapeauxDuCompteStripe = {
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
};

/** Les quatre champs de `CarrierPage` qui en découlent. */
export type EtatDuComptePaiement = {
  stripeChargesEnabled: boolean;
  stripePayoutsEnabled: boolean;
  stripeOnboardingComplete: boolean;
  /** Échelon 3 — « Compte de paiement vérifié ». JAMAIS « identité vérifiée ». */
  isVerified: boolean;
};

/**
 * **LA CONJONCTION NE S'ÉCRIT QU'ICI.** Une fiche interdit de la réécrire
 * ailleurs : *une source de vérité que l'on n'importe pas est un commentaire*
 * (D110).
 *
 * `payoutsEnabled` seul ne suffit pas : Stripe peut autoriser des versements
 * avant la fin des contrôles, jusqu'à certains seuils (c'est la vérification
 * DIFFÉRÉE, le mécanisme même que R41.12 veut exploiter). On exige donc aussi
 * `detailsSubmitted` — le titulaire a bien rempli son dossier.
 */
export function comptePaiementVerifie(drapeaux: DrapeauxDuCompteStripe): boolean {
  return drapeaux.payoutsEnabled === true && drapeaux.detailsSubmitted === true;
}

/** Les quatre champs à écrire, depuis les trois drapeaux. */
export function etatDuComptePaiement(drapeaux: DrapeauxDuCompteStripe): EtatDuComptePaiement {
  return {
    stripeChargesEnabled: drapeaux.chargesEnabled === true,
    stripePayoutsEnabled: drapeaux.payoutsEnabled === true,
    stripeOnboardingComplete: drapeaux.detailsSubmitted === true,
    isVerified: comptePaiementVerifie(drapeaux),
  };
}
