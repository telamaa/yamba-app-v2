/**
 * stripe-webhook.controller.ts — POST /webhooks/stripe (D40)
 * ==========================================================
 * Le webhook est la SOURCE DE VÉRITÉ de l'état du paiement : entre notre
 * base et Stripe, c'est Stripe qui a l'argent — notre état converge vers
 * le sien, jamais l'inverse.
 *
 * Contraintes de câblage (main.ts) :
 *   - corps BRUT obligatoire (express.raw) : la signature porte sur les
 *     octets exacts — la route est montée AVANT express.json.
 *   - en dev : `stripe listen --forward-to localhost:6003/webhooks/stripe`
 *     (DIRECT, jamais via le gateway qui re-sérialise le JSON).
 *
 * Événements :
 *   - payment_intent.canceled          → l'empreinte est morte (expiration
 *     ~7 j, annulation fournisseur) : un Booking PENDING qui la porte est
 *     annulé par SYSTEM (machine, D40). Idempotent.
 *   - payment_intent.amount_capturable_updated → l'autorisation est posée.
 *     Accusé, et non commande : la PREUVE de l'empreinte est lue chez le
 *     fournisseur par `POST /deals` lui-même (`provider.retrieve`, refus
 *     PAYMENT_NOT_AUTHORIZED / PAYMENT_PROCESSING) — on ne crée jamais une
 *     réservation sur la parole du client (D37, D82 8A). Et l'empreinte qui
 *     se pose APRÈS un abandon est ramassée par le cron d'orphelines (D82 9A).
 *   - payment_intent.processing → moyen à REDIRECTION (Klarna, PayPal) : le
 *     membre a validé, l'empreinte n'est pas encore capturable. Rien à
 *     écrire, mais à voir dans les journaux — c'est l'état qui explique un
 *     PAYMENT_PROCESSING côté client (D82 7A).
 *   - payment_intent.payment_failed → la tentative a échoué. Aucun deal ne
 *     peut exister (il en faut une AUTORISÉE pour en créer un) : on journalise
 *     le motif pour l'exploitation, et il ne sort JAMAIS vers le client — il
 *     peut nommer la banque, le moyen, l'adresse.
 *
 * Réponses : 2xx = traité (Stripe ne renverra pas) ; 4xx = signature ou
 * requête invalide (pas de retry utile) ; 5xx = échec transitoire (base
 * indisponible) → Stripe RÉESSAIE, c'est le filet voulu.
 */

import type { Request, Response } from "express";
import type { Logger } from "pino";
import prisma from "@packages/libs/prisma";
import { etatDuComptePaiement } from "@packages/api-contracts";
import { constructStripeWebhookEvent, type PaymentWebhookEvent } from "@packages/payments";
import type { DealLifecycleService } from "../services/deal-lifecycle.service";
import type { DealSettlementService } from "../services/deal-settlement.service";
import { notifyCarrierBankAccountChanged, notifyCarrierPayoutFailed } from "../services/ops-notify.service";
import {
  estUnDoublon,
  faut_il_traiter,
  motifDuSaut,
  type Reclamation,
} from "../services/webhook-deja-vu"; // R41.13 ①
import { effetSurLeRib, estUnEvenementDeCompteExterne, fautIlAlerterLeVoyageur } from "../services/rib-du-webhook.rules"; // R62 lots 3 et 4

/**
 * **R41.13 ① — CLAIM-FIRST : on réclame l'événement AVANT de le traiter.**
 *
 * Le motif est celui de `ConsumedEvent` (outbox), pas un nouveau. C'est **la
 * base** qui arbitre, par son index unique : *l'unicité se demande à la base,
 * qui sait sérialiser ; pas à notre code, qui ne sait pas.* Deux livraisons
 * simultanées passeraient un `findUnique` préalable avant qu'aucune n'ait écrit.
 */
async function reclamerLEvenement(eventId: string, type: string): Promise<Reclamation> {
  try {
    await prisma.processedStripeEvent.create({ data: { eventId, type } });
    return { deja: false };
  } catch (err) {
    if (!estUnDoublon(err)) throw err;
    const vu = await prisma.processedStripeEvent.findUnique({
      where: { eventId },
      select: { status: true },
    });
    // Course rarissime : la ligne a disparu entre le refus et la lecture.
    // On retraite plutôt que de sauter — *mieux vaut refaire que perdre.*
    if (!vu) return { deja: false };
    return vu.status === "PROCESSED"
      ? { deja: true, statut: "PROCESSED" }
      : { deja: true, statut: vu.status === "FAILED" ? "FAILED" : "PENDING" };
  }
}

