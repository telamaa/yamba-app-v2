/**
 * @packages/payments — PaymentProvider abstrait (D11) + implémentations
 * ======================================================================
 * Emplacement : packages/libs/payments/src/index.ts
 *
 * POURQUOI une abstraction dès B2 (D11) : Stripe ne verse pas au Congo ;
 * le marché cible paie en Mobile Money (MTN MoMo / Airtel Money). Le
 * deal-service ne connaît que cette interface : ajouter un fournisseur =
 * une classe de plus, zéro changement dans la logique métier.
 *
 * Modèle d'argent (spec §3.2, D31) :
 *   1. `authorize`  — l'Expéditeur AUTORISE le montant total (empreinte,
 *                     pas de débit) au moment de la demande.
 *   2. `capture`    — débit réel à l'ACCEPTATION par le Voyageur (B2.2).
 *   3. `cancel`     — libération de l'autorisation (refus, expiration 24 h,
 *                     capacité épuisée après autorisation).
 *   4. `refund`     — remboursement après capture (ANN-01…04).
 *   5. `transfer`   — versement du net au compte Connect du Voyageur à
 *                     COMPLETED (B4, D49 : COMPLETED d'abord, transfert
 *                     ensuite, idempotent par clé = id du booking).
 *
 * Deux implémentations :
 *   - StripePaymentProvider : PaymentIntent `capture_method: "manual"`.
 *   - FakePaymentProvider   : mémoire, auto-autorisé — dev sans clés + tests
 *                             (D30 : « Stripe remplacé par un fake »).
 *                             INTERDIT en production (le factory refuse).
 */

import Stripe from "stripe";

export type PaymentProviderName = "STRIPE" | "FAKE";

/** États normalisés (sous-ensemble utile, indépendant du fournisseur). */
export type PaymentAuthorizationStatus =
  | "REQUIRES_PAYMENT_METHOD" // créé, pas encore confirmé par le client
  | "PROCESSING"
  | "AUTHORIZED" // empreinte posée, capturable (Stripe: requires_capture)
  | "CAPTURED" // débité (Stripe: succeeded)
  | "CANCELED"
  | "UNKNOWN";

export type AuthorizeInput = {
  amountCents: number;
  currencyCode: string; // "EUR"
  /** libellé court sur le relevé / dashboard fournisseur */
  description: string;
  /** clés de rapprochement (tripId, shipperId, quoteHash…) — jamais de PII */
  metadata: Record<string, string>;
  /** idempotence côté fournisseur (même clé ⇒ même intent) */
  idempotencyKey?: string;
};

export type PaymentAuthorization = {
  provider: PaymentProviderName;
  intentId: string;
  /** secret client pour confirmer côté front (null pour FAKE) */
  clientSecret: string | null;
  status: PaymentAuthorizationStatus;
  amountCents: number;
  currencyCode: string;
  metadata: Record<string, string>;
  /** charge créée par la capture (Stripe `latest_charge`) — null tant que rien n'est débité (A69) */
  chargeId: string | null;
  /**
   * D83 — les moyens de paiement que CETTE empreinte accepte, tels que le
   * fournisseur les a résolus. Ils viennent de la configuration du compte
   * (`automatic_payment_methods`) ET du filtrage que le fournisseur applique
   * lui-même : une empreinte à capture MANUELLE (D31) écarte les moyens qui
   * ne savent pas autoriser puis débiter, et il n'y a aucun moyen de le
   * deviner côté client.
   *
   * L'écran de paiement du mobile n'affiche que l'INTERSECTION de cette liste
   * et de ce qu'il sait conduire (D83 4A) : afficher un moyen absent d'ici,
   * c'est fabriquer un refus. Vide chez le Fake — il n'y a aucune feuille à
   * ouvrir, et l'écran a sa propre branche pour le dire.
   */
  paymentMethodTypes: string[];
};

/** Versement sortant (B4) — charges et transferts SÉPARÉS (Stripe Connect). */
export type TransferInput = {
  amountCents: number;
  currencyCode: string; // "EUR"
  /** compte Connect du Voyageur (acct_…) — `CarrierPage.stripeAccountId` */
  destinationAccountId: string;
  description: string;
  /** clés de rapprochement (bookingId, tripId, carrierId) — jamais de PII */
  metadata: Record<string, string>;
  /** regroupe charge et transfert dans le dashboard fournisseur (= bookingId) */
  transferGroup?: string;
  /** charge d'origine (A69) : Stripe attend que SES fonds soient disponibles au lieu d'échouer sur le solde plateforme */
  sourceTransactionId?: string;
  /** idempotence côté fournisseur : un rejeu ne verse jamais deux fois */
  idempotencyKey?: string;
};

