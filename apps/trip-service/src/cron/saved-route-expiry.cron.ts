/**
 * saved-route-expiry.cron.ts — le moteur qui manquait au cycle de vie des alertes (D198)
 * =======================================================================================
 * **TOUT AVAIT ÉTÉ DESSINÉ, RIEN N'AVAIT ÉTÉ CONSTRUIT.**
 *
 * Avant ce fichier, l'inventaire mesuré disait : `expiresAt` écrit et affiché
 * mais lu par rien qui décide ; `isActive: false` écrit **nulle part** ;
 * `expiryWarningSentAt` écrit à `null` et jamais lu ; deux gabarits EJS et deux
 * fonctions d'envoi — `sendSavedRouteExpiryWarningEmail`,
 * `sendSavedRouteExpiredEmail` — avec **zéro appelant**, sous un commentaire
 * qui annonçait lui-même « utilisés en **Phase 7** par le cron d'expiration ».
 *
 * Ce fichier est la Phase 7. Il ne décide rien : les quatre règles vivent dans
 * `@packages/alertes/cycle-de-vie`, que la requête d'appariement et les deux
 * fronts lisent aussi. *Une règle partagée avec un serveur n'est pas
 * négociable.*
 *
 * ── CE QU'IL FAIT, DANS CET ORDRE ───────────────────────────────────────────
 * ① **Prévenir à J-7** les alertes qui n'ont pas encore reçu leur
 *    avertissement, et marquer `expiryWarningSentAt` — que la prolongation
 *    remet à `null`, ce qui rouvre le droit à un avertissement pour la
 *    NOUVELLE échéance.
 * ② **Éteindre** les échues (`isActive: false`, le premier écrivain de cette
 *    valeur dans tout le dépôt) et le dire une fois.
 *
 * L'ordre compte : une alerte qui expire aujourd'hui sans jamais avoir été
 * prévenue recevrait sinon les deux e-mails la même nuit. Elle est **éteinte
 * sans avertissement** — *prévenir d'une échéance déjà passée n'est pas un
 * préavis, c'est une condoléance.*
 *
 * ── LE PIÈGE PRISMA + MONGO, ET POURQUOI LE TRI EST EN JAVASCRIPT ───────────
 * La requête ne filtre que sur `expiresAt`, qui est REQUIS : tout document en
 * a un. Les deux autres champs du cycle de vie ne sont **délibérément pas**
 * dans le `where`.
 *
 * `expiryWarningSentAt` est OPTIONNEL, et `{ expiryWarningSentAt: null }`
 * **manque les documents où le champ est ABSENT** — c'est-à-dire tous ceux
 * créés avant son apparition. `isActive` est REQUIS avec un défaut, et un
 * document où il serait absent ne serait matchable par AUCUN filtre, `not`
 * compris. C'est le défaut que ce dépôt a payé six fois, et la réponse est
 * celle que `trip-notifications.service.ts` prend déjà pour son cooldown :
 * **on ramène, puis on trie en JavaScript**, sur la règle pure — qui, elle,
 * traite un champ absent comme `undefined` et répond juste.
 *
 * Le coût est borné par la requête : seules les alertes dont l'échéance tombe
 * avant l'horizon du préavis remontent.
 *
 * ── CE QU'IL NE FAIT PAS ────────────────────────────────────────────────────
 * Il ne supprime rien. Une alerte éteinte reste lisible, et prolongeable : le
 * membre retrouve son trajet au lieu de le ressaisir.
 */
import cron from "node-cron";
import { platformSettings } from "@packages/libs/settings/default";
import prisma from "@packages/libs/prisma";
import redis from "@packages/libs/redis";
import { withHeartbeat } from "@packages/libs/redis/cron-heartbeat";
import {
  doitEtreEteinte,
  doitEtrePrevenue,
} from "@packages/alertes/cycle-de-vie";

import {
  sendSavedRouteExpiredEmail,
  sendSavedRouteExpiryWarningEmail,
} from "../utils/email/trip-notifications.email";

/** Tous les jours à 03:25 — après `complete-trips` (03:15), hors pics. */
const SCHEDULE = "25 3 * * *";

export type PasseDExpiration = {
  scanned: number;
  warned: number;
  expired: number;
  skipped: number;
};

/**
 * Une passe. Exportée à part pour que l'horloge soit injectable et qu'un
 * déclenchement manuel reste possible — le motif de `complete-trips.cron.ts`.
 */