/** Succès : l'événement est clos, une redélivrance le sautera. */
async function marquerTraite(eventId: string): Promise<void> {
  await prisma.processedStripeEvent
    .updateMany({ where: { eventId }, data: { status: "PROCESSED", processedAt: new Date(), lastError: null } })
    .catch(() => undefined); // best effort : ne jamais transformer un succès en 500
}

/**
 * Échec : on RELÂCHE, pour que la redélivrance de Stripe soit retraitée.
 * *Un verrou qui ne sait pas se relâcher est une perte de données.*
 */
async function marquerEchoue(eventId: string, motif: string): Promise<void> {
  await prisma.processedStripeEvent
    .updateMany({ where: { eventId }, data: { status: "FAILED", lastError: motif.slice(0, 500) } })
    .catch(() => undefined);
}

/**
 * A87 — un seul URL, DEUX endpoints Stripe : les événements de la plateforme
 * (STRIPE_WEBHOOK_SECRET) et ceux des comptes connectés (Connect,
 * STRIPE_CONNECT_WEBHOOK_SECRET). Chaque endpoint signe avec SON secret :
 * on essaie l'un puis l'autre.
 */
function verifyWithAnySecret(rawBody: Buffer, signature: string, secrets: string[]): PaymentWebhookEvent | null {
  for (const secret of secrets) {
    try {
      return constructStripeWebhookEvent(rawBody, signature, secret);
    } catch {
      // secret suivant
    }
  }
  return null;
}

/**
 * **R41.13 ③ — AXE B : l'issue du dernier virement BANCAIRE, par Voyageur.**
 *
 * Stripe **agrège** les virements vers la banque : un seul couvre plusieurs
 * transferts. Ces champs vivent donc sur le `CarrierPage`, jamais sur une
 * réservation — *le transfert appartient à la réservation, le virement bancaire
 * appartient au Voyageur*, et l'écrire N fois serait écrire N fois le même fait.
 *
 * Un succès **efface** le blocage bancaire ; un échec le pose. Et dans les deux
 * cas **`payoutStatus` n'est pas touché** : le transfert a réussi, l'argent est
 * simplement revenu sur le solde du Voyageur.
 */
async function marquerVirementBancaire(
  stripeAccountId: string,
  issue: "PAID" | "FAILED",
  arrivalAt: Date | null
): Promise<boolean> {
  const page = await prisma.carrierPage.findFirst({
    where: { stripeAccountId },
    select: { userId: true, payoutsBlockedReason: true },
  });
  if (!page) return false;
  await prisma.carrierPage.update({
    where: { userId: page.userId },
    data: {
      lastBankPayoutStatus: issue,
      lastBankPayoutAt: arrivalAt ?? new Date(),
      // Un virement qui ARRIVE lève le rejet précédent ; il ne touche à aucun
      // autre blocage (dossier incomplet, compte restreint) qui, lui, subsiste.
      payoutsBlockedReason:
        issue === "PAID"
          ? page.payoutsBlockedReason === "BANK_REJECTED"
            ? null
            : page.payoutsBlockedReason
          : "BANK_REJECTED",
    },
  });
  return true;
}

