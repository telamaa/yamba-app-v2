/**
 * booking-wallet.schema.ts — le portefeuille (Finances) des deux rôles (A83)
 * ==========================================================================
 * Emplacement : packages/libs/api-contracts/src/booking/booking-wallet.schema.ts
 *
 * `GET /me/wallet` : totaux calculés SERVEUR (décision utilisateur 2A) et
 * lignes par deal, pour le Voyageur (versements) et l'Expéditeur
 * (paiements). Chaque ligne porte UN montant en cents entiers + devise
 * (D18) et un état de vocabulaire produit — le front reflète, ne
 * recalcule rien.
 */

import { z } from "zod";
import { ObjectIdSchema } from "../common";
import { BookingStatusSchema } from "./booking.enums";
import { CLES_DE_LA_BANQUE } from "./etat-du-versement"; // R41.13 ③

const corridor = z.object({ originCity: z.string(), destinationCity: z.string() });

/* ══ Voyageur — versements ════════════════════════════════════ */

/* ══ D328 — LA PÉRIODE ════════════════════════════════════════ */

/**
 * **Un seul paramètre, deux granularités** : `2026-07` (un mois) ou `2026` (une
 * année). Deux paramètres `month` et `year` pourraient se contredire — *deux
 * paramètres qui peuvent se contredire finissent par le faire.*
 *
 * Le format est celui du PRÉFIXE d'une date ISO, et ce n'est pas un hasard :
 * `item.date` étant un instant UTC en ISO, « être dans la période » est un
 * `startsWith`. Zéro arithmétique de dates, donc zéro bug de fuseau.
 */
export const WALLET_PERIOD_PATTERN = /^\d{4}(-(0[1-9]|1[0-2]))?$/;
export const WalletPeriodSchema = z
  .string()
  .regex(WALLET_PERIOD_PATTERN)
  .meta({ id: "WalletPeriod", description: "YYYY or YYYY-MM (UTC) — the prefix of an ISO date" });

/**
 * **Une période illisible est un REFUS, pas un repli.** L'ignorer afficherait un
 * total pour une période que le membre n'a pas demandée, sur l'écran de
 * l'argent.
 */
export const WalletQuerySchema = z
  .object({ period: WalletPeriodSchema.optional() })
  .meta({ id: "WalletQuery", description: "GET /me/wallet — optional period filter (D328)" });
export type WalletQuery = z.infer<typeof WalletQuerySchema>;

/**
 * **Le sélecteur ne propose que des périodes qui contiennent quelque chose.**
 * Calculées sur la projection NON filtrée : une liste vide devient impossible,
 * et le piège « une liste vide se lit *tu n'as rien gagné* » disparaît. C'est
 * A205 appliqué à un filtre — *une porte qui ne mène nulle part n'est pas une
 * porte.*
 */
const periodeServie = {
  availablePeriods: z.array(WalletPeriodSchema).meta({
    description:
      "Months (YYYY-MM) that contain at least one row, newest first, computed on the UNFILTERED projection (D328)",
  }),
};

export const WALLET_PAYOUT_STATES = ["UPCOMING", "PENDING", "BLOCKED", "FROZEN", "SENT", "HELD", "REVERSED"] as const;
export const WalletPayoutStateSchema = z.enum(WALLET_PAYOUT_STATES).meta({
  id: "WalletPayoutState",
  description:
    "UPCOMING = delivered, shipper verification running (payoutDueAt) · PENDING = being sent / retried · " +
    "BLOCKED = carrier Stripe account not ready (CTA onboarding) · FROZEN = dispute open · SENT = transfer executed " +
    "(payoutSentAt) · HELD = late cancellation after departure, retention held for mediation (no amount) · " +
    "REVERSED = Stripe reversed the transfer, under review (A87)",
});

