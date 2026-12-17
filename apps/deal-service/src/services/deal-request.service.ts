/**
 * deal-request.service.ts — orchestration de la demande (B2, D37)
 * ===============================================================
 * Emplacement : apps/deal-service/src/services/deal-request.service.ts
 *
 * 1. createPaymentIntent : trajet → devis serveur (D34) → autorisation
 *    chez le PaymentProvider (D11). Rien n'est écrit en base : un intent
 *    abandonné expire chez le fournisseur (Stripe : 7 jours, jamais capturé).
 *
 * 2. createBooking : re-vérifie TOUT côté serveur (le front ne décide
 *    jamais) — trajet réservable, devis identique (D17), autorisation
 *    valide et cohérente (montant, trajet, expéditeur), intent jamais
 *    réutilisé — puis, dans UNE transaction Mongo :
 *      a. `trip.updateMany` CONDITIONNEL (reservedKg + kg ≤ capacityKg) :
 *         0 ligne = un concurrent a pris la place → CAPACITY_EXCEEDED,
 *         la transaction est annulée, l'autorisation libérée.
 *      b. `booking.create` (5 snapshots figés)
 *      c. 2 événements outbox (booking.requested, booking.payment_authorized)
 *         validés au contrat AVANT écriture — un payload invalide est un bug
 *         de writer (500), pas un message poison pour le relay.
 *
 * Lecture Prisma DIRECTE du Trip (A12, même base) ; l'écriture sur le
 * Trip se limite au compteur reservedKg (CAP-01, D19).
 */

import prisma from "@packages/libs/prisma";
import { NotFoundError, ValidationError } from "@packages/error-handler";
import type { PaymentProvider } from "@packages/payments";
import { QuoteError, type PricingParams, type ShipperQuote } from "@packages/pricing";
import { pricingParamsFromSettings } from "@packages/api-contracts";
import { platformSettings } from "@packages/libs/settings/default";
import { cancellationParamsFromSettings } from "./booking-lifecycle";
import type { SettingsReader } from "@packages/libs/settings";
import { withWriteConflictRetry } from "../lib/write-conflict-retry";
import { makeTrustService, type TrustService } from "./trust.service"; // D71
import { affaireBloquee, type BlocageDb } from "@packages/libs/blocage/load"; // D244
import {
  BookingDomainEventSchema,
  type CreateBookingRequest,
  type CreateBookingResponse,
  type CreatePaymentIntentRequest,
  type CreatePaymentIntentResponse,
} from "@packages/api-contracts";
import {
  BookingRequestError,
  checkProtectionOfferte, // R41.11 / D321
  fenceShipperAccount,
  assertQuoteMatches,
  buildBookingSnapshots,
  capacityReservationWhere,
  checkCapacity,
  checkTripBookable,
  assertAuthorizationUsable,
  kgToReserve,
  quoteForTrip,
  type TripForBooking,
} from "./booking-request";
import { documentsPerimes, lignesDeConsentement } from "./consentement-de-reservation"; // R41.6 ③ (D343)

/**
 * ⚠️ `ip`, `userAgent` et `locale` sont arrivés avec R41.6 ③ (D343) : une ligne
 * de consentement les porte, parce qu'une preuve sans contexte de dépôt vaut
 * moins qu'une preuve avec. Ils sont **facultatifs** — un appel de test n'a pas
 * de requête HTTP — et le contrôleur les passe depuis `req`, comme le fait déjà
 * `deal-mediation.controller.ts`.
 */
export type RequestingUser = {
  id: string;
  email?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  locale?: string | null;
};

const TRIP_SELECT = {
  id: true,
  userId: true,
  status: true,
  isDeleted: true,
  hiddenByAdminAt: true, // C-PR4 (D57) — lecture seule
  user: { select: { accountStatus: true, suspensionUntil: true } }, // ANO-ADM-08 — Voyageur suspendu = non réservable
  departureAt: true,
  originCity: true,
  originCountryCode: true,
  originTimezone: true,
  destinationCity: true,
  destinationCountryCode: true,
  destinationTimezone: true,
  transportMode: true,
  pricePerKgCents: true,
  checkedBag23PriceCents: true,
  cabinBag12PriceCents: true,
  capacityKg: true,
  reservedKg: true,
  familyConditions: true,
} as const;

async function loadTrip(tripId: string): Promise<TripForBooking> {
  const trip = await prisma.trip.findUnique({ where: { id: tripId }, select: TRIP_SELECT });
  if (!trip || trip.isDeleted) throw new NotFoundError("Trip not found", { code: "TRIP_NOT_FOUND" });
  return {
    ...trip,
    status: String(trip.status),
    transportMode: trip.transportMode ? String(trip.transportMode) : null,
    familyConditions: trip.familyConditions.map((c) => ({
      familyKey: String(c.familyKey),
      mode: String(c.mode),
      surchargePct: c.surchargePct ?? null,
    })),
  };
}

