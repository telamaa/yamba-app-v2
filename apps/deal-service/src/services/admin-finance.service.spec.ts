/**
 * admin-finance.service.spec.ts — files, fiche argent, rapprochement, rejeu, renversements (C-PR5a, D58)
 * ======================================================================================================
 * prisma mocké, FakePaymentProvider réel (le rapprochement lit son état), exécuteur de versement mocké
 * (c'est lui qui est testé dans deal-settlement.service.spec — ici on vérifie qu'on passe PAR lui).
 */
/**
 * A226 — **LA DOUBLURE DÉCLARE TOUT CE QUE LES FICHES LUI POSENT.**
 *
 * Elle ne déclarait ni `booking.update` ni `outboxEvent` ; sept fiches les
 * posaient à l'exécution (`prismaMock.booking.update = jest.fn()`,
 * `prismaMock.outboxEvent = { … } as never`). Les assertions étaient donc
 * JUSTES — ce n'était pas un faux vert — mais **sept erreurs de typage
 * dormaient**, invisibles parce que `apps/deal-service/tsconfig.json` ne
 * référençait pas son programme de fiches.
 *
 * *Une doublure qu'on complète à l'exécution est une doublure dont le type
 * mentira au premier qui le lira.* Les deux clés sont déclarées ici, chacune
 * remise à zéro par les fiches qui s'en servent.
 */
const prismaMock = {
  booking: { findUnique: jest.fn(), findMany: jest.fn(), updateMany: jest.fn(), count: jest.fn(), update: jest.fn() },
  dispute: { findMany: jest.fn() },
  user: { findMany: jest.fn() },
  carrierPage: { findMany: jest.fn() },
  adminAction: { findMany: jest.fn(), create: jest.fn() },
  outboxEvent: { create: jest.fn() },
  $transaction: jest.fn(),
};
jest.mock("@packages/libs/prisma", () => ({ __esModule: true, default: prismaMock }));
const recordAdminAction = jest.fn();
// A168 — la lecture coalescée : sans coalesceur (ici), elle écrit toujours, comme recordAdminAction.
jest.mock("@packages/admin-audit", () => ({ recordAdminAction: (...a: unknown[]) => recordAdminAction(...a), recordAdminRead: (db: unknown, _c: unknown, input: unknown) => recordAdminAction(db, input) }));

import { ForbiddenError, ValidationError } from "@packages/error-handler";
import { FakePaymentProvider } from "@packages/payments";
import { makeAdminFinanceService } from "./admin-finance.service";

const NOW = new Date("2026-09-04T10:00:00.000Z");
const ID = "64b0000000000000000000b1";
const SHIPPER_ID = "64b0000000000000000000e1";
const CARRIER_ID = "64b0000000000000000000c1";
const ADMIN = { id: "64b0000000000000000000ad", ip: null, userAgent: null };

function record(o: Record<string, unknown> = {}) {
  return {
    id: ID, tripId: "64b0000000000000000000a1", shipperId: SHIPPER_ID, carrierId: CARRIER_ID, status: "COMPLETED", isDeleted: false,
    expiresAt: NOW, acceptedAt: NOW, pickedUpAt: NOW, paymentIntentId: "pi_1", paymentProvider: "FAKE", chargeId: "ch_1",
    trip: { originCity: "Paris", destinationCity: "Brazzaville", departureAt: NOW, originCountryCode: "FR", destinationCountryCode: "CG", originTimezone: "Europe/Paris", destinationTimezone: "Africa/Brazzaville", transportMode: "PLANE" },
    pricing: { pricingModel: "PER_KG", weightKg: 2, transportCents: 2000, commissionCents: 957, premiumCents: 0, totalShipperCents: 2957, currencyCode: "EUR" },
    parcel: { category: "BOOKS" }, pickup: null, trackingEvents: [], deliveryCodeHash: null, deliveryAttempts: 0, deliveryLockedUntil: null, codeRegenerations: 0,
    requestedAt: NOW, capturedAt: NOW, completedAt: NOW, completedBy: "SYSTEM", payoutStatus: "FAILED", payoutAmountCents: 2000, payoutAttempts: 3,
    payoutFailureReason: "PROVIDER_ERROR:balance insufficient", payoutLastAttemptAt: NOW, payoutNextRetryAt: NOW, updatedAt: NOW,
    ...o,
  };
}