export type TransferResult = {
  provider: PaymentProviderName;
  transferId: string;
  amountCents: number;
  currencyCode: string;
};

/** Rapprochement (C-PR5, D58 4A) — l'état RÉEL chez le fournisseur, lecture seule. */
export type PaymentInspection = {
  provider: PaymentProviderName;
  intentId: string;
  status: PaymentAuthorizationStatus;
  amountCents: number;
  /** Montant effectivement encaissé (Stripe `amount_received`) — 0 tant que rien n'est capturé */
  amountReceivedCents: number;
  chargeId: string | null;
  refunds: Array<{ id: string; amountCents: number; status: string; createdAt: string | null }>;
  /** Transfert connu par son id (Booking.transferId) ; null si aucun id ou introuvable */
  transfer: { id: string; amountCents: number; reversedCents: number; createdAt: string | null } | null;
};

/**
 * Recette 02-ADMIN § 5.13 (ANO-ADM-32) — « le fournisseur ne connaît pas ce paiement » est une RÉPONSE, pas une panne.
 * `inspect` jette cette erreur-là seulement dans ce cas ; toute autre erreur (réseau, clé, limite de débit) remonte
 * telle quelle, et le rapprochement la dit « fournisseur indisponible » au lieu de « paiement introuvable ».
 */
export class PaymentIntentNotFoundError extends Error {
  readonly code = "INTENT_NOT_FOUND" as const;
  constructor(readonly intentId: string) {
    super(`The payment provider does not know this payment intent: ${intentId}`);
    this.name = "PaymentIntentNotFoundError";
  }
}

/** Vrai si l'erreur Stripe dit « cette ressource n'existe pas » (et rien d'autre). */
export function isStripeResourceMissing(err: unknown): boolean {
  const e = err as { code?: unknown; statusCode?: unknown; type?: unknown } | null;
  return !!e && (e.code === "resource_missing" || (e.statusCode === 404 && e.type === "StripeInvalidRequestError"));
}

/**
 * Recette 02-ADMIN § 5.14 (A164) — un transfert déjà émis pour un deal, lu par son `transfer_group` (= bookingId).
 * Sert à ne jamais verser deux fois quand la clé d'idempotence ne protège plus (Stripe l'oublie au bout de 24 h).
 */
export type ExistingTransfer = { id: string; amountCents: number; reversedCents: number; metadata: Record<string, string>; createdAt: string | null };

/**
 * Empreinte POSÉE et encore capturable, telle que le fournisseur la voit (D82 9A).
 *
 * Yamba n'écrit RIEN en base à la création de l'intention (D37) : une empreinte posée
 * dont le membre n'a jamais créé la réservation — il est parti sur Klarna et n'est pas
 * revenu — n'existe donc nulle part chez nous. Le fournisseur est le seul à la connaître,
 * et c'est pour cela que la chasse aux orphelines se fait en LECTURE chez lui.
 */
export type AuthorizedHold = {
  intentId: string;
  amountCents: number;
  currencyCode: string;
  createdAt: Date;
  /** clés de rapprochement posées à l'autorisation (tripId, shipperId…) — jamais de PII */
  metadata: Record<string, string>;
};