function quoteOr400(trip: TripForBooking, input: CreatePaymentIntentRequest | CreateBookingRequest, params: PricingParams): ShipperQuote {
  try {
    return quoteForTrip(trip, input, params);
  } catch (e) {
    if (e instanceof QuoteError) throw new ValidationError(e.message, { code: e.code, errors: { quote: e.code } });
    throw e;
  }
}

/** Le devis serveur sous la forme du contrat ShipperPricing (ce qui sera figé). */
function toShipperPricing(quote: ShipperQuote) {
  return {
    pricingModel: "PER_KG" as const,
    weightKg: quote.weightKg ?? quote.capacityKgConsumed,
    categoryPriceCents: null,
    pricePerKgCents: quote.pricePerKgCents,
    sizeClass: quote.sizeClass,
    transportCents: quote.transportCents,
    commissionPct: quote.commissionPct / 100,
    commissionCents: quote.commissionCents,
    protectionProvider: quote.protectionTier === "EXTENDED_500" ? "YAMBA_GUARANTEE" : null,
    protectionTier: quote.protectionTier,
    premiumCents: quote.premiumCents,
    totalShipperCents: quote.totalShipperCents,
    currencyCode: quote.currencyCode,
    product: quote.product,
    billableWeightKg: quote.billableWeightKg,
    familySurchargePct: quote.familySurchargePct,
    rawTransportCents: quote.rawTransportCents,
    serviceCents: quote.serviceCents,
    // D81 — ce qui a fixé le poids facturé, plutôt qu'un booléen qui ne le
    // disait pas. `sizeCoef` et `minimumApplied` ne sont plus écrits.
    billingFloorKg: quote.billingFloorKg,
    sizeMinKg: quote.sizeMinKg,
    billableReason: quote.billableReason,
  };
}