const settlement = { executePayout: jest.fn() } as never;
/** Un Redis en mémoire pour le verrou de décision (SET NX PX + compare-and-delete). */
function memoireVerrous() {
  const valeurs = new Map<string, string>();
  return {
    async set(key: string, value: string) { if (valeurs.has(key)) return null; valeurs.set(key, value); return "OK"; },
    async eval(_s: string, _n: number, key: string, token: string) { if (valeurs.get(key) !== token) return 0; valeurs.delete(key); return 1; },
  };
}
const makeService = (provider = new FakePaymentProvider(), locks: ReturnType<typeof memoireVerrous> | null = memoireVerrous()) => makeAdminFinanceService(provider, settlement, () => NOW, locks ?? undefined);

beforeEach(() => {
  jest.clearAllMocks();
  prismaMock.user.findMany.mockResolvedValue([{ id: SHIPPER_ID, firstName: "Aminata", lastName: "Diallo" }, { id: CARRIER_ID, firstName: "Thomas", lastName: "Nkounkou" }]);
  prismaMock.carrierPage.findMany.mockResolvedValue([{ userId: CARRIER_ID, stripeAccountId: "acct_1ABCDEFGHIJKLMNO", stripePayoutsEnabled: true }]);
  prismaMock.adminAction.findMany.mockResolvedValue([]);
  prismaMock.dispute.findMany.mockResolvedValue([]);
  prismaMock.booking.count.mockResolvedValue(0);
  prismaMock.$transaction.mockImplementation(async (fn: (tx: typeof prismaMock) => Promise<void>) => fn(prismaMock));
});

describe("listQueue (2A)", () => {
  it("FAILED : versements en échec, nature et message brut pour l'admin, compte Stripe prêt ou non", async () => {
    prismaMock.booking.findMany.mockResolvedValue([record()]);
    const q = await makeService().listQueue("FAILED");
    expect(prismaMock.booking.findMany.mock.calls[0][0].where).toEqual({ isDeleted: false, status: { in: ["COMPLETED", "CANCELLED"] }, payoutStatus: "FAILED" });
    expect(q.items[0]).toMatchObject({ kind: "FAILED", amountCents: 2000, payoutFailureKind: "PROVIDER_ERROR", payoutFailureDetail: "balance insufficient", carrier: { firstName: "Thomas", stripeReady: true } });
  });
  it("REVERSED : seulement les renversements non clos (absent OU null) ; HELD : retenues à arbitrer, montant = retenue", async () => {
    prismaMock.booking.findMany.mockResolvedValue([]);
    await makeService().listQueue("REVERSED");
    expect(prismaMock.booking.findMany.mock.calls[0][0].where).toEqual({ isDeleted: false, payoutStatus: "REVERSED", OR: [{ payoutReversalResolution: { isSet: false } }, { payoutReversalResolution: null }] });
    prismaMock.booking.findMany.mockResolvedValue([record({ status: "CANCELLED", payoutStatus: null, retentionCents: 1478, retentionDisposition: "HELD_FOR_MEDIATION" })]);
    const q = await makeService().listQueue("HELD");
    expect(q.items[0]).toMatchObject({ kind: "HELD", amountCents: 1478, carrier: { stripeReady: null } });
  });
  it("recette § 5.11 — sert le compte de CHAQUE file avec les filtres partagés (ceux des tuiles) et dit quand la liste est tronquée", async () => {
    const { financeQueueWhere } = await import("@packages/api-contracts");
    prismaMock.booking.findMany.mockResolvedValue([record()]);
    const sizes: Record<string, number> = { FAILED: 250, REVERSED: 1, HELD: 0, PROPOSED_REFUNDS: 3 };
    prismaMock.booking.count.mockImplementation(async (args: { where: Record<string, unknown> }) => {
      const kind = (["FAILED", "REVERSED", "HELD", "PROPOSED_REFUNDS"] as const).find((k) => JSON.stringify(financeQueueWhere(k)) === JSON.stringify(args.where));
      return kind ? sizes[kind] : -1;
    });
    const q = await makeService().listQueue("FAILED");
    expect(q.counts).toEqual({ FAILED: 250, REVERSED: 1, HELD: 0, PROPOSED_REFUNDS: 3 });
    expect(q.truncated).toBe(true);
    expect(prismaMock.booking.findMany.mock.calls[0][0]).toMatchObject({ where: financeQueueWhere("FAILED"), take: 200 });
    sizes.FAILED = 1;
    expect((await makeService().listQueue("FAILED")).truncated).toBe(false);
  });
});