export interface PaymentProvider {
  readonly name: PaymentProviderName;
  authorize(input: AuthorizeInput): Promise<PaymentAuthorization>;
  retrieve(intentId: string): Promise<PaymentAuthorization>;
  /**
   * **R41.13 ⑤ — `idempotencyKey` : une clé STABLE par empreinte.**
   *
   * Sans clé, Stripe refuse une seconde capture et le refus remonte en
   * `PAYMENT_STATE_CONFLICT` : l'effet est borné, mais **un REJEU se lit comme
   * une erreur métier**. Avec une clé, le rejeu rend la MÊME capture, et
   * l'appelant poursuit normalement — *un rejeu doit ressembler à un succès,
   * pas à un conflit.*
   *
   * La clé est stable à vie (`capture:<intentId>`) : on ne capture qu'une fois
   * par empreinte, pour toujours. Stripe l'honore 24 h ; le Fake toujours.
   */
  capture(intentId: string, options?: { idempotencyKey?: string }): Promise<PaymentAuthorization>;
  /**
   * **R41.13 ⑤ — `idempotencyKey`, même raison que `capture`.** Annuler une
   * empreinte déjà annulée est une erreur chez Stripe ; avec une clé, le rejeu
   * rend l'annulation d'origine. Le cas se produit vraiment : le cron
   * d'orphelines (D82) et l'abandon du tunnel peuvent viser la MÊME empreinte.
   */
  cancel(intentId: string, reason?: string, options?: { idempotencyKey?: string }): Promise<PaymentAuthorization>;
  /**
   * Recette 02-ADMIN § 5.15 (A165) — `idempotencyKey` : une clé STABLE par geste (deal + nature + état lu), pour que le
   * même geste rejoué (double clic, reprise après une panne entre l'argent et la base) rende le MÊME remboursement au lieu
   * d'en émettre un second. Stripe l'honore 24 h ; le Fake l'honore toujours.
   */
  refund(intentId: string, amountCents?: number, options?: { idempotencyKey?: string }): Promise<{ refundId: string; amountCents: number }>;
  transfer(input: TransferInput): Promise<TransferResult>;
  /** Lecture seule : intent + remboursements + transfert (C-PR5). Jette si l'intent est inconnu. */
  inspect(input: { intentId: string; transferId?: string | null }): Promise<PaymentInspection>;
  /** Lecture seule (A164) : les transferts d'un groupe. Optionnel : un fournisseur qui ne l'offre pas n'est pas consulté. */
  findTransfers?(transferGroup: string): Promise<ExistingTransfer[]>;
  /**
   * Lecture seule (D82 9A) : les empreintes posées AVANT `createdBefore` et encore
   * capturables. Optionnel, comme `findTransfers` : un fournisseur qui ne l'offre pas
   * n'est pas consulté — la chasse aux orphelines se tait au lieu de jeter.
   */
  listAuthorizedHolds?(input: { createdBefore: Date; limit?: number }): Promise<AuthorizedHold[]>;
}

/* ══ Stripe ═══════════════════════════════════════════════════ */

function mapStripeStatus(status: Stripe.PaymentIntent.Status): PaymentAuthorizationStatus {
  switch (status) {
    case "requires_payment_method":
    case "requires_confirmation":
    case "requires_action":
      return "REQUIRES_PAYMENT_METHOD";
    case "processing":
      return "PROCESSING";
    case "requires_capture":
      return "AUTHORIZED";
    case "succeeded":
      return "CAPTURED";
    case "canceled":
      return "CANCELED";
    default:
      return "UNKNOWN";
  }
}

function fromStripe(pi: Stripe.PaymentIntent): PaymentAuthorization {
  return {
    provider: "STRIPE",
    intentId: pi.id,
    clientSecret: pi.client_secret ?? null,
    status: mapStripeStatus(pi.status),
    amountCents: pi.amount,
    currencyCode: pi.currency.toUpperCase(),
    metadata: (pi.metadata ?? {}) as Record<string, string>,
    chargeId: typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge?.id ?? null,
    // D83 — Stripe RÉSOUT la liste à la création : avec `automatic_payment_methods`,
    // elle reflète le Dashboard, moins ce que la capture manuelle interdit.
    paymentMethodTypes: [...(pi.payment_method_types ?? [])],
  };
}

export class StripePaymentProvider implements PaymentProvider {
  readonly name = "STRIPE" as const;
  private readonly stripe: Stripe;

  constructor(secretKey: string) {
    this.stripe = new Stripe(secretKey, { apiVersion: "2026-03-25.dahlia" });
  }

  async authorize(input: AuthorizeInput): Promise<PaymentAuthorization> {
    const pi = await this.stripe.paymentIntents.create(
      {
        amount: input.amountCents,
        currency: input.currencyCode.toLowerCase(),
        capture_method: "manual", // autorisation maintenant, capture à l'acceptation (D31)
        automatic_payment_methods: { enabled: true }, // carte + wallets (Apple/Google Pay) dans UN Payment Element
        /**
         * **R41.16 ③ — L'AUTHENTIFICATION FORTE EST DÉCIDÉE, PLUS SUBIE.**
         *
         * Mesuré le 13/12/2026 : **aucune configuration 3-D Secure n'existait
         * dans le dépôt** — le réglage par défaut de Stripe s'appliquait. *C'était
         * un défaut par défaut, pas une décision*, et c'est le remède le moins
         * cher au seul risque Expéditeur irréversible.
         *
         * ── POURQUOI ÇA COMPTE, ET CE QUE ÇA NE FAIT PAS ───────────────────
         * Le rejet de débit est le seul risque irréversible : capture à
         * l'acceptation, versement à J+4, contestation possible ~120 jours —
         * Yamba paie le Voyageur et peut être débitée des mois plus tard.
         * **L'authentification forte TRANSFÈRE la responsabilité de l'usage
         * frauduleux à la banque émettrice** dans l'EEE. C'est la réponse juste
         * à ce risque — *un contrôle d'identité n'y répond pas* (D322).
         *
         * ── POURQUOI `automatic` ET NON `any` ──────────────────────────────
         * `any` **forcerait** l'authentification sur CHAQUE paiement, y compris
         * là où la réglementation l'exempte : de la friction ajoutée sans
         * responsabilité transférée en plus. `automatic` laisse Stripe
         * l'appliquer quand l'émetteur ou la réglementation l'imposent — ce qui,
         * dans l'EEE, couvre l'essentiel du commerce par carte.
         *
         * **Cette ligne ne CHANGE donc rien au comportement : elle le rend
         * EXPLICITE.** C'est tout son objet. *Un comportement qui dépend d'un
         * défaut non écrit se perd au premier changement d'API* — et personne ne
         * saurait dire s'il a été choisi.
         */
        payment_method_options: { card: { request_three_d_secure: "automatic" } },
        description: input.description,
        metadata: input.metadata,
      },
      input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined
    );
    return fromStripe(pi);
  }