export function makeStripeWebhookHandler(service: DealLifecycleService, logger: Logger, settlement?: DealSettlementService) {
  return async (req: Request, res: Response): Promise<void> => {
    const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_CONNECT_WEBHOOK_SECRET]
      .map((s) => s?.trim())
      .filter((s): s is string => !!s);
    const secret = secrets[0];
    if (!secret) {
      // Provider FAKE ou secret non posé : l'endpoint existe mais ne peut
      // rien vérifier — on refuse plutôt que d'accepter sans signature.
      res.status(501).json({ error: "Stripe webhook is not configured (STRIPE_WEBHOOK_SECRET missing)." });
      return;
    }

    const signature = req.headers["stripe-signature"];
    if (typeof signature !== "string" || !signature) {
      res.status(400).json({ error: "Missing stripe-signature header." });
      return;
    }

    const event = verifyWithAnySecret(req.body as Buffer, signature, secrets);
    if (!event) {
      res.status(400).json({ error: "Invalid webhook signature." });
      return;
    }

    /**
     * R41.13 ① — la garde générique, AVANT tout traitement.
     *
     * **Sous son propre `try`, et une fiche l'a exigé** : une panne de base
     * pendant la réclamation sortait du gestionnaire en rejet non capturé, là où
     * Stripe a besoin d'un **500 pour réessayer**. *Une garde qui tombe doit
     * tomber comme le reste : en 500, pas en silence.*
     */
    let reclamation: Reclamation;
    try {
      reclamation = await reclamerLEvenement(event.id, event.type);
    } catch (err) {
      logger.error({ err, eventId: event.id, eventType: event.type }, "Stripe webhook: claim failed");
      res.status(500).json({ error: "Webhook processing failed." });
      return;
    }
    if (!faut_il_traiter(reclamation)) {
      logger.info(
        { eventId: event.id, eventType: event.type, raison: motifDuSaut(reclamation) },
        "Stripe webhook: redélivrance sautée (déjà traitée)"
      );
      res.json({ received: true, skipped: true });
      return;
    }

    try {
      if (event.type === "payment_intent.canceled" && event.paymentIntentId) {
        const cancelled = await service.cancelBookingForDeadPayment(event.paymentIntentId);
        logger.info(
          { eventId: event.id, paymentIntentId: event.paymentIntentId, cancelled },
          "Stripe webhook: payment_intent.canceled processed"
        );
      } else if (event.type === "payment_intent.amount_capturable_updated") {
        logger.info(
          { eventId: event.id, paymentIntentId: event.paymentIntentId },
          "Stripe webhook: authorization confirmed"
        );
      } else if (event.type === "payment_intent.processing") {
        // D82 7A — Klarna/PayPal : l'empreinte est en cours de pose. Aucune écriture : la
        // réservation naîtra du retour du membre, qui relira l'état réel.
        logger.info(
          { eventId: event.id, paymentIntentId: event.paymentIntentId },
          "Stripe webhook: authorization is still processing (redirect payment method)"
        );
      } else if (event.type === "payment_intent.payment_failed") {
        // D82 8A — le motif part dans les journaux, jamais vers le client.
        logger.warn(
          { eventId: event.id, paymentIntentId: event.paymentIntentId, failureMessage: event.failureMessage },
          "Stripe webhook: payment attempt failed"
        );
      } else if (event.type === "account.updated" && event.accountFlags && event.objectId) {
        // A87 — les drapeaux du Voyageur suivent Stripe sans qu'il repasse par l'onboarding ;
        // compte prêt → ses versements bloqués repartent tout de suite (hors plafond A65).
        const flags = event.accountFlags;
        const page = await prisma.carrierPage.findFirst({ where: { stripeAccountId: event.objectId }, select: { userId: true, stripePayoutsEnabled: true } });
        if (page) {
          // R41.15 / D322 — la dérivation vient de la règle PARTAGÉE : l'autre
          // écrivain (auth-service, rafraîchissement d'onboarding) l'appelle aussi.
          // `isVerified` entre ici, et c'est son PREMIER écrivain : il était lu à
          // cinq endroits et donnait +3 points de classement sans jamais être posé.
          await prisma.carrierPage.update({
            where: { userId: page.userId },
            data: etatDuComptePaiement(flags),
          });
          let retried = 0;
          if (flags.payoutsEnabled && settlement) retried = await settlement.retryPayoutsForCarrier(page.userId);
          logger.info({ eventId: event.id, account: event.objectId, ...flags, retried }, "Stripe webhook: account.updated processed");
        } else {
          logger.warn({ eventId: event.id, account: event.objectId }, "Stripe webhook: account.updated for an unknown carrier");
        }
      } else if (estUnEvenementDeCompteExterne(event.type) && event.account) {
        /**
         * **R62 LOT 4 — LE RIB CHANGE CHEZ STRIPE, ET YAMBA L'APPREND ENFIN.**
         *
         * Depuis R62 lot 2, le Voyageur change son compte bancaire **dans le composant intégré**,
         * donc **sans traverser aucune route de Yamba**. Jusqu'ici `bankAccountLast4` n'était
         * rafraîchi qu'en passant, quand quelqu'un appelait `accounts.retrieve` — *une donnée
         * rafraîchie en passant est une donnée qui a l'âge de la dernière visite.*
         *
         * ⚠️ **Le tampon et la valeur ne suivent pas la même règle**, et les confondre serait un
         * défaut de sécurité : `bankAccountChangedAt` est le signal de **protection des versements**
         * (D341 § 1G) et se pose dès qu'un compte bancaire bouge, **même si l'écran n'a rien à
         * changer** — *une protection qui doute doit se déclencher, pas se taire*. La règle rend
         * donc une union à quatre branches, jamais un `string | null | undefined`.
         *
         * `event.account` et non `event.objectId` : l'objet de l'événement est **le compte
         * bancaire**, le compte CONNECTÉ est sur l'enveloppe. *Confondre les deux chercherait un
         * Voyageur par l'identifiant de son RIB.*
         */
        const page = await prisma.carrierPage.findFirst({
          where: { stripeAccountId: event.account },
          select: { userId: true, bankAccountLast4: true },
        });
        if (!page) {
          logger.warn({ eventId: event.id, account: event.account, type: event.type }, "Stripe webhook: external account event for an unknown carrier");
        } else {
          const effet = effetSurLeRib(event.type, event.externalAccount, page.bankAccountLast4);
          if (effet.quoi !== "ignorer") {
            await prisma.carrierPage.update({
              where: { userId: page.userId },
              data: {
                bankAccountChangedAt: new Date(),
                ...(effet.quoi === "enregistrer" ? { bankAccountLast4: effet.last4 } : {}),
                ...(effet.quoi === "oublier" ? { bankAccountLast4: null } : {}),
              },
            });
          }
          // R62 lot 3 — et le Voyageur l'APPREND, avec de quoi réagir (D341 § 1F). La règle refuse
          // la PREMIÈRE saisie : *une fausse alerte de sécurité apprend à ignorer les vraies.*
          const alerte = fautIlAlerterLeVoyageur(effet) ? await notifyCarrierBankAccountChanged(page.userId, event.id) : false;
          logger.info(
            { eventId: event.id, account: event.account, type: event.type, effet: effet.quoi, pourquoi: effet.pourquoi, alerte },
            "Stripe webhook: external account event processed"
          );
        }
      } else if (event.type === "transfer.reversed" && event.objectId && settlement) {
        const marked = await settlement.markTransferReversed(event.objectId);
        logger.warn({ eventId: event.id, transferId: event.objectId, marked }, "Stripe webhook: transfer.reversed processed");
      } else if (event.type === "payout.failed" && event.account) {
        // Compte connecté : la banque du Voyageur a refusé le virement — on le prévient (RIB).
        // R41.13 ③ — ET on l'ÉCRIT sur l'axe B. ⚠️ Jamais sur `payoutStatus` : le
        // transfert, lui, a RÉUSSI, et l'argent est revenu sur le solde Stripe du
        // Voyageur. *Confondre les deux ferait croire qu'il faut re-transférer.*
        const marque = await marquerVirementBancaire(event.account, "FAILED", event.payout?.arrivalAt ?? null);
        const notified = await notifyCarrierPayoutFailed(event.account, event.id);
        logger.warn({ eventId: event.id, account: event.account, notified, marque }, "Stripe webhook: payout.failed processed");
      } else if (event.type === "payout.paid" && event.account) {
        /**
         * **R41.13 ③ — LE TROU QUE LA DEMANDE VISAIT.** Yamba écoutait
         * `payout.failed` et PAS `payout.paid` : elle apprenait qu'un virement
         * bancaire avait échoué, **jamais qu'il avait réussi**. `payoutStatus`
         * restait donc `SENT` à vie, et « bloqué chez Yamba / en cours de
         * versement / versé » — trois endroits — n'avait qu'un seul statut.
         */
        const marque = await marquerVirementBancaire(event.account, "PAID", event.payout?.arrivalAt ?? null);
        logger.info({ eventId: event.id, account: event.account, marque }, "Stripe webhook: payout.paid processed");
      }
      await marquerTraite(event.id);
      res.json({ received: true });
    } catch (err) {
      // Échec transitoire (base indisponible…) : 500 → Stripe réessaie, et la
      // réclamation est RELÂCHÉE pour que la redélivrance soit retraitée.
      await marquerEchoue(event.id, err instanceof Error ? err.message : String(err));
      logger.error({ err, eventId: event.id, eventType: event.type }, "Stripe webhook processing failed");
      res.status(500).json({ error: "Webhook processing failed." });
    }
  };
}