describe("getMoneyFile (4A)", () => {
  it("sert la fiche, masque le compte Stripe, calcule allowedActions et journalise DEAL_MONEY_VIEWED", async () => {
    prismaMock.booking.findUnique.mockResolvedValue(record());
    const f = await makeService().getMoneyFile(ADMIN, ID);
    expect(f.carrier.stripeAccountIdMasked).toBe("acct_…LMNO");
    expect(f.payout).toMatchObject({ status: "FAILED", failureKind: "PROVIDER_ERROR", attempts: 3 });
    expect(f.allowedActions).toEqual({ retryPayout: true, resolveReversal: false, reconcile: true, proposeRefund: true, applyRefund: true });
    expect(f.timeline.map((e) => e.kind)).toEqual(["AUTHORIZED", "CAPTURED", "COMPLETED", "PAYOUT_FAILED"]);
    expect(recordAdminAction).toHaveBeenCalledWith(prismaMock, expect.objectContaining({ action: "DEAL_MONEY_VIEWED", targetType: "BOOKING", targetId: ID }));
  });
  it("une partie au deal ne voit aucun geste ; un renversement ouvert propose sa clôture", async () => {
    prismaMock.booking.findUnique.mockResolvedValue(record({ payoutStatus: "REVERSED", payoutFailureReason: "PROVIDER_REVERSED" }));
    const f = await makeService().getMoneyFile({ ...ADMIN, id: CARRIER_ID }, ID);
    expect(f.allowedActions).toEqual({ retryPayout: false, resolveReversal: false, reconcile: true, proposeRefund: false, applyRefund: false });
    const g = await makeService().getMoneyFile(ADMIN, ID);
    expect(g.allowedActions.resolveReversal).toBe(true);
  });
});

describe("reconcileDeal (A112) — lecture seule", () => {
  it("un remboursement parti chez le fournisseur mais absent de la base est signalé ; journal DEAL_RECONCILED avec les codes", async () => {
    const provider = new FakePaymentProvider();
    const a = await provider.authorize({ amountCents: 2957, currencyCode: "EUR", description: "t", metadata: {} });
    await provider.capture(a.intentId);
    await provider.refund(a.intentId, 1479);
    prismaMock.booking.findUnique.mockResolvedValue(record({ paymentIntentId: a.intentId, payoutStatus: null, payoutAmountCents: null, refundAmountCents: null }));
    const r = await makeService(provider).reconcileDeal(ADMIN, ID);
    expect(r.divergences.map((d) => d.code)).toEqual(["REFUND_NOT_RECORDED"]);
    expect(r.live?.amountReceivedCents).toBe(2957);
    expect(prismaMock.booking.updateMany).not.toHaveBeenCalled();
    expect(recordAdminAction).toHaveBeenCalledWith(prismaMock, expect.objectContaining({ action: "DEAL_RECONCILED", after: { provider: "FAKE", divergences: ["REFUND_NOT_RECORDED"] } }));
  });
  it("intent inconnu du fournisseur → divergence INTENT_NOT_FOUND, pas d'erreur", async () => {
    prismaMock.booking.findUnique.mockResolvedValue(record({ paymentIntentId: "pi_nope" }));
    const r = await makeService().reconcileDeal(ADMIN, ID);
    expect(r.live).toBeNull();
    expect(r.divergences[0].code).toBe("INTENT_NOT_FOUND");
    expect(r.divergences[0].message).toBe("The payment provider does not know this payment intent.");
  });
  it("ANO-ADM-32 : une PANNE du fournisseur n'est pas « paiement introuvable » → 503 PROVIDER_UNAVAILABLE, tentative journalisée, base intacte", async () => {
    const provider = new FakePaymentProvider();
    jest.spyOn(provider, "inspect").mockRejectedValue(Object.assign(new Error("connect ECONNRESET"), { type: "StripeConnectionError" }));
    prismaMock.booking.findUnique.mockResolvedValue(record({ paymentIntentId: "pi_live" }));
    recordAdminAction.mockClear();
    await expect(makeService(provider).reconcileDeal(ADMIN, ID)).rejects.toMatchObject({ statusCode: 503, details: { code: "PROVIDER_UNAVAILABLE" } });
    expect(recordAdminAction).toHaveBeenCalledWith(prismaMock, expect.objectContaining({ action: "DEAL_RECONCILED", after: { provider: "FAKE", divergences: [], providerError: "PROVIDER_UNAVAILABLE" } }));
    expect(prismaMock.booking.updateMany).not.toHaveBeenCalled();
  });
});