  async retrieve(intentId: string): Promise<PaymentAuthorization> {
    return fromStripe(await this.stripe.paymentIntents.retrieve(intentId));
  }

  /**
   * D82 9A — `paymentIntents.list` ne sait pas filtrer par statut : le tri se fait ici,
   * sur `requires_capture` (l'argent est réellement bloqué). `created.lte` borne la
   * fenêtre, et le plafond de 100 est celui de l'API.
   */
  async listAuthorizedHolds(input: { createdBefore: Date; limit?: number }): Promise<AuthorizedHold[]> {
    const res = await this.stripe.paymentIntents.list({
      created: { lte: Math.floor(input.createdBefore.getTime() / 1000) },
      limit: Math.min(Math.max(input.limit ?? 100, 1), 100),
    });
    return res.data
      .filter((pi) => pi.status === "requires_capture")
      .map((pi) => ({
        intentId: pi.id,
        amountCents: pi.amount,
        currencyCode: pi.currency.toUpperCase(),
        createdAt: new Date(pi.created * 1000),
        metadata: (pi.metadata ?? {}) as Record<string, string>,
      }));
  }

  async capture(intentId: string, options?: { idempotencyKey?: string }): Promise<PaymentAuthorization> {
    return fromStripe(
      await this.stripe.paymentIntents.capture(
        intentId,
        undefined,
        options?.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : undefined
      )
    );
  }

  async cancel(intentId: string, reason?: string, options?: { idempotencyKey?: string }): Promise<PaymentAuthorization> {
    return fromStripe(
      await this.stripe.paymentIntents.cancel(
        intentId,
        { cancellation_reason: reason === "abandoned" ? "abandoned" : "requested_by_customer" },
        options?.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : undefined
      )
    );
  }

  async refund(intentId: string, amountCents?: number, options?: { idempotencyKey?: string }) {
    const r = await this.stripe.refunds.create(
      {
        payment_intent: intentId,
        ...(amountCents !== undefined ? { amount: amountCents } : {}),
      },
      options?.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : undefined
    );
    return { refundId: r.id, amountCents: r.amount };
  }

  async transfer(input: TransferInput): Promise<TransferResult> {
    // v1 (D49) : sans `source_transaction` — le solde plateforme couvre le
    // versement (vrai en test ; à surveiller en production).
    const t = await this.stripe.transfers.create(
      {
        amount: input.amountCents,
        currency: input.currencyCode.toLowerCase(),
        destination: input.destinationAccountId,
        description: input.description,
        metadata: input.metadata,
        ...(input.transferGroup ? { transfer_group: input.transferGroup } : {}),
        ...(input.sourceTransactionId ? { source_transaction: input.sourceTransactionId } : {}),
      },
      input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined
    );
    return { provider: "STRIPE", transferId: t.id, amountCents: t.amount, currencyCode: t.currency.toUpperCase() };
  }

  async findTransfers(transferGroup: string): Promise<ExistingTransfer[]> {
    // Une panne REMONTE : l'appelant ne doit pas conclure « aucun transfert » d'un fournisseur injoignable (ANO-ADM-32).
    const list = await this.stripe.transfers.list({ transfer_group: transferGroup, limit: 100 });
    return list.data.map((t) => ({ id: t.id, amountCents: t.amount, reversedCents: t.amount_reversed, metadata: (t.metadata ?? {}) as Record<string, string>, createdAt: new Date(t.created * 1000).toISOString() }));
  }

