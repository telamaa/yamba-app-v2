/**
 * wallet.service.ts — le portefeuille des deux rôles, calculé serveur (A83)
 * ========================================================================
 * Emplacement : apps/deal-service/src/services/wallet.service.ts
 *
 * Fonction PURE : des enregistrements Booking (déjà filtrés par rôle) + les
 * prénoms des contreparties + une horloge → totaux et lignes du contrat
 * `WalletResponse`. Aucune règle d'argent nouvelle ici : chaque ligne
 * reflète des champs posés par les transitions (payoutStatus, refund,
 * retention…). Le front affiche, ne recalcule jamais (décision 2A).
 */

import type { CarrierWallet, ShipperWallet, WalletPaymentItem, WalletPayoutItem } from "@packages/api-contracts";
import { etapeBancaire } from "@packages/api-contracts"; // R41.13 ③ puis R43.1 / D333
import { bornerALaPeriode, periodesDisponibles } from "./periode-de-portefeuille"; // R42 / D328

/** Sous-ensemble Booking lu par le portefeuille (mêmes noms que Prisma). */
export type WalletBookingRecord = {
  id: string;
  tripId: string;
  shipperId: string;
  carrierId: string;
  status: string;
  trip: { originCity: string; destinationCity: string };
  pricing: { transportCents: number; totalShipperCents: number; currencyCode: string };
  requestedAt: Date;
  updatedAt: Date;
  capturedAt?: Date | null;
  payoutDueAt?: Date | null;
  completedAt?: Date | null;
  refundedAt?: Date | null;
  refundAmountCents?: number | null;
  retentionCents?: number | null;
  retentionDisposition?: string | null;
  payoutStatus?: string | null;
  payoutSentAt?: Date | null;
  payoutAmountCents?: number | null;
  payoutFailureReason?: string | null;
};

export type WalletCounterparts = Map<string, { firstName: string | null }>;

const iso = (d: Date | null | undefined): string | null => (d ? new Date(d).toISOString() : null);
const sum = (items: { amountCents: number | null }[]): number => items.reduce((acc, i) => acc + (i.amountCents ?? 0), 0);

function sameMonthUtc(a: Date, b: Date): boolean {
  return a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth();
}

/* ══ Voyageur ═════════════════════════════════════════════════ */

export function toPayoutItem(b: WalletBookingRecord, counterparts: WalletCounterparts): WalletPayoutItem | null {
  const base = {
    bookingId: b.id,
    tripId: b.tripId,
    bookingStatus: b.status as WalletPayoutItem["bookingStatus"],
    corridor: { originCity: b.trip.originCity, destinationCity: b.trip.destinationCity },
    counterpartFirstName: counterparts.get(b.shipperId)?.firstName ?? null,
    currencyCode: b.pricing.currencyCode,
  };
  const kind: WalletPayoutItem["kind"] = b.status === "CANCELLED" ? "LATE_CANCELLATION" : "DELIVERY";
  // D50 : le net ; A80 : la compensation ; C-PR2 (D55) : le net ajusté par une médiation — `payoutAmountCents` d'abord.
  const amount = b.status === "CANCELLED" ? (b.payoutAmountCents ?? null) : (b.payoutAmountCents ?? b.pricing.transportCents);

  if (b.status === "DELIVERED") {
    return { ...base, kind, state: "UPCOMING", amountCents: b.pricing.transportCents, date: iso(b.payoutDueAt) };
  }
  if (b.status === "DISPUTED") {
    return { ...base, kind, state: "FROZEN", amountCents: b.pricing.transportCents, date: iso(b.updatedAt) };
  }
  if (b.status === "CANCELLED" && b.retentionDisposition === "HELD_FOR_MEDIATION") {
    return { ...base, kind, state: "HELD", amountCents: null, date: iso(b.refundedAt ?? b.updatedAt) };
  }
  if (b.status === "COMPLETED" || (b.status === "CANCELLED" && b.retentionDisposition === "CARRIER")) {
    switch (b.payoutStatus) {
      case "SENT":
        return { ...base, kind, state: "SENT", amountCents: amount, date: iso(b.payoutSentAt) };
      case "FAILED":
        return b.payoutFailureReason === "CARRIER_ACCOUNT_NOT_READY"
          ? { ...base, kind, state: "BLOCKED", amountCents: amount, date: iso(b.updatedAt) }
          : { ...base, kind, state: "PENDING", amountCents: amount, date: iso(b.updatedAt) };
      case "PENDING":
        return { ...base, kind, state: "PENDING", amountCents: amount, date: iso(b.updatedAt) };
      case "REVERSED":
        return { ...base, kind, state: "REVERSED", amountCents: amount, date: iso(b.updatedAt) }; // A87 : sous examen
      default:
        return null; // COMPLETED antérieur à B4 sans versement tracé : rien à montrer
    }
  }
  return null; // PENDING / ACCEPTED / PICKED_UP / DECLINED / EXPIRED : pas d'argent sortant
}