export function makeDealRequestService(provider: PaymentProvider, clock: () => Date = () => new Date(), settings: SettingsReader = platformSettings(), trust: TrustService = makeTrustService({ settings, clock })){
  /**
   * BLO-02 — une NOUVELLE affaire est refusée si l'un des deux membres a bloqué
   * l'autre, dans un sens ou dans l'autre, avec le même code neutre.
   *
   * Appelée aux DEUX points d'entrée, et d'abord à celui de l'ARGENT : refuser
   * seulement à la création du deal poserait l'empreinte bancaire avant de
   * refuser — c'est exactement le défaut ANO-API-12 corrigé dix lignes plus bas
   * sur les plafonds. *Un refus certain se prononce avant le paiement.*
   *
   * Et le blocage ne touche JAMAIS un deal vivant (BLO-01) : cette garde est au
   * point de CRÉATION, et nulle part dans le cycle de vie.
   */
  async function refuserSiBloques(shipperId: string, carrierId: string): Promise<void> {
    const bloque = await affaireBloquee(prisma as unknown as BlocageDb, shipperId, carrierId);
    if (bloque) throw new BookingRequestError("BLOCKED", "A new deal between these members is not possible.");
  }

  return {
    async createPaymentIntent(
      user: RequestingUser,
      input: CreatePaymentIntentRequest
    ): Promise<CreatePaymentIntentResponse> {
      const now = clock();
      const trip = await loadTrip(input.tripId);
      checkTripBookable(trip, user.id, now);
      await refuserSiBloques(user.id, trip.userId); // D244 / BLO-02 — avant l'empreinte
      // D71 — plafonds CNF-06 AVANT d'autoriser l'argent. ANO-API-12 : la valeur déclarée
      // était passée à 0 en dur, donc le plafond DECLARED_VALUE ne pouvait pas se déclencher
      // ici ; il ne tombait qu'à la création du deal, une fois la carte déjà pré-autorisée.
      // Elle est désormais prise en compte dès que le client l'envoie.
      await trust.assertWithinCaps(user.id, {
        declaredValueCents: input.declaredValueCents ?? 0,
        weightKg: input.product === "PARCEL" ? input.weightKg ?? null : null,
      });
      // R41.11 / D321 — AVANT le devis et AVANT l'empreinte : refuser après avoir
      // pré-autorisé une carte, c'est faire payer un refus.
      checkProtectionOfferte(input.protection);
      const quote = quoteOr400(trip, input, pricingParamsFromSettings(await settings.get())); // D62
      assertQuoteMatches(quote, input.expectedTotalCents);
      checkCapacity(trip, kgToReserve(quote)); // refus précoce, avant de poser une empreinte

      const auth = await provider.authorize({
        amountCents: quote.totalShipperCents,
        currencyCode: quote.currencyCode,
        description: `YAMBA*COLIS ${trip.originCity ?? ""} > ${trip.destinationCity ?? ""}`.trim(),
        metadata: {
          tripId: trip.id,
          shipperId: user.id,
          carrierId: trip.userId,
          product: quote.product,
          totalShipperCents: String(quote.totalShipperCents),
        },
      });

      return {
        provider: auth.provider,
        paymentIntentId: auth.intentId,
        clientSecret: auth.clientSecret,
        amountCents: auth.amountCents,
        currencyCode: auth.currencyCode,
        quote: toShipperPricing(quote),
        // D83 4A — l'écran de paiement n'invente aucun moyen : il affiche ce que
        // CETTE empreinte accepte, et rien d'autre. La liste est celle que le
        // fournisseur a résolue (configuration du compte moins ce que la capture
        // manuelle écarte) ; vide chez le Fake, qui n'ouvre aucune feuille.
        paymentMethodTypes: auth.paymentMethodTypes,
      };
    },

    async createBooking(user: RequestingUser, input: CreateBookingRequest): Promise<CreateBookingResponse> {
      const now = clock();
      const trip = await loadTrip(input.tripId);
      checkTripBookable(trip, user.id, now);
      await refuserSiBloques(user.id, trip.userId); // D244 / BLO-02
      await trust.assertWithinCaps(user.id, { declaredValueCents: input.declaredValueCents, weightKg: input.product === "PARCEL" ? input.weightKg ?? null : null }); // D71 — plafonds CNF-06 (valeur déclarée comprise)
      checkProtectionOfferte(input.protection); // R41.11 / D321 — la SECONDE porte
      // R41.6 ③ (D343) — AVANT l'argent : refuser une acceptation portant sur une
      // version périmée coûte un rafraîchissement ; l'accepter coûte une preuve
      // fausse. *On ne demande pas une empreinte bancaire pour un refus déjà acquis.*
      const perimes = documentsPerimes(input.acceptedLegalVersions);
      if (perimes.length > 0) {
        throw new BookingRequestError(
          "LEGAL_VERSION_OUTDATED",
          "One of the accepted legal documents has been updated — please read it again.",
          { documents: perimes }
        );
      }
      const settingsNow = await settings.get();
      const quote = quoteOr400(trip, input, pricingParamsFromSettings(settingsNow)); // D62
      // A172 — les conditions d'annulation lues au MÊME instant que le prix, figées avec lui dans la réservation.
      const cancellationTerms = cancellationParamsFromSettings(settingsNow);
      assertQuoteMatches(quote, input.expectedTotalCents);
      const kg = kgToReserve(quote);
      checkCapacity(trip, kg);

      // ── L'autorisation existe, est capturable et parle bien de CE devis ──
      let auth;
      try {
        auth = await provider.retrieve(input.paymentIntentId);
      } catch {
        throw new BookingRequestError("PAYMENT_NOT_AUTHORIZED", "Unknown payment authorization.");
      }
      // D82 7A — un « non » n'est plus un seul « non » : avec Klarna et PayPal, `PROCESSING`
      // veut dire « attends », pas « c'est raté ». La règle est pure et testée à part.
      assertAuthorizationUsable(auth.status);
      if (
        auth.amountCents !== quote.totalShipperCents ||
        auth.currencyCode !== quote.currencyCode ||
        auth.metadata.tripId !== trip.id ||
        auth.metadata.shipperId !== user.id
      ) {
        throw new BookingRequestError("PAYMENT_MISMATCH", "The payment authorization does not match this request.");
      }

      const snapshots = buildBookingSnapshots({ trip, input, quote, now });

      try {
        // ANO-API-19 — deux Expéditeurs sur les derniers kilos, c'est la vie normale d'une
        // place de marché : MongoDB rejette la transaction perdante (P2034) et l'erreur
        // remontait en 500. On rejoue, et le second essai rend une réponse métier — la place
        // existe encore, ou CAPACITY_EXCEEDED.
        const booking = await withWriteConflictRetry(() => prisma.$transaction(async (tx) => {
          const reused = await tx.booking.findFirst({
            where: { paymentIntentId: input.paymentIntentId },
            select: { id: true },
          });
          if (reused) throw new BookingRequestError("PAYMENT_ALREADY_USED", "This payment is already attached to a request.");
          await fenceShipperAccount(tx, user.id, now); // A179 — jamais une réservation sur un compte en cours d'effacement

          // CAP-01 — réservation ATOMIQUE : la condition est dans le WHERE
          // (helper pur, robuste au champ reservedKg absent — pitfall isSet).
          const reserved = await tx.trip.updateMany({
            where: capacityReservationWhere(trip, kg),
            data: { reservedKg: { increment: kg } },
          });
          if (reserved.count === 0) {
            throw new BookingRequestError("CAPACITY_EXCEEDED", "Not enough remaining capacity on this trip.");
          }

          const created = await tx.booking.create({
            data: {
              tripId: trip.id,
              shipperId: user.id,
              carrierId: trip.userId,
              status: "PENDING",
              trip: snapshots.trip,
              pricing: snapshots.pricing,
              parcel: snapshots.parcel as never, // enum ParcelCategory : valeur garantie par FAMILY_DEFAULT_CATEGORY
              recipient: snapshots.recipient,
              pickupPlace: snapshots.pickupPlace as never,
              deliveryPlace: snapshots.deliveryPlace as never,
              requestedAt: snapshots.requestedAt,
              expiresAt: snapshots.expiresAt,
              paymentIntentId: auth.intentId,
              paymentProvider: auth.provider,
              cancellationTerms, // A172
            },
          });

          /**
           * R41.6 ③ (D343) — **la preuve de consentement, dans CETTE transaction.**
           *
           * Trois lignes, une par document, avec la version que le client a
           * AFFICHÉE et l'horodatage du SERVEUR. Jamais après la transaction,
           * jamais « au mieux » (précédent `recordAdminAction`, D54) : *une
           * preuve écrite en best effort est une preuve qu'on découvre absente
           * le jour où elle sert.*
           *
           * Écrite par deal-service bien que `ConsentLog` soit « à »
           * auth-service : un appel inter-services ne peut pas vivre dans une
           * transaction Mongo, donc *une preuve qui doit être atomique avec un
           * fait appartient au service qui écrit ce fait.*
           */
          await tx.consentLog.createMany({
            data: lignesDeConsentement({
              userId: user.id,
              bookingId: created.id,
              accepte: input.acceptedLegalVersions,
              now,
              ipAddress: user.ip ?? null,
              userAgent: user.userAgent ?? null,
              locale: user.locale ?? null,
            }),
          });

          const base = {
            bookingId: created.id,
            tripId: trip.id,
            shipperId: user.id,
            carrierId: trip.userId,
            corridor: {
              originCity: snapshots.trip.originCity,
              originCountryCode: snapshots.trip.originCountryCode,
              destinationCity: snapshots.trip.destinationCity,
              destinationCountryCode: snapshots.trip.destinationCountryCode,
            },
            category: snapshots.parcel.category,
            categoryFamily: snapshots.parcel.categoryFamily,
            weightKg: snapshots.pricing.weightKg,
            transportCents: quote.transportCents,
            totalShipperCents: quote.totalShipperCents,
            currencyCode: quote.currencyCode,
            actor: "SHIPPER" as const,
          };
          const envelope = {
            aggregateType: "booking" as const,
            aggregateId: created.id,
            occurredAt: now.toISOString(),
            correlationId: null,
            schemaVersion: 1 as const,
          };
          const events = [
            { ...envelope, eventType: "booking.requested" as const, payload: { ...base, expiresAt: snapshots.expiresAt.toISOString() } },
            {
              ...envelope,
              eventType: "booking.payment_authorized" as const,
              payload: { ...base, paymentIntentId: auth.intentId, amountCents: quote.totalShipperCents },
            },
          ].map((e) => BookingDomainEventSchema.parse(e)); // bug de writer ⇒ 500 ici, jamais un poison

          for (const e of events) {
            await tx.outboxEvent.create({
              data: {
                aggregateType: "booking",
                aggregateId: created.id,
                eventType: e.eventType,
                payload: e as never,
                occurredAt: now,
              // Explicite : sur Mongo, absent ≠ null pour le relay (A49)
              publishedAt: null,
              },
            });
          }
          return created;
        }));

        return {
          bookingId: booking.id,
          status: "PENDING",
          expiresAt: snapshots.expiresAt.toISOString(),
          totalShipperCents: quote.totalShipperCents,
          currencyCode: quote.currencyCode,
        };
      } catch (e) {
        // La place a été perdue (ou l'intent réutilisé) : on libère l'empreinte —
        // jamais d'argent bloqué sans deal. Best effort : l'intent expirerait de toute façon.
        if (e instanceof BookingRequestError && e.code === "CAPACITY_EXCEEDED") {
          // R41.13 ⑤ — clé STABLE par empreinte : le cron d'orphelines (D82) peut
          // viser la MÊME empreinte que cet abandon. Deux chemins, une seule annulation.
          await provider
            .cancel(auth.intentId, "abandoned", { idempotencyKey: `cancel:${auth.intentId}` })
            .catch(() => undefined);
        }
        throw e;
      }
    },
  };
}

export type DealRequestService = ReturnType<typeof makeDealRequestService>;