  async inspect(input: { intentId: string; transferId?: string | null }): Promise<PaymentInspection> {
    let pi: Stripe.PaymentIntent;
    try {
      pi = await this.stripe.paymentIntents.retrieve(input.intentId);
    } catch (err) {
      if (isStripeResourceMissing(err)) throw new PaymentIntentNotFoundError(input.intentId);
      throw err; // panne, clé, limite : pas « introuvable » (ANO-ADM-32)
    }
    const refunds = await this.stripe.refunds.list({ payment_intent: input.intentId, limit: 100 });
    let transfer: PaymentInspection["transfer"] = null;
    if (input.transferId) {
      try {
        const t = await this.stripe.transfers.retrieve(input.transferId);
        transfer = { id: t.id, amountCents: t.amount, reversedCents: t.amount_reversed, createdAt: new Date(t.created * 1000).toISOString() };
      } catch (err) {
        // Introuvable = divergence TRANSFER_MISSING signalée par le rapprochement. Une PANNE n'est pas une absence :
        // l'avaler ferait accuser un transfert parfaitement réel (ANO-ADM-32).
        if (!isStripeResourceMissing(err)) throw err;
        transfer = null;
      }
    }
    return {
      provider: "STRIPE",
      intentId: pi.id,
      status: mapStripeStatus(pi.status),
      amountCents: pi.amount,
      amountReceivedCents: pi.amount_received,
      chargeId: typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge?.id ?? null,
      refunds: refunds.data.map((r) => ({ id: r.id, amountCents: r.amount, status: r.status ?? "unknown", createdAt: new Date(r.created * 1000).toISOString() })),
      transfer,
    };
  }
}

/* ══ Fake (dev sans clés + tests) ═════════════════════════════ */

export class FakePaymentProvider implements PaymentProvider {
  readonly name = "FAKE" as const;
  private readonly intents = new Map<string, PaymentAuthorization>();
  /** D82 9A — le Fake doit savoir QUAND une empreinte a été posée, sinon il ne peut pas mentir sur l'âge. */
  private readonly createdAt = new Map<string, Date>();
  private seq = 0;

  async authorize(input: AuthorizeInput): Promise<PaymentAuthorization> {
    const intentId = `pi_fake_${Date.now().toString(36)}_${++this.seq}`;
    const auth: PaymentAuthorization = {
      provider: "FAKE",
      intentId,
      clientSecret: null,
      status: "AUTHORIZED", // auto-confirmé : pas de saisie de carte en dev
      amountCents: input.amountCents,
      currencyCode: input.currencyCode,
      metadata: { ...input.metadata },
      chargeId: null,
      // Aucune feuille à ouvrir : le Fake auto-confirme. Une liste vide dit la
      // vérité — l'écran ne propose alors aucun moyen, il annonce le mode test.
      paymentMethodTypes: [],
    };
    this.intents.set(intentId, auth);
    this.createdAt.set(intentId, new Date());
    return auth;
  }

  /**
   * Adoption des intents SEEDÉS : le Fake est en mémoire, un id écrit en
   * base par packages/libs/prisma/scripts/seed-deals.ts n'existe pas dans
   * cette instance. Tout id `pi_fake_seed_…` inconnu est matérialisé
   * AUTHORIZED à la première lecture (dev : accept/decline/cancel jouables
   * sur les deals seedés). Les autres ids inconnus jettent toujours —
   * les tests de PAYMENT_STATE_CONFLICT restent valides.
   */
  private adoptSeeded(intentId: string): PaymentAuthorization | undefined {
    if (!intentId.startsWith("pi_fake_seed_")) return undefined;
    const auth: PaymentAuthorization = {
      provider: "FAKE",
      intentId,
      clientSecret: null,
      status: "AUTHORIZED",
      amountCents: 0, // montant inconnu ici — les événements lisent le snapshot
      currencyCode: "EUR",
      metadata: { seeded: "true" },
      chargeId: null,
      paymentMethodTypes: [],
    };
    this.intents.set(intentId, auth);
    return auth;
  }

  async retrieve(intentId: string): Promise<PaymentAuthorization> {
    const a = this.intents.get(intentId) ?? this.adoptSeeded(intentId);
    if (!a) throw new Error(`Unknown fake payment intent: ${intentId}`);
    return { ...a };
  }

  private setStatus(intentId: string, status: PaymentAuthorizationStatus) {
    const a = this.intents.get(intentId) ?? this.adoptSeeded(intentId);
    if (!a) throw new Error(`Unknown fake payment intent: ${intentId}`);
    const next: PaymentAuthorization = {
      ...a,
      status,
      // La capture crée la charge (A69) — jamais avant.
      chargeId: status === "CAPTURED" ? (a.chargeId ?? `ch_fake_${intentId}`) : a.chargeId,
    };
    this.intents.set(intentId, next);
    return next;
  }

