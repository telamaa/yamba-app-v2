/**
 * wallet.controller.ts — GET /me/wallet (A83)
 * ===========================================
 * Charge les deals de l'utilisateur dans SES deux rôles, les prénoms des
 * contreparties (jointure explicite — Booking n'a pas de relation Prisma),
 * puis délègue le calcul à wallet.service (pur, testé).
 */

import type { NextFunction, Response } from "express";
import prisma from "@packages/libs/prisma";
import type { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";
import { WalletQuerySchema, type WalletResponse } from "@packages/api-contracts"; // R42 / D328
import { ValidationError } from "@packages/error-handler";
import { buildCarrierWallet, buildShipperWallet, type WalletBookingRecord, type WalletCounterparts } from "../services/wallet.service";

const WALLET_SELECT = {
  id: true,
  tripId: true,
  shipperId: true,
  carrierId: true,
  status: true,
  trip: true,
  pricing: true,
  requestedAt: true,
  updatedAt: true,
  capturedAt: true,
  payoutDueAt: true,
  completedAt: true,
  refundedAt: true,
  refundAmountCents: true,
  retentionCents: true,
  retentionDisposition: true,
  payoutStatus: true,
  payoutSentAt: true,
  payoutAmountCents: true,
  payoutFailureReason: true,
} as const;

export async function getMyWallet(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    /**
     * **R42 / D328 — une période illisible est un REFUS, pas un repli.**
     * L'ignorer afficherait un total pour une période que le membre n'a pas
     * demandée, sur l'écran de l'argent. Le contrat refuse, avec son code.
     */
    const query = WalletQuerySchema.safeParse({
      ...(typeof req.query.period === "string" ? { period: req.query.period } : {}),
    });
    if (!query.success) {
      return next(
        new ValidationError("Invalid period.", { code: "INVALID_WALLET_PERIOD" })
      );
    }
    const periode = query.data.period ?? null;
    const userId = req.user.id;
    const now = new Date();
    const [asCarrier, asShipper] = await Promise.all([
      prisma.booking.findMany({ where: { carrierId: userId, isDeleted: false }, select: WALLET_SELECT, orderBy: { requestedAt: "desc" } }),
      prisma.booking.findMany({ where: { shipperId: userId, isDeleted: false }, select: WALLET_SELECT, orderBy: { requestedAt: "desc" } }),
    ]);
    /**
     * R41.13 ③ — l'axe B vit sur `CarrierPage`, par Voyageur. UNE lecture, pas
     * une par ligne : *Stripe agrège les virements vers la banque.*
     */
    const page = await prisma.carrierPage.findUnique({
      where: { userId },
      select: {
        payoutsBlockedReason: true,
        bankAccountLast4: true,
        bankAccountChangedAt: true,
        lastBankPayoutAt: true,
        lastBankPayoutStatus: true,
      },
    });
    const ids = [...new Set([...asCarrier.map((b) => b.shipperId), ...asShipper.map((b) => b.carrierId)])];
    const users = ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true } }) : [];
    const counterparts: WalletCounterparts = new Map(users.map((u) => [u.id, { firstName: u.firstName ?? null }]));

    const body: WalletResponse = {
      success: true,
      // D328 — la période appliquée est RENVOYÉE : un front qui suppose ce que
      // le serveur a compris finit par afficher un total pour une autre période.
      period: periode,
      carrier: buildCarrierWallet(asCarrier as unknown as WalletBookingRecord[], counterparts, now, page, periode),
      shipper: buildShipperWallet(asShipper as unknown as WalletBookingRecord[], counterparts, periode),
      generatedAt: now.toISOString(),
    };
    return res.status(200).json(body);
  } catch (error) {
    return next(error);
  }
}