export const WalletPayoutItemSchema = z
  .object({
    bookingId: ObjectIdSchema,
    tripId: ObjectIdSchema,
    bookingStatus: BookingStatusSchema,
    corridor,
    counterpartFirstName: z.string().nullable().meta({ description: "Shipper first name (null if account deleted)" }),
    kind: z.enum(["DELIVERY", "LATE_CANCELLATION"]).meta({ description: "Net for a delivery, or ANN-01 compensation" }),
    state: WalletPayoutStateSchema,
    amountCents: z.number().int().nullable().meta({ description: "null for HELD (nothing decided yet)" }),
    currencyCode: z.string(),
    date: z.iso.datetime().nullable().meta({ description: "UPCOMING: payoutDueAt · SENT: payoutSentAt · else: last update" }),
  })
  .meta({ id: "WalletPayoutItem" });
export type WalletPayoutItem = z.infer<typeof WalletPayoutItemSchema>;

/**
 * **R41.13 ③ — L'ÉTAPE BANCAIRE, et pourquoi elle est au niveau du PORTEFEUILLE.**
 *
 * `WALLET_PAYOUT_STATES.SENT` veut dire « le transfert est exécuté » : il
 * s'arrête au **solde Stripe du Voyageur**, et l'étape suivante — le virement
 * vers sa banque — était **invisible**. Jusqu'à R41.13 ③, Yamba ne pouvait même
 * pas l'apprendre : elle écoutait `payout.failed` et **pas `payout.paid`**.
 *
 * Ce bloc est au niveau du portefeuille, **jamais par ligne** : *Stripe agrège*
 * les virements vers la banque (un seul couvre plusieurs transferts), et
 * l'écrire par réservation serait écrire **N fois le même fait**.
 *
 * > *Le transfert appartient à la réservation. Le virement bancaire appartient
 * > au Voyageur.*
 */
export const CarrierBankLegSchema = z
  .object({
    /** Clé de libellé, fermée — le front TRADUIT, il ne recompose pas. */
    state: z.enum(CLES_DE_LA_BANQUE).meta({ description: "Derived from the carrier's axis-B fields" }),
    /** Les quatre derniers chiffres, pour que le Voyageur reconnaisse SON compte — jamais l'IBAN. */
    last4: z.string().max(4).nullable(),
    /** Horodatage du dernier virement bancaire CONNU (arrival_date de Stripe). */
    lastPayoutAt: z.iso.datetime().nullable(),
    /** Un changement de RIB suspend les virements : la date explique l'attente. */
    accountChangedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: "CarrierBankLeg" });
export type CarrierBankLeg = z.infer<typeof CarrierBankLegSchema>;

export const CarrierWalletSchema = z
  .object({
    /**
     * `null` quand le Voyageur n'a pas de page de Voyageur : *une absence de
     * compte n'est pas un compte en panne.*
     */
    bank: CarrierBankLegSchema.nullable().meta({ description: "R41.13 ③ — the bank leg, per carrier" }),
    upcomingCents: z.number().int().meta({ description: "Σ UPCOMING" }),
    pendingCents: z.number().int().meta({ description: "Σ PENDING + BLOCKED + FROZEN" }),
    blockedCents: z.number().int().meta({ description: "Σ BLOCKED — drives the 'finish your Stripe account' banner" }),
    sentCents: z.number().int().meta({ description: "Σ SENT, all time" }),
    /**
     * **D328 — `null` dès qu'une période est choisie.** « Ce mois » à
     * l'intérieur de « juillet 2026 » est soit redondant soit contradictoire :
     * la carte disparaît plutôt que de dire deux choses. *Dire moins, jamais
     * faux.*
     */
    sentThisMonthCents: z.number().int().nullable().meta({
      description:
        "Σ SENT with payoutSentAt in the current calendar month (UTC) — null when a period filter is applied (D328)",
    }),
    currencyCode: z.string(),
    items: z.array(WalletPayoutItemSchema).meta({ description: "Most recent first" }),
    ...periodeServie,
  })
  .meta({ id: "CarrierWallet" });
export type CarrierWallet = z.infer<typeof CarrierWalletSchema>;

/* ══ Expéditeur — paiements ═══════════════════════════════════ */