  /** Le Fake est idempotent par nature : capturer une empreinte déjà capturée
   *  rend le même état. La clé est acceptée pour que les appelants l'écrivent
   *  partout de la même façon. */
  async capture(intentId: string, _options?: { idempotencyKey?: string }) {
    return this.setStatus(intentId, "CAPTURED");
  }

  async cancel(intentId: string, _reason?: string, _options?: { idempotencyKey?: string }) {
    return this.setStatus(intentId, "CANCELED");
  }

  /** Remboursements émis (observables par les tests et par `inspect`). */
  private readonly refundsByIntent = new Map<string, Array<{ id: string; amountCents: number; status: string; createdAt: string | null }>>();

  /** A165 — même clé ⇒ même remboursement, comme Stripe (qui l'oublie au bout de 24 h ; voir `_forgetIdempotencyKeysForTest`). */
  private readonly refundsByKey = new Map<string, { refundId: string; amountCents: number }>();

  async refund(intentId: string, amountCents?: number, options?: { idempotencyKey?: string }) {
    if (options?.idempotencyKey) {
      const known = this.refundsByKey.get(options.idempotencyKey);
      if (known) return known;
    }
    const a = await this.retrieve(intentId);
    const amount = amountCents ?? a.amountCents;
    const list = this.refundsByIntent.get(intentId) ?? [];
    const refundId = `re_fake_${intentId}_${list.length + 1}`;
    list.push({ id: refundId, amountCents: amount, status: "succeeded", createdAt: new Date().toISOString() });
    this.refundsByIntent.set(intentId, list);
    if (options?.idempotencyKey) this.refundsByKey.set(options.idempotencyKey, { refundId, amountCents: amount });
    return { refundId, amountCents: amount };
  }

  /** Transferts effectués (observables par les tests) — la clé
   *  d'idempotence est honorée : même clé ⇒ même transfert, pas de doublon. */
  readonly transfers: TransferResult[] = [];
  private readonly transfersByKey = new Map<string, TransferResult>();

  async transfer(input: TransferInput): Promise<TransferResult> {
    if (input.idempotencyKey) {
      const known = this.transfersByKey.get(input.idempotencyKey);
      if (known) return known;
    }
    const result: TransferResult = {
      provider: "FAKE",
      transferId: `tr_fake_${Date.now().toString(36)}_${++this.seq}`,
      amountCents: input.amountCents,
      currencyCode: input.currencyCode,
    };
    this.transfers.push(result);
    if (input.idempotencyKey) this.transfersByKey.set(input.idempotencyKey, result);
    if (input.transferGroup) this.groupByTransfer.set(result.transferId, { group: input.transferGroup, metadata: { ...input.metadata } });
    return result;
  }

  private readonly groupByTransfer = new Map<string, { group: string; metadata: Record<string, string> }>();

  async findTransfers(transferGroup: string): Promise<ExistingTransfer[]> {
    return this.transfers
      .filter((t) => this.groupByTransfer.get(t.transferId)?.group === transferGroup)
      .map((t) => ({ id: t.transferId, amountCents: t.amountCents, reversedCents: this.reversedByTransfer.get(t.transferId) ?? 0, metadata: { ...(this.groupByTransfer.get(t.transferId)?.metadata ?? {}) }, createdAt: null }));
  }

  /** aide aux tests (A164) : simuler une clé d'idempotence OUBLIÉE par le fournisseur (Stripe : 24 h). */
  _forgetIdempotencyKeysForTest() {
    this.transfersByKey.clear();
    this.refundsByKey.clear();
  }

  private readonly reversedByTransfer = new Map<string, number>();

  async inspect(input: { intentId: string; transferId?: string | null }): Promise<PaymentInspection> {
    // ANO-ADM-31 — lecture SEULE : pas d'`adoptSeeded` ici. `retrieve` matérialise un intent seedé inconnu (utile aux
    // gestes du dev) ; le rapprochement, lui, créait ainsi l'état qu'il prétendait lire (AUTHORIZED, 0 €) et accusait la
    // base de divergences inventées. Un intent que ce processus n'a jamais vu est « introuvable », comme chez Stripe.
    const known = this.intents.get(input.intentId);
    if (!known) throw new PaymentIntentNotFoundError(input.intentId);
    const a = { ...known };
    const t = input.transferId ? this.transfers.find((x) => x.transferId === input.transferId) ?? null : null;
    return {
      provider: "FAKE",
      intentId: a.intentId,
      status: a.status,
      amountCents: a.amountCents,
      amountReceivedCents: a.status === "CAPTURED" ? a.amountCents : 0,
      chargeId: a.chargeId,
      refunds: [...(this.refundsByIntent.get(input.intentId) ?? [])],
      transfer: t ? { id: t.transferId, amountCents: t.amountCents, reversedCents: this.reversedByTransfer.get(t.transferId) ?? 0, createdAt: null } : null,
    };
  }