/**
 * **R41.13 ③ — L'AXE B TEL QUE LA BASE LE PORTE** (sur `CarrierPage`).
 *
 * `null` quand le Voyageur n'a pas de page : *une absence de compte n'est pas un
 * compte en panne*, et les deux ne se disent pas pareil à l'écran.
 */
export type CarrierBankRecord = {
  payoutsBlockedReason: string | null;
  bankAccountLast4: string | null;
  bankAccountChangedAt: Date | null;
  lastBankPayoutAt: Date | null;
  lastBankPayoutStatus: string | null;
} | null;

/**
 * L'étape bancaire, **dérivée** — le front traduit une clé, il ne recompose
 * rien. C'est la doctrine du portefeuille depuis A83 : *chaque ligne porte un
 * état de vocabulaire produit, le front reflète.*
 */
export function toBankLeg(page: CarrierBankRecord): CarrierWallet["bank"] {
  /**
   * R43.1 / D333 — la projection a DÉMÉNAGÉ dans le contrat, parce qu'un second
   * service doit servir les mêmes faits (`/carrier/onboarding/stripe/status`).
   * *Une source de vérité qu'on n'importe pas est un commentaire* (D110).
   *
   * Au passage, les deux transtypages en aveugle ont disparu : un
   * `payoutsBlockedReason` inconnu entrait dans le `switch` et en ressortait **en
   * se faisant passer pour « aucun blocage »**.
   */
  return etapeBancaire(page);
}

export function buildCarrierWallet(
  bookings: WalletBookingRecord[],
  counterparts: WalletCounterparts,
  now: Date,
  bank: CarrierBankRecord = null,
  /** R42 / D328 — `YYYY` ou `YYYY-MM`, validé au contrat. `null` = tout. */
  periode: string | null = null
): CarrierWallet {
  const toutes = bookings
    .map((b) => toPayoutItem(b, counterparts))
    .filter((i): i is WalletPayoutItem => i !== null)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  /**
   * **Les périodes se calculent sur la projection NON filtrée**, sinon le
   * sélecteur ne proposerait plus que la période déjà choisie — une porte qui
   * se referme derrière soi.
   */
  const availablePeriods = periodesDisponibles(toutes);
  const items = bornerALaPeriode(toutes, periode);
  const of = (state: WalletPayoutItem["state"]) => items.filter((i) => i.state === state);
  const sent = of("SENT");
  return {
    upcomingCents: sum(of("UPCOMING")),
    pendingCents: sum(of("PENDING")) + sum(of("BLOCKED")) + sum(of("FROZEN")),
    blockedCents: sum(of("BLOCKED")),
    sentCents: sum(sent),
    /**
     * D328 — **nul dès qu'une période est choisie** : « ce mois » à l'intérieur
     * de « juillet 2026 » est soit redondant soit contradictoire, et l'écran
     * retire la carte plutôt que de dire deux choses. *Dire moins, jamais faux.*
     */
    sentThisMonthCents:
      periode === null
        ? sum(sent.filter((i) => i.date !== null && sameMonthUtc(new Date(i.date), now)))
        : null,
    currencyCode: bookings[0]?.pricing.currencyCode ?? "EUR",
    items,
    availablePeriods,
    // R41.13 ③ — l'étape que `SENT` ne savait pas dire.
    bank: toBankLeg(bank),
  };
}

/* ══ Expéditeur ═══════════════════════════════════════════════ */

