/**
 * garde-d-enrolement.ts — ce qu'un Voyageur doit avoir fait, et QUAND (R41.12 ④).
 * ==============================================================================
 * **Pur, zéro import d'infrastructure.** Le service lit la base et passe les
 * champs ; cette règle tranche.
 *
 * ── CE QUE LE VERROU GARDAIT, ET CE QU'IL GARDE MAINTENANT ─────────────────
 * Le verrou D31 bloquait l'**acceptation** sur DEUX conditions à la fois : le
 * profil de Voyageur, et le compte Stripe. Il demandait donc de remplir un
 * formulaire de paiement **avant même de savoir si l'on transportera** — c'est la
 * friction que R41.12 vise.
 *
 * **Les deux conditions ne gardent pourtant pas la même chose.**
 *
 * · Le **profil** dit qui se présente à un Expéditeur : c'est une condition pour
 *   **accepter**, et elle ne bouge pas.
 * · Le **compte Stripe** dit comment on sera payé : il n'a aucun rôle au moment
 *   d'accepter — *l'argent est capturé sur le compte de Yamba* (D39), pas sur
 *   celui du Voyageur.
 *
 * ── POURQUOI À LA PRISE EN CHARGE, ET PAS AU VERSEMENT ─────────────────────
 * Deux raisons, et la seconde a été décisive (D322 1B).
 *
 * ① **C'est le dernier moment où un refus ne coûte rien à l'Expéditeur** : son
 * colis n'a pas encore quitté ses mains. Au versement, le transport a eu lieu —
 * refuser n'y change plus rien.
 *
 * ② **C'est la seule vérification d'identité du côté qui TRANSPORTE.** Stripe
 * vérifie le Voyageur pour le payer ; reculer ce verrou jusqu'au versement
 * laisserait un inconnu non vérifié **prendre un colis**. L'échelle d'identité
 * (D322) place donc « prendre un colis en charge » à l'échelon 3.
 *
 * ── ET C'EST `payouts` QUI COMPTE, PAS `charges` ───────────────────────────
 * Le compte d'un Voyageur **n'encaisse jamais** (#694) : exiger
 * `charges_enabled` était un drapeau emprunté, et il empêchait de retirer
 * `card_payments`. La garde lit donc ce que Stripe dit des **versements**.
 */

/** Ce que la base sait du Voyageur, nommé par ce que cela VEUT dire. */
export type EtatDEnrolement = {
  /** Une page de Voyageur existe-t-elle ? */
  readonly pageExiste: boolean;
  /** `onboardingStep` — « PROFILE » signifie qu'il n'a pas dépassé le profil. */
  readonly etape: string | null;
  /** `stripeOnboardingComplete` — le dossier a été envoyé. */
  readonly dossierEnvoye: boolean;
  /** `stripePayoutsEnabled` — Stripe accepte de verser sur ce compte. */
  readonly versementsActifs: boolean;
};

/** Le motif d'un refus, jamais une phrase : *une règle ne rend que des codes.* */
export type RefusDEnrolement = "PROFILE_INCOMPLETE" | "PAYOUTS_NOT_READY" | null;

/**
 * **ACCEPTER** — le profil suffit. *Un Voyageur s'engage avant de savoir
 * comment il sera payé, comme n'importe qui accepte un travail avant de donner
 * son RIB.*
 */
export function refusPourAccepter(etat: EtatDEnrolement): RefusDEnrolement {
  if (!etat.pageExiste || etat.etape === "PROFILE") return "PROFILE_INCOMPLETE";
  return null;
}

/**
 * **PRENDRE EN CHARGE** — le profil ET le compte de versement.
 *
 * L'ordre des refus porte la hiérarchie : un profil incomplet se répare dans
 * Yamba, un dossier Stripe chez Stripe. *On demande d'abord ce qu'on peut
 * obtenir sans sortir.*
 */
export function refusPourPrendreEnCharge(etat: EtatDEnrolement): RefusDEnrolement {
  const profil = refusPourAccepter(etat);
  if (profil !== null) return profil;
  if (!etat.dossierEnvoye || !etat.versementsActifs) return "PAYOUTS_NOT_READY";
  return null;
}