  /** D82 9A — même lecture que Stripe : les empreintes POSÉES et plus vieilles que la borne. */
  async listAuthorizedHolds(input: { createdBefore: Date; limit?: number }): Promise<AuthorizedHold[]> {
    const out: AuthorizedHold[] = [];
    for (const [intentId, a] of this.intents) {
      if (a.status !== "AUTHORIZED") continue;
      const created = this.createdAt.get(intentId);
      if (!created || created.getTime() > input.createdBefore.getTime()) continue;
      out.push({ intentId, amountCents: a.amountCents, currencyCode: a.currencyCode, createdAt: created, metadata: { ...a.metadata } });
    }
    return out.slice(0, Math.max(input.limit ?? out.length, 0));
  }

  /** aide aux tests : vieillir une empreinte (la chasse aux orphelines a besoin d'un passé) */
  _setCreatedAtForTest(intentId: string, createdAt: Date) {
    this.createdAt.set(intentId, createdAt);
  }

  /** aide aux tests : forcer un état (ex. simuler une autorisation non confirmée) */
  _setStatusForTest(intentId: string, status: PaymentAuthorizationStatus) {
    this.setStatus(intentId, status);
  }
  /** aide aux tests : simuler un `transfer.reversed` (C-PR5) */
  _reverseTransferForTest(transferId: string, amountCents?: number) {
    const t = this.transfers.find((x) => x.transferId === transferId);
    this.reversedByTransfer.set(transferId, amountCents ?? t?.amountCents ?? 0);
  }
}

/* ══ Webhook Stripe (D40) ═════════════════════════════════════ */

/** Événement webhook normalisé — seul sous-ensemble utile au deal-service. */
export type PaymentWebhookEvent = {
  id: string;
  type: string;
  /** id du PaymentIntent concerné (null pour les événements non-PI) */
  paymentIntentId: string | null;
  /** Événement d'un compte CONNECTÉ (Connect) : `acct_…`, sinon null (A87) */
  account: string | null;
  /** Objet porté par l'événement : type et id (transfer, payout, account…) */
  objectType: string | null;
  objectId: string | null;
  /** `account.updated` : les drapeaux qui pilotent les versements */
  accountFlags: { chargesEnabled: boolean; payoutsEnabled: boolean; detailsSubmitted: boolean } | null;
  /** `payout.failed` : message de la banque (jamais servi au front tel quel) */
  failureMessage: string | null;
  /**
   * **R41.13 ③ — `payout.paid` / `payout.failed` : ce que la BANQUE a fait.**
   *
   * Jusqu'ici seul `payout.failed` était écouté : Yamba apprenait qu'un virement
   * avait échoué, **jamais qu'il avait réussi**. `arrivalAt` vient de
   * `arrival_date` (secondes Unix) — *la date que la banque annonce, pas celle
   * où nous l'apprenons.*
   */
  payout: { arrivalAt: Date | null; last4: string | null } | null;
  /**
   * **R62 lot 4 — `account.external_account.created/updated/deleted` : le RIB du Voyageur.**
   *
   * Depuis R62 lot 2, le Voyageur change son compte bancaire **dans le composant intégré**,
   * c'est-à-dire **chez Stripe** : aucune route de Yamba n'est traversée. Sans cet événement,
   * `bankAccountLast4` n'est rafraîchi qu'**en passant**, quand quelqu'un appelle
   * `accounts.retrieve` — *une donnée rafraîchie en passant est une donnée qui a l'âge de la
   * dernière visite.*
   *
   * `espece` porte `object` tel quel (`bank_account`, `card`, ou autre un jour) : *une CARTE n'est
   * pas un RIB* (R58.1 ①), et c'est la règle qui tranche, pas cette projection.
   */
  externalAccount: { espece: string | null; last4: string | null; defaut: boolean | null } | null;
};

// La vérification de signature n'appelle JAMAIS l'API : la clé de cette
// instance est un leurre — seul le secret webhook (whsec_…) compte.
let webhookVerifier: Stripe | null = null;

/**
 * Vérifie la signature (STRIPE_WEBHOOK_SECRET) et parse le corps BRUT.
 * Jette si la signature est invalide — l'appelant répond 400.
 */
