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

/* ══ D326 — LE CALENDRIER DE VERSEMENT DU COMPTE CONNECTÉ ═══════════════════ */

/**
 * **Yamba transfère vers un SOLDE, pas vers une banque.** `TRANSFER_PAYOUT`
 * appelle `stripe.transfers.create` : l'argent arrive dans le solde Stripe du
 * compte connecté. Le virement vers la banque part **ensuite**, selon le
 * calendrier de ce compte — segment que le produit n'annonçait **nulle part**.
 *
 * Ce calendrier n'est pas fixé par Yamba : `accounts.create` ne le déclare pas,
 * donc c'est le défaut de Stripe **pour le pays** qui s'applique, et
 * `service_agreement: "full"` laisse le Voyageur changer le sien. *La seule
 * façon de savoir quand il sera payé est de le DEMANDER à Stripe* — ce que la
 * route de statut fait déjà, en jetant cette moitié de la réponse.
 */
export const RYTHMES_DE_VERSEMENT = ["QUOTIDIEN", "HEBDOMADAIRE", "MENSUEL", "MANUEL"] as const;
export type RythmeDeVersement = (typeof RYTHMES_DE_VERSEMENT)[number];

/** Les sept ancrages hebdomadaires, tels que Stripe les nomme. */
export const JOURS_DANCRAGE = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
export type JourDAncrage = (typeof JOURS_DANCRAGE)[number];

/**
 * Ce que le serveur sert. **`null` quand le calendrier est illisible**, et
 * l'écran ne dit alors rien : troisième cas de D325 (1C), appliqué à un bloc
 * entier plutôt qu'à une phrase. *Dire moins, jamais faux.*
 */
export type CalendrierDeVersement = {
  rythme: RythmeDeVersement;
  /**
   * `delay_days` — le nombre de jours pendant lesquels Stripe retient un montant
   * transféré avant qu'il devienne versable. C'est, littéralement, le délai que
   * le Voyageur VIT en plus de la fenêtre de Yamba. `null` quand Stripe ne le
   * dit pas (toujours le cas de `MANUEL`, où il n'a pas de sens).
   */
  joursDeBattement: number | null;
  /** `HEBDOMADAIRE` : un `JourDAncrage`. Sinon `null`. */
  jourDAncrage: JourDAncrage | null;
  /** `MENSUEL` : le quantième (1 à 31). Sinon `null`. */
  quantiemeDAncrage: number | null;
};
