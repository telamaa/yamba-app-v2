/**
 * wallet.types.ts — forme LUE de GET /me/wallet (A83)
 * ===================================================
 * Miroir de lecture du contrat `WalletResponse` (@packages/api-contracts,
 * source de vérité côté serveur) : seuls les champs affichés sont déclarés,
 * comme pour les autres DTO du front (le paquet Zod n'est pas embarqué).
 */

export type WalletPayoutState = "UPCOMING" | "PENDING" | "BLOCKED" | "FROZEN" | "SENT" | "HELD" | "REVERSED";
export type WalletPaymentState = "AUTHORIZED" | "HELD" | "RELEASED" | "RELEASED_NO_CHARGE" | "REFUNDED" | "PARTIALLY_REFUNDED";

export type WalletPayoutItem = {
  bookingId: string;
  tripId: string;
  bookingStatus: string;
  corridor: { originCity: string; destinationCity: string };
  counterpartFirstName: string | null;
  kind: "DELIVERY" | "LATE_CANCELLATION";
  state: WalletPayoutState;
  amountCents: number | null;
  currencyCode: string;
  date: string | null;
};

/**
 * **R41.13 ③ — L'ÉTAPE BANCAIRE, et elle est au niveau du PORTEFEUILLE.**
 *
 * `SENT` veut dire « le transfert est exécuté » : il s'arrête au solde Stripe
 * du Voyageur. L'étape suivante — le virement vers sa banque — est **agrégée**
 * par Stripe : un seul virement couvre plusieurs transferts. *Le transfert
 * appartient à la réservation ; le virement bancaire appartient au Voyageur.*
 *
 * ⛔ **DÉCLARÉ PAR R77.4, ET IL MANQUAIT.** Le serveur le sert depuis R41.13 ③ ;
 * ce miroir — écrit et maintenu à la main — ne le déclarait pas, donc le site
 * **ne pouvait pas le voir**. C'est le défaut de D362 (`skipped`, servi et non
 * déclaré) rejoué sur un autre contrat : *un type faux est un type qui a cessé
 * de correspondre*, et celui-ci était faux par omission.
 */
export type CarrierBankLeg = {
  /** Clé de libellé, fermée — le front TRADUIT, il ne recompose pas. */
  state: string;
  /** Les quatre derniers chiffres, pour reconnaître SON compte. Jamais l'IBAN. */
  last4: string | null;
  /** Dernier virement bancaire CONNU (`arrival_date` de Stripe). */
  lastPayoutAt: string | null;
  /** Un changement de RIB suspend les virements : la date explique l'attente. */
  accountChangedAt: string | null;
};

export type CarrierWallet = {
  /** `null` quand le Voyageur n'a pas de page de Voyageur : *une absence de compte n'est pas un compte en panne.* */
  bank: CarrierBankLeg | null;
  upcomingCents: number;
  pendingCents: number;
  blockedCents: number;
  sentCents: number;
  /** D328 — `null` dès qu'une période est choisie : « ce mois » dans « juillet 2026 » ne veut rien dire. */
  sentThisMonthCents: number | null;
  currencyCode: string;
  items: WalletPayoutItem[];
  /** R42 / D328 — les mois qui contiennent une ligne, calculés sur la projection NON filtrée. */
  availablePeriods: string[];
};

export type WalletPaymentItem = {
  bookingId: string;
  tripId: string;
  bookingStatus: string;
  corridor: { originCity: string; destinationCity: string };
  counterpartFirstName: string | null;
  state: WalletPaymentState;
  amountCents: number;
  refundAmountCents: number | null;
  retentionCents: number | null;
  /** Recette 02-ADMIN § 5.15 (ANO-ADM-36) — ce que l'Expéditeur a finalement payé, et pourquoi le remboursement est partiel. */
  keptCents?: number | null;
  partialKind?: "LATE_CANCELLATION" | "AFTER_COMPLETION" | null;
  currencyCode: string;
  date: string | null;
};

export type ShipperWallet = {
  heldCents: number;
  spentCents: number;
  refundedCents: number;
  currencyCode: string;
  items: WalletPaymentItem[];
  /** R42 / D328 — idem : le même paramètre borne les deux onglets. */
  availablePeriods: string[];
};

export type WalletResponse = {
  success: true;
  /** R42 / D328 — la période réellement appliquée, renvoyée par le serveur. */
  period: string | null;
  carrier: CarrierWallet;
  shipper: ShipperWallet;
  generatedAt: string;
};