export function constructStripeWebhookEvent(
  rawBody: Buffer | string,
  signature: string,
  webhookSecret: string
): PaymentWebhookEvent {
  webhookVerifier ??= new Stripe("sk_webhook_signature_verification_only", {
    apiVersion: "2026-03-25.dahlia",
  });
  const event = webhookVerifier.webhooks.constructEvent(rawBody, signature, webhookSecret);
  const object = event.data.object as {
    object?: string;
    id?: string;
    charges_enabled?: boolean;
    payouts_enabled?: boolean;
    details_submitted?: boolean;
    failure_message?: string | null;
    last_payment_error?: { message?: string | null } | null;
    arrival_date?: number | null;
    destination?: unknown;
    last4?: string | null;
    default_for_currency?: boolean | null;
  };
  return {
    id: event.id,
    type: event.type,
    paymentIntentId: object?.object === "payment_intent" && object.id ? object.id : null,
    account: (event as { account?: string }).account ?? null,
    objectType: object?.object ?? null,
    objectId: object?.id ?? null,
    // R41.13 ③ — l'objet `payout` porte la date d'arrivée annoncée par la banque.
    payout:
      object?.object === "payout"
        ? {
            arrivalAt:
              typeof object.arrival_date === "number" && Number.isFinite(object.arrival_date)
                ? new Date(object.arrival_date * 1000)
                : null,
            last4: null,
          }
        : null,
    // R62 lot 4 — le compte externe, projeté SANS être interprété : `bank_account` ou `card`, la
    // règle `effetSurLeRib` décide. *Une projection qui trie à la place de la règle cache la règle.*
    externalAccount:
      object?.object === "bank_account" || object?.object === "card"
        ? {
            espece: object.object ?? null,
            last4: typeof object.last4 === "string" ? object.last4 : null,
            defaut: typeof object.default_for_currency === "boolean" ? object.default_for_currency : null,
          }
        : null,
    accountFlags:
      object?.object === "account"
        ? {
            chargesEnabled: object.charges_enabled ?? false,
            payoutsEnabled: object.payouts_enabled ?? false,
            detailsSubmitted: object.details_submitted ?? false,
          }
        : null,
    // D82 8A — `payment_intent.payment_failed` porte son motif dans `last_payment_error` :
    // utile aux journaux et à l'exploitation, JAMAIS servi au client tel quel (il peut nommer
    // la banque, le moyen, l'adresse).
    failureMessage:
      object?.object === "payout"
        ? (object.failure_message ?? null)
        : object?.object === "payment_intent"
          ? (object.last_payment_error?.message ?? null)
          : null,
  };
}

/* ══ Factory (env) ════════════════════════════════════════════ */

/**
 * Quel fournisseur, et pourquoi — même forme que `resolveEmailProviderName`
 * (D35/D44), pour que les deux chemins sensibles de la plateforme se pilotent
 * de la même façon.
 *
 * `PAYMENT_PROVIDER` (stripe | fake) tranche EXPLICITEMENT ; sans lui, la
 * présence de `STRIPE_SECRET_KEY` décide, comme avant. Le besoin est né du
 * poste de développement : la clé secrète vit dans le `.env` RACINE, et
 * `nx serve` l'impose à tout le monde — forcer le fournisseur Fake demandait
 * jusqu'ici de lancer le bundle construit à la main. Un parcours de paiement
 * qu'on ne peut essayer qu'en contournant l'outillage finit par n'être essayé
 * par personne.
 *
 * Les deux garde-fous de D11/D30 ne bougent pas : le Fake est REFUSÉ en
 * production, quelle que soit la façon dont il est demandé, et Stripe sans
 * clé est une erreur de démarrage, pas un repli silencieux.
 */
export function resolvePaymentProviderName(env: NodeJS.ProcessEnv = process.env): PaymentProviderName {
  const explicit = (env.PAYMENT_PROVIDER ?? "").trim().toUpperCase();
  const key = env.STRIPE_SECRET_KEY?.trim();
  const name: PaymentProviderName =
    explicit === "STRIPE" || explicit === "FAKE" ? (explicit as PaymentProviderName) : key ? "STRIPE" : "FAKE";

  if (name === "FAKE" && env.NODE_ENV === "production") {
    throw new Error(
      explicit === "FAKE"
        ? "PAYMENT_PROVIDER=fake is refused in production (D11/D30)"
        : "STRIPE_SECRET_KEY is required in production (no fake payment provider)"
    );
  }
  if (name === "STRIPE" && !key) {
    throw new Error("PAYMENT_PROVIDER=stripe requires STRIPE_SECRET_KEY");
  }
  return name;
}

export function createPaymentProviderFromEnv(env: NodeJS.ProcessEnv = process.env): PaymentProvider {
  return resolvePaymentProviderName(env) === "STRIPE"
    ? new StripePaymentProvider(env.STRIPE_SECRET_KEY!.trim())
    : new FakePaymentProvider();
}