export async function runSavedRouteExpiryOnce(
  now: Date = new Date()
): Promise<PasseDExpiration> {
  /**
   * **D216 — LE PRÉAVIS VIENT DU RÉGLAGE.** La constante reste le défaut du
   * module pur ; c'est le service qui lit `await settings.get()`, comme D62
   * l'écrit. Lu UNE fois par passe : le lecteur a son cache de 30 s, mais une
   * passe qui relirait par alerte verrait le réglage changer en cours de route.
   */
  const reglages = await platformSettings().get();
  const preavisEnJours = reglages["savedroutes.expiryNoticeDays"];
  const horizon = new Date(now.getTime() + preavisEnJours * 24 * 60 * 60 * 1000);

  /**
   * On ne ramène que ce qui peut bouger cette nuit : tout ce dont l'échéance
   * tombe avant l'horizon du préavis. Le reste n'a rien à faire en mémoire.
   */
  const candidates = await prisma.savedRoute.findMany({
    where: { expiresAt: { lte: horizon } },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          emailNormalized: true,
          isDeleted: true,
          emailSuppressedAt: true,
          preferredLocale: true,
        },
      },
    },
  });

  let warned = 0;
  let expired = 0;
  let skipped = 0;

  for (const alerte of candidates) {
    try {
      /**
       * **D35 4A — tout résolveur de destinataire saute `isDeleted` et
       * `emailSuppressedAt`.** Un compte effacé ou un rebond dur ne reçoit
       * rien. L'alerte est tout de même ÉTEINTE si elle est échue : son
       * extinction est un fait de la base, pas un effet de l'e-mail.
       */
      const joignable =
        alerte.user !== null &&
        !alerte.user.isDeleted &&
        alerte.user.emailSuppressedAt === null;

      if (doitEtreEteinte(alerte, now)) {
        await prisma.savedRoute.update({
          where: { id: alerte.id },
          data: { isActive: false },
        });
        expired++;
        if (joignable) {
          await sendSavedRouteExpiredEmail({
            preferredLocale: alerte.user.preferredLocale,
            recipient: {
              email: alerte.user.emailNormalized,
              firstName: alerte.user.firstName,
            },
            savedRoute: {
              originCity: alerte.originCity,
              destinationCity: alerte.destinationCity,
            },
          });
        }
        continue;
      }

      if (doitEtrePrevenue(alerte, now, preavisEnJours)) {
        /**
         * **La marque est posée AVANT l'envoi.** Si l'e-mail échoue, le membre
         * n'est pas prévenu — mais il ne le sera jamais DEUX fois, et il garde
         * sept jours plus le mail d'extinction. *Entre risquer un silence et
         * risquer une répétition quotidienne pendant une semaine, on choisit
         * le silence.*
         */
        await prisma.savedRoute.update({
          where: { id: alerte.id },
          data: { expiryWarningSentAt: now },
        });
        warned++;
        if (joignable) {
          await sendSavedRouteExpiryWarningEmail({
            preferredLocale: alerte.user.preferredLocale,
            recipient: {
              email: alerte.user.emailNormalized,
              firstName: alerte.user.firstName,
            },
            savedRoute: {
              id: alerte.id,
              originCity: alerte.originCity,
              destinationCity: alerte.destinationCity,
            },
          });
        }
        continue;
      }

      skipped++;
    } catch (err: any) {
      // Une alerte en échec ne bloque pas la passe entière.
      skipped++;
      console.error(
        `[saved-route-expiry] Failed on saved route ${alerte.id}:`,
        err?.message ?? err
      );
    }
  }

  console.log(
    `[saved-route-expiry] scanned=${candidates.length} warned=${warned} expired=${expired} skipped=${skipped}`
  );

  return { scanned: candidates.length, warned, expired, skipped };
}

let started = false;

/** Démarre le cron quotidien. Idempotent. */
export function startSavedRouteExpiryCron(): void {
  if (started) return;
  started = true;

  cron.schedule(SCHEDULE, () => {
    withHeartbeat(
      redis,
      { service: "trip-service", name: "saved-route-expiry", schedule: SCHEDULE },
      () => runSavedRouteExpiryOnce(),
      (r) => `${r.warned} prévenue(s), ${r.expired} éteinte(s) sur ${r.scanned}`
    ).catch((err) => {
      console.error("[saved-route-expiry] Run failed:", err?.message ?? err);
    });
  });

  console.log(`[cron] saved-route-expiry scheduled (${SCHEDULE})`);
}
