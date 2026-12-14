/**
 * bilan.api.ts — le bilan d'argent du membre (D179 lot 3a)
 * =========================================================
 * `GET /me/wallet` (A83, deal-service) sert **les deux rôles dans une seule
 * réponse** : le portefeuille du Voyageur (ce qui va lui être versé) et les
 * paiements de l'Expéditeur (ce qu'il a payé, bloqué, remboursé).
 *
 * **Les totaux sont calculés par le SERVEUR, et le téléphone ne recalcule
 * jamais.** C'est la décision 2A d'A83, et elle a une conséquence pratique :
 * aucune somme de cette réponse ne doit être additionnée ici. Un front qui
 * recalcule finit par afficher un total que le serveur contredit, et c'est
 * l'écran de l'argent — *deux comptes qui se contredisent valent moins qu'un
 * seul* (D117).
 *
 * ── CE TYPE EST UN MIROIR DE LECTURE, PAS LE CONTRAT ────────────────────────
 * On ne déclare que ce qui est AFFICHÉ, comme le site (`wallet.types.ts`) : le
 * contrat Zod vit dans `@packages/api-contracts`, que le bundle Metro n'embarque
 * pas (A223 — deux programmes TypeScript, et zod reste hors de l'app).
 *
 * *Et un miroir se vérifie* : une fiche confronte ces chaînes d'état au contrat
 * réel, parce qu'un état ajouté au serveur et absent ici s'afficherait comme un
 * libellé manquant.
 */
import { apiFetch } from '@/lib/api/client';

/** Les états d'un versement, tels que le serveur les nomme. */
export type EtatDeVersement =
  | 'UPCOMING'
  | 'PENDING'
  | 'BLOCKED'
  | 'FROZEN'
  | 'SENT'
  | 'HELD'
  | 'REVERSED';

/** Les états d'un paiement d'Expéditeur. */
export type EtatDePaiement =
  | 'AUTHORIZED'
  | 'HELD'
  | 'RELEASED'
  | 'RELEASED_NO_CHARGE'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';

export type Corridor = { originCity: string; destinationCity: string };

export type LigneDeVersement = {
  bookingId: string;
  corridor: Corridor;
  counterpartFirstName: string | null;
  kind: 'DELIVERY' | 'LATE_CANCELLATION';
  state: EtatDeVersement;
  /** `null` quand le montant n'est pas encore arrêté — l'écran écrit alors « — ». */
  amountCents: number | null;
  currencyCode: string;
  date: string | null;
};

export type LigneDePaiement = {
  bookingId: string;
  corridor: Corridor;
  counterpartFirstName: string | null;
  state: EtatDePaiement;
  amountCents: number;
  refundAmountCents: number | null;
  currencyCode: string;
  date: string | null;
};

/**
 * **R41.13 ③ — L'ÉTAPE BANCAIRE, par Voyageur.** `SENT` s'arrête au solde Stripe ;
 * le virement vers la banque était invisible. L'état est DÉRIVÉ côté serveur :
 * le natif traduit une clé, il ne recompose rien.
 *
 * `null` quand il n'y a pas de page de Voyageur — *une absence de compte n'est
 * pas un compte en panne.*
 */
export type EtapeBancaire = {
  state: string;
  last4: string | null;
  lastPayoutAt: string | null;
  accountChangedAt: string | null;
};

export type BilanDuVoyageur = {
  bank: EtapeBancaire | null;
  upcomingCents: number;
  pendingCents: number;
  blockedCents: number;
  sentCents: number;
  sentThisMonthCents: number;
  currencyCode: string;
  items: LigneDeVersement[];
};

export type BilanDeLExpediteur = {
  heldCents: number;
  spentCents: number;
  refundedCents: number;
  currencyCode: string;
  items: LigneDePaiement[];
};

export type Bilan = {
  carrier: BilanDuVoyageur;
  shipper: BilanDeLExpediteur;
  generatedAt: string;
};

export function lireMonBilan(): Promise<Bilan> {
  return apiFetch<Bilan>('/me/wallet');
}
