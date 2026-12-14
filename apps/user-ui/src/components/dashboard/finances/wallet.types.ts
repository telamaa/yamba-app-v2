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

export type CarrierWallet = {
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