describe("retryPayout (3A-a) — par l'exécuteur unique", () => {
  it("passe par settlement.executePayout et journalise PAYOUT_RETRIED avec l'issue", async () => {
    prismaMock.booking.findUnique.mockResolvedValue(record());
    (settlement as { executePayout: jest.Mock }).executePayout.mockResolvedValue({ payoutStatus: "SENT", transferId: "tr_9", reason: null });
    const r = await makeService().retryPayout(ADMIN, ID);
    expect(r).toEqual({ payoutStatus: "SENT", reason: null, transferId: "tr_9" });
    expect((settlement as { executePayout: jest.Mock }).executePayout).toHaveBeenCalledWith(expect.objectContaining({ id: ID }), NOW);
    expect(recordAdminAction).toHaveBeenCalledWith(prismaMock, expect.objectContaining({ action: "PAYOUT_RETRIED", after: { outcome: "SENT", reason: null, transferId: "tr_9" } }));
  });
  it("partie au deal → 403 ; rien à rejouer (SENT) → 400", async () => {
    prismaMock.booking.findUnique.mockResolvedValue(record());
    await expect(makeService().retryPayout({ ...ADMIN, id: SHIPPER_ID }, ID)).rejects.toBeInstanceOf(ForbiddenError);
    prismaMock.booking.findUnique.mockResolvedValue(record({ payoutStatus: "SENT" }));
    await expect(makeService().retryPayout(ADMIN, ID)).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("resolveReversal (3A-b)", () => {
  it("RESENT : PENDING + nouvelle clé d'idempotence + clôture dans une transaction avec le journal, puis l'exécuteur", async () => {
    prismaMock.booking.findUnique.mockResolvedValue(record({ payoutStatus: "REVERSED", transferId: "tr_reversed_1" }));
    prismaMock.booking.updateMany.mockResolvedValue({ count: 1 });
    (settlement as { executePayout: jest.Mock }).executePayout.mockResolvedValue({ payoutStatus: "SENT", transferId: "tr_10", reason: null });
    const r = await makeService().resolveReversal(ADMIN, ID, { outcome: "RESENT", reason: "Le Voyageur a corrigé son RIB, on renvoie." });
    expect(r).toEqual({ outcome: "RESENT", payoutStatus: "SENT", reason: null });
    const u = prismaMock.booking.updateMany.mock.calls[0][0];
    expect(u.where).toEqual({ id: ID, payoutStatus: "REVERSED", OR: [{ payoutReversalResolution: { isSet: false } }, { payoutReversalResolution: null }] });
    expect(u.data).toMatchObject({ payoutStatus: "PENDING", payoutIdempotencyKey: `payout:${ID}:resend:${NOW.getTime()}`, payoutReversalResolution: "RESENT", payoutReversalResolvedByAdminId: ADMIN.id });
    // Recette § 5.14 — l'identifiant du transfert renversé survit dans le journal (la base le remplace par le nouveau)
    expect(recordAdminAction).toHaveBeenCalledWith(prismaMock, expect.objectContaining({ action: "PAYOUT_REVERSAL_RESOLVED", after: expect.objectContaining({ outcome: "RESENT", previousTransferId: "tr_reversed_1" }) }));
    expect((settlement as { executePayout: jest.Mock }).executePayout).toHaveBeenCalledTimes(1);
  });
  it("WRITTEN_OFF : clôture seule, rien n'est renvoyé ; déjà clos → 400", async () => {
    prismaMock.booking.findUnique.mockResolvedValue(record({ payoutStatus: "REVERSED" }));
    prismaMock.booking.updateMany.mockResolvedValue({ count: 1 });
    const r = await makeService().resolveReversal(ADMIN, ID, { outcome: "WRITTEN_OFF", reason: "Compte fermé, Voyageur injoignable depuis 60 jours." });
    expect(r).toEqual({ outcome: "WRITTEN_OFF", payoutStatus: "REVERSED", reason: null });
    expect(prismaMock.booking.updateMany.mock.calls[0][0].data).not.toHaveProperty("payoutStatus");
    expect((settlement as { executePayout: jest.Mock }).executePayout).not.toHaveBeenCalled();
    prismaMock.booking.updateMany.mockResolvedValue({ count: 0 });
    await expect(makeService().resolveReversal(ADMIN, ID, { outcome: "WRITTEN_OFF", reason: "Compte fermé, Voyageur injoignable depuis 60 jours." })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("C-PR5b — rapport, export journalisé, remboursement manuel", () => {
  it("getReport : deux lectures (faits datés depuis le début de période, passifs du jour), agrégats purs", async () => {
    prismaMock.booking.findMany.mockResolvedValueOnce([record({ capturedAt: new Date("2026-08-20T10:00:00Z"), completedAt: new Date("2026-09-02T10:00:00Z"), payoutStatus: "SENT", payoutSentAt: new Date("2026-09-02T10:01:00Z") })]);
    prismaMock.booking.findMany.mockResolvedValueOnce([record({ payoutStatus: "FAILED" })]);
    const r = await makeService().getReport(3);
    expect(r.from).toBe("2026-07-01T00:00:00.000Z");
    expect(r.to).toBe("2026-10-01T00:00:00.000Z");
    expect(r.months.map((m) => m.month)).toEqual(["2026-09", "2026-08"]);
    expect(r.months[0]).toMatchObject({ revenueCents: 957, paidOutCents: 2000 });
    expect(r.snapshot).toEqual([{ currencyCode: "EUR", pendingPayoutCents: 2000, frozenPayoutCents: 0, reversedOpenCents: 0, heldRetentionCents: 0, proposedRefundCents: 0 }]);
    expect(prismaMock.booking.findMany.mock.calls[0][0].where.OR[0]).toEqual({ capturedAt: { gte: new Date("2026-07-01T00:00:00.000Z") } });
    expect(r.claims).toEqual([]);
  });
  it("C-PR6d (D74) : getReport ramène la sinistralité — litiges TRANCHÉS seulement, devise reprise du deal", async () => {
    prismaMock.booking.findMany.mockResolvedValueOnce([]);
    prismaMock.booking.findMany.mockResolvedValueOnce([]);
    prismaMock.dispute.findMany.mockResolvedValueOnce([
      { bookingId: ID, category: "DAMAGED", resolvedAt: new Date("2026-09-10T10:00:00Z"), resolutionOutcome: "PARTIAL_REFUND", resolutionRefundCents: 1200 },
      { bookingId: ID, category: "DAMAGED", resolvedAt: new Date("2026-09-12T10:00:00Z"), resolutionOutcome: "REJECTED", resolutionRefundCents: null },
      // Deal disparu : sans devise, la ligne est ignorée plutôt qu'inventée.
      { bookingId: "64b0000000000000000000ff", category: "OTHER", resolvedAt: new Date("2026-09-13T10:00:00Z"), resolutionOutcome: "FULL_REFUND", resolutionRefundCents: 2957 },
    ]);
    prismaMock.booking.findMany.mockResolvedValueOnce([{ id: ID, pricing: { currencyCode: "EUR" } }]);
    const r = await makeService().getReport(3);
    expect(prismaMock.dispute.findMany.mock.calls[0][0].where).toEqual({ status: "RESOLVED", resolvedAt: { gte: new Date("2026-07-01T00:00:00.000Z") } });
    expect(r.claims).toEqual([{ month: "2026-09", category: "DAMAGED", currencyCode: "EUR", resolved: 2, upheld: 1, rejected: 1, refundedCents: 1200 }]);
  });
  it("exportCsv : période bornée, lignes filtrées par fait d'argent, journal FINANCE_EXPORTED avec le nombre de lignes", async () => {
    prismaMock.booking.findMany.mockResolvedValue([
      record({ capturedAt: new Date("2026-08-20T10:00:00Z"), completedAt: new Date("2026-09-02T10:00:00Z") }),
      record({ id: "64b0000000000000000000b2", capturedAt: new Date("2026-05-01T10:00:00Z"), completedAt: new Date("2026-05-05T10:00:00Z") }),
    ]);
    const out = await makeService().exportCsv(ADMIN, new Date("2026-09-01T00:00:00Z"), new Date("2026-10-01T00:00:00Z"));
    expect(out.rows).toBe(1);
    expect(out.filename).toBe("yamba-finances-2026-09-01-2026-09-30.csv"); // § 5.16 — le dernier jour INCLUS
    expect(out.csv.split("\r\n")[1]).toContain(`${ID},COMPLETED,Paris,Brazzaville`);
    expect(recordAdminAction).toHaveBeenCalledWith(prismaMock, expect.objectContaining({ action: "FINANCE_EXPORTED", after: expect.objectContaining({ rows: 1 }) }));
    await expect(makeService().exportCsv(ADMIN, new Date("2025-01-01T00:00:00Z"), new Date("2026-09-01T00:00:00Z"))).rejects.toBeInstanceOf(ValidationError);
    await expect(makeService().exportCsv(ADMIN, new Date("2026-09-01T00:00:00Z"), new Date("2026-09-01T00:00:00Z"))).rejects.toBeInstanceOf(ValidationError);
  });
  const REASON = "Geste commercial : colis livré avec 3 jours de retard, plainte fondée de l'Expéditeur.";
  it("proposeManualRefund : borné au restant remboursable, partie → 403, écrit la proposition + journal dans une transaction", async () => {
    prismaMock.booking.findUnique.mockResolvedValue(record({ payoutStatus: "SENT", refundAmountCents: 1000 }));
    prismaMock.booking.update = jest.fn().mockResolvedValue({});
    await expect(makeService().proposeManualRefund(ADMIN, ID, { amountCents: 2000, reason: REASON })).rejects.toThrow(/At most 1957/);
    await expect(makeService().proposeManualRefund({ ...ADMIN, id: SHIPPER_ID }, ID, { amountCents: 500, reason: REASON })).rejects.toBeInstanceOf(ForbiddenError);
    const r = await makeService().proposeManualRefund(ADMIN, ID, { amountCents: 500, reason: REASON });
    expect(r.proposedAt).toBe(NOW.toISOString());
    expect(prismaMock.booking.update.mock.calls[0][0].data).toMatchObject({ manualRefundProposedCents: 500, manualRefundProposedByAdminId: ADMIN.id });
    expect(recordAdminAction).toHaveBeenCalledWith(prismaMock, expect.objectContaining({ action: "REFUND_MANUAL_PROPOSED", after: { amountCents: 500, reason: REASON } }));
  });
  it("applyManualRefund : l'argent d'abord (D39), puis cumul + refundId + outbox refund_issued (ADMIN) + journal dans la transaction ; verrou sur le cumul", async () => {
    const provider = new FakePaymentProvider();
    const a = await provider.authorize({ amountCents: 2957, currencyCode: "EUR", description: "t", metadata: {} });
    await provider.capture(a.intentId);
    prismaMock.booking.findUnique.mockResolvedValue(record({ paymentIntentId: a.intentId, payoutStatus: "SENT", refundAmountCents: null, expiresAt: NOW, parcel: { category: "BOOKS", categoryFamily: null } }));
    prismaMock.booking.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.outboxEvent.create = jest.fn().mockResolvedValue({});
    const r = await makeService(provider).applyManualRefund(ADMIN, ID, { amountCents: 500, reason: REASON });
    expect(r).toMatchObject({ bookingId: ID, refundedCents: 500, totalRefundedCents: 500, currencyCode: "EUR" });
    expect(r.refundId).toMatch(/^re_fake_/);
    const u = prismaMock.booking.updateMany.mock.calls[0][0];
    expect(u.where).toEqual({ id: ID, status: "COMPLETED", OR: [{ refundAmountCents: null }, { refundAmountCents: { isSet: false } }] });
    expect(u.data).toMatchObject({ refundAmountCents: 500, manualRefundCents: 500, manualRefundByAdminId: ADMIN.id, manualRefundProposedCents: null });
    const ev = prismaMock.outboxEvent.create.mock.calls[0][0].data;
    expect(ev.eventType).toBe("booking.refund_issued");
    const stored = typeof ev.payload === "string" ? JSON.parse(ev.payload) : ev.payload;
    expect(stored.payload).toMatchObject({ actor: "ADMIN", amountCents: 500, refundedAt: NOW.toISOString() });
    expect(recordAdminAction).toHaveBeenCalledWith(prismaMock, expect.objectContaining({ action: "REFUND_MANUAL_APPLIED", after: expect.objectContaining({ totalRefundedCents: 500 }) }));
    expect((await provider.inspect({ intentId: a.intentId })).refunds).toHaveLength(1);
  });
  it("A166 : le geste manuel s'AJOUTE à la liste existante (le remboursement d'annulation garde sa date et son identifiant)", async () => {
    const provider = new FakePaymentProvider();
    const a = await provider.authorize({ amountCents: 2957, currencyCode: "EUR", description: "t", metadata: {} });
    await provider.capture(a.intentId);
    const first = { refundId: "re_1", amountCents: 1000, refundedAt: new Date("2026-03-10T00:00:00Z"), kind: "CANCELLATION" };
    prismaMock.booking.findUnique.mockResolvedValue(record({ status: "CANCELLED", paymentIntentId: a.intentId, payoutStatus: "SENT", refundAmountCents: 1000, refunds: [first], parcel: { category: "BOOKS", categoryFamily: null } }));
    prismaMock.booking.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.outboxEvent.create = jest.fn().mockResolvedValue({});
    const r = await makeService(provider).applyManualRefund(ADMIN, ID, { amountCents: 500, reason: REASON });
    expect(prismaMock.booking.updateMany.mock.calls[0][0].data.refunds).toEqual([first, { refundId: r.refundId, amountCents: 500, refundedAt: NOW, kind: "MANUAL" }]);
  });
  it("ANO-ADM-34 : deux « Rembourser maintenant » simultanés → UN remboursement chez le fournisseur, l'autre 409 DECISION_IN_PROGRESS sans rien émettre", async () => {
    const provider = new FakePaymentProvider();
    const a = await provider.authorize({ amountCents: 2957, currencyCode: "EUR", description: "t", metadata: {} });
    await provider.capture(a.intentId);
    prismaMock.booking.findUnique.mockResolvedValue(record({ paymentIntentId: a.intentId, payoutStatus: "SENT", refundAmountCents: null, parcel: { category: "BOOKS", categoryFamily: null } }));
    let liberer!: () => void;
    const lent = new Promise<void>((r) => (liberer = r));
    prismaMock.booking.updateMany.mockImplementation(async () => { await lent; return { count: 1 }; });
    prismaMock.outboxEvent.create = jest.fn().mockResolvedValue({});
    const svc = makeService(provider);
    const premier = svc.applyManualRefund(ADMIN, ID, { amountCents: 500, reason: REASON });
    const second = svc.applyManualRefund(ADMIN, ID, { amountCents: 500, reason: REASON });
    await expect(second).rejects.toMatchObject({ statusCode: 409, details: { code: "DECISION_IN_PROGRESS" } });
    liberer();
    await expect(premier).resolves.toMatchObject({ refundedCents: 500 });
    expect((await provider.inspect({ intentId: a.intentId })).refunds).toHaveLength(1);
  });
  it("ANO-ADM-34 : sans verrou câblé, l'application échoue FERMÉ (aucun appel fournisseur)", async () => {
    const provider = new FakePaymentProvider();
    const spy = jest.spyOn(provider, "refund");
    await expect(makeService(provider, null).applyManualRefund(ADMIN, ID, { amountCents: 500, reason: REASON })).rejects.toThrow(/no decision lock store wired/);
    expect(spy).not.toHaveBeenCalled();
  });
  it("A165 : la clé d'idempotence décrit le geste sur l'état lu — une reprise après une base non écrite rend le MÊME remboursement", async () => {
    const provider = new FakePaymentProvider();
    const a = await provider.authorize({ amountCents: 2957, currencyCode: "EUR", description: "t", metadata: {} });
    await provider.capture(a.intentId);
    const spy = jest.spyOn(provider, "refund");
    prismaMock.booking.findUnique.mockResolvedValue(record({ paymentIntentId: a.intentId, payoutStatus: "SENT", refundAmountCents: 1000, parcel: { category: "BOOKS", categoryFamily: null } }));
    prismaMock.outboxEvent.create = jest.fn().mockResolvedValue({});
    prismaMock.booking.updateMany.mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 1 });
    const svc = makeService(provider);
    await expect(svc.applyManualRefund(ADMIN, ID, { amountCents: 500, reason: REASON })).rejects.toMatchObject({ statusCode: 409 });
    const r = await svc.applyManualRefund(ADMIN, ID, { amountCents: 500, reason: REASON });
    expect(spy.mock.calls.map((c) => c[2])).toEqual([{ idempotencyKey: `yamba:refund:manual:${ID}:after-1000:500` }, { idempotencyKey: `yamba:refund:manual:${ID}:after-1000:500` }]);
    const refunds = (await provider.inspect({ intentId: a.intentId })).refunds;
    expect(refunds).toHaveLength(1);
    expect(r.refundId).toBe(refunds[0].id);
  });
  it("A165 : une proposition qui dépasse le reste remboursable se dit caduque (fiche argent et file)", async () => {
    const proposee = { manualRefundProposedCents: 3000, manualRefundProposedReason: REASON, manualRefundProposedByAdminId: ADMIN.id, manualRefundProposedAt: NOW };
    prismaMock.booking.findUnique.mockResolvedValue(record({ payoutStatus: "SENT", refundAmountCents: 2000, ...proposee }));
    const f = await makeService().getMoneyFile(ADMIN, ID);
    expect(f.manualRefund.maxRefundableCents).toBe(957);
    expect(f.manualRefund.proposal).toMatchObject({ amountCents: 3000, stale: true, staleReason: "ABOVE_REMAINING" });
    prismaMock.booking.findMany.mockResolvedValue([record({ payoutStatus: "SENT", refundAmountCents: 2000, ...proposee }), record({ id: "64b0000000000000000000b9", payoutStatus: "SENT", refundAmountCents: null, ...proposee, manualRefundProposedCents: 500 })]);
    const q = await makeService().listQueue("PROPOSED_REFUNDS");
    expect(q.items.map((i) => i.proposalStale)).toEqual([true, false]);
  });
  it("applyManualRefund : deal non fermé (DISPUTED) → 400 avant tout appel fournisseur", async () => {
    const provider = new FakePaymentProvider();
    const spy = jest.spyOn(provider, "refund");
    prismaMock.booking.findUnique.mockResolvedValue(record({ status: "DISPUTED", payoutStatus: "FROZEN" }));
    await expect(makeService(provider).applyManualRefund(ADMIN, ID, { amountCents: 100, reason: REASON })).rejects.toBeInstanceOf(ValidationError);
    expect(spy).not.toHaveBeenCalled();
  });
});