export function toPaymentItem(b: WalletBookingRecord, counterparts: WalletCounterparts): WalletPaymentItem {
  const total = b.pricing.totalShipperCents;
  const base = {
    bookingId: b.id,
    tripId: b.tripId,
    bookingStatus: b.status as WalletPaymentItem["bookingStatus"],
    corridor: { originCity: b.trip.originCity, destinationCity: b.trip.destinationCity },
    counterpartFirstName: counterparts.get(b.carrierId)?.firstName ?? null,
    amountCents: total,
    currencyCode: b.pricing.currencyCode,
    refundAmountCents: null as number | null,
    retentionCents: null as number | null,
    keptCents: null as number | null,
    partialKind: null as WalletPaymentItem["partialKind"],
  };
  switch (b.status) {
    case "PENDING":
      return { ...base, state: "AUTHORIZED", date: iso(b.requestedAt) };
    case "ACCEPTED":
    case "PICKED_UP":
      return { ...base, state: "HELD", date: iso(b.requestedAt) };
    case "DELIVERED":
    case "DISPUTED":
      return { ...base, state: "HELD", date: iso(b.payoutDueAt ?? b.requestedAt) };
    case "COMPLETED": {
      // C-PR5b — un remboursement APRÈS la fin du deal (décision de médiation partielle C-PR2, geste commercial C-PR5b)
      // se lit comme une annulation partielle : la part gardée est « dépensée », le reste « remboursé ».
      const refund = b.refundAmountCents ?? 0;
      if (b.capturedAt && refund > 0 && refund < total) {
        // ANO-ADM-36 (recette 02-ADMIN § 5.15) — un remboursement APRÈS la fin du deal n'est PAS une retenue d'annulation :
        // le portefeuille disait « retenue 34,20 € reversée au Voyageur » après un geste commercial de 5 €. La part gardée
        // a réglé l'envoi ; aucune retenue n'existe.
        return { ...base, state: "PARTIALLY_REFUNDED", refundAmountCents: refund, keptCents: total - refund, partialKind: "AFTER_COMPLETION", date: iso(b.refundedAt ?? b.completedAt) };
      }
      if (b.capturedAt && refund >= total) return { ...base, state: "REFUNDED", refundAmountCents: refund, date: iso(b.refundedAt ?? b.completedAt) };
      return { ...base, state: "RELEASED", date: iso(b.completedAt ?? b.updatedAt) };
    }
    case "CANCELLED": {
      // Rien débité (annulé en PENDING) : l'empreinte a disparu, pas un remboursement.
      if (!b.capturedAt) return { ...base, state: "RELEASED_NO_CHARGE", date: iso(b.refundedAt ?? b.updatedAt) };
      const refund = b.refundAmountCents ?? total;
      // ANO-WEB-67 (5.19) : sans `refundedAt` (enregistrement antérieur, remboursement en cours), la ligne disait
      // « Remboursé 33,60 € le » — la date de clôture est le repli, jamais une date vide.
      const refundDate = iso(b.refundedAt ?? b.updatedAt);
      if (refund < total) {
        return { ...base, state: "PARTIALLY_REFUNDED", refundAmountCents: refund, retentionCents: total - refund, keptCents: total - refund, partialKind: "LATE_CANCELLATION", date: refundDate };
      }
      return { ...base, state: "REFUNDED", refundAmountCents: refund, date: refundDate };
    }
    default: // DECLINED / EXPIRED : jamais capturé
      return { ...base, state: "RELEASED_NO_CHARGE", date: iso(b.refundedAt ?? b.updatedAt) };
  }
}

export function buildShipperWallet(
  bookings: WalletBookingRecord[],
  counterparts: WalletCounterparts,
  /** R42 / D328 — le MÊME paramètre borne les deux onglets : c'est la même réponse. */
  periode: string | null = null
): ShipperWallet {
  const toutes = bookings
    .map((b) => toPaymentItem(b, counterparts))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const availablePeriods = periodesDisponibles(toutes);
  const items = bornerALaPeriode(toutes, periode);
  const held = items.filter((i) => i.state === "HELD");
  const released = items.filter((i) => i.state === "RELEASED");
  const partial = items.filter((i) => i.state === "PARTIALLY_REFUNDED");
  const refunded = items.filter((i) => i.state === "REFUNDED");
  return {
    heldCents: sum(held),
    spentCents: sum(released) + partial.reduce((acc, i) => acc + (i.keptCents ?? 0), 0),
    refundedCents: [...refunded, ...partial].reduce((acc, i) => acc + (i.refundAmountCents ?? 0), 0),
    currencyCode: bookings[0]?.pricing.currencyCode ?? "EUR",
    items,
    availablePeriods,
  };
}