export const WALLET_PAYMENT_STATES = ["AUTHORIZED", "HELD", "RELEASED", "RELEASED_NO_CHARGE", "REFUNDED", "PARTIALLY_REFUNDED"] as const;
export const WalletPaymentStateSchema = z.enum(WALLET_PAYMENT_STATES).meta({
  id: "WalletPaymentState",
  description:
    "AUTHORIZED = hold placed, nothing debited (PENDING request) · HELD = captured, kept by Yamba until completion " +
    "(ACCEPTED/PICKED_UP/DELIVERED/DISPUTED) · RELEASED = completed, carrier paid · RELEASED_NO_CHARGE = declined / expired / " +
    "cancelled before capture, the hold simply vanished · REFUNDED = captured then refunded in full · PARTIALLY_REFUNDED = " +
    "part of the payment returned: late cancellation (ANN-01 retention kept) or a refund after completion (mediation, commercial gesture) — see partialKind",
});

export const WalletPaymentItemSchema = z
  .object({
    bookingId: ObjectIdSchema,
    tripId: ObjectIdSchema,
    bookingStatus: BookingStatusSchema,
    corridor,
    counterpartFirstName: z.string().nullable().meta({ description: "Carrier first name (null if account deleted)" }),
    state: WalletPaymentStateSchema,
    amountCents: z.number().int().meta({ description: "Total charged (or authorized) to the shipper" }),
    refundAmountCents: z.number().int().nullable().meta({ description: "REFUNDED / PARTIALLY_REFUNDED: amount returned" }),
    retentionCents: z.number().int().nullable().meta({ description: "PARTIALLY_REFUNDED after a LATE_CANCELLATION only: the ANN-01 retention kept for the carrier" }),
    keptCents: z.number().int().nullable().meta({ description: "PARTIALLY_REFUNDED: what the shipper finally paid (total − refunded), whatever the reason (02-ADMIN § 5.15)" }),
    partialKind: z.enum(["LATE_CANCELLATION", "AFTER_COMPLETION"]).nullable().meta({ description: "PARTIALLY_REFUNDED: why only part was returned — a late cancellation retention, or a refund after the deal was completed (never a retention)" }),
    currencyCode: z.string(),
    date: z.iso.datetime().nullable().meta({ description: "HELD (delivered): payoutDueAt · RELEASED: completedAt · REFUNDED: refundedAt · else: requestedAt" }),
  })
  .meta({ id: "WalletPaymentItem" });
export type WalletPaymentItem = z.infer<typeof WalletPaymentItemSchema>;

export const ShipperWalletSchema = z
  .object({
    heldCents: z.number().int().meta({ description: "Σ HELD — captured, not yet settled" }),
    spentCents: z.number().int().meta({ description: "Σ RELEASED totals + kept parts of PARTIALLY_REFUNDED" }),
    refundedCents: z.number().int().meta({ description: "Σ refunds actually returned (REFUNDED + PARTIALLY_REFUNDED)" }),
    currencyCode: z.string(),
    items: z.array(WalletPaymentItemSchema).meta({ description: "Most recent first" }),
    ...periodeServie,
  })
  .meta({ id: "ShipperWallet" });
export type ShipperWallet = z.infer<typeof ShipperWalletSchema>;

export const WalletResponseSchema = z
  .object({
    success: z.literal(true),
    /**
     * D328 — la période RÉELLEMENT appliquée, renvoyée au client. Il n'a pas à
     * déduire de sa propre requête ce que le serveur a fait : *un front qui
     * suppose ce que le serveur a compris finit par afficher un total pour une
     * autre période que celle demandée.*
     */
    period: WalletPeriodSchema.nullable().meta({ description: "The period actually applied, echoed back — null = all time" }),
    carrier: CarrierWalletSchema,
    shipper: ShipperWalletSchema,
    generatedAt: z.iso.datetime(),
  })
  .meta({ id: "WalletResponse", description: "Finances page — both roles, totals computed server-side (A83)" });
export type WalletResponse = z.infer<typeof WalletResponseSchema>;
