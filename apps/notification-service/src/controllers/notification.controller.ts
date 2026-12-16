/**
 * notification.controller.ts — la boîte aux lettres (PR4bis, A27)
 * ================================================================
 * A21 — sémantique d'erreurs propre (pattern deal.controller) :
 *   400 ValidationError → id malformé uniquement
 *   403 ForbiddenError  → authentifié mais pas destinataire
 *   404 NotFoundError   → notification inexistante
 * Lecture bornée (take 50, createdAt desc) + unreadCount calculé.
 * Marquage lu IDEMPOTENT : re-marquer ne change pas readAt.
 */
import { NextFunction, Response } from "express";
import prisma from "@packages/libs/prisma";
import {
  ValidationError,
  NotFoundError,
  ForbiddenError,
} from "@packages/error-handler";
import type { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";
import { ObjectIdSchema } from "@packages/api-contracts";
import { autrePartie } from "../lib/interlocuteur-de-la-notification.rules"; // D340
import { toNotificationView } from "../services/notification-view.mapper";
import pino from "pino";

const controllerLogger = pino({ name: "notification-service" }).child({ module: "notifications" });

const PAGE_SIZE = 50;

export async function getMyNotifications(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user.id;
    const [rows, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
      }),
      prisma.notification.count({
        // Prisma/Mongo : un champ ABSENT n'est pas matche par `null` (famille
        // §6.5) — les rows nees du consumer sans readAt sont non-lues AUSSI.
        where: {
          userId,
          OR: [{ readAt: null }, { readAt: { isSet: false } }],
        },
      }),
    ]);
    /**
     * A91 — le prénom de l'AUTRE partie (jointure explicite, une requête) :
     * l'Expéditeur lit le Voyageur, le Voyageur lit l'Expéditeur.
     *
     * ── ⚠️ D340 — UN FIL DIRECT N'A NI EXPÉDITEUR NI VOYAGEUR ───────────────
     * Son payload porte `authorId` / `recipientId`, **pas** `shipperId` / `carrierId` : un fil
     * direct n'a pas de côtés nommés, il a deux personnes. Sans cette branche, la jointure
     * n'aurait trouvé personne et la notification aurait annoncé « Nouveau message » **de
     * quelqu'un d'inconnu** — *le défaut D102, servi par le serveur et jeté par sa propre
     * projection.*
     *
     * La notification allant au DESTINATAIRE, l'autre est toujours l'AUTEUR.
     *
     * ⚠️ **La règle vit dans `lib/interlocuteur-de-la-notification.rules.ts`, et elle en est
     * sortie parce qu'un contre-essai l'a exigé** : tant qu'elle était une fonction locale, sa
     * seule garde était une fiche qui vérifiait que le texte `p.authorId` FIGURAIT dans ce
     * fichier — et neutraliser la branche (`if (false && …)`) la laissait verte. *Vérifier qu'un
     * appel est écrit ne dit pas qu'il commande quoi que ce soit* (D283 ⑤).
     */
    const counterpartIds = new Set<string>();
    for (const row of rows) {
      const other = autrePartie(row.payload, userId);
      if (other) counterpartIds.add(other);
    }
    const users = counterpartIds.size
      ? await prisma.user.findMany({ where: { id: { in: [...counterpartIds] } }, select: { id: true, firstName: true } })
      : [];
    const firstNames = new Map(users.map((u) => [u.id, u.firstName]));
    // ANO-API-16 — le mapper reste un GARDE (il refuse un type hors contrat), mais son refus
    // ne doit pas emporter la boîte entière : jusqu'ici, une seule notification illisible
    // faisait répondre 500 à toute la liste, et un membre ne voyait plus rien. Une ligne
    // qu'on ne sait pas rendre est donc ignorée et JOURNALISÉE — le membre garde ses autres
    // notifications, et l'exploitation voit ce qu'il faut ajouter au contrat.
    const notifications = rows.flatMap((row) => {
      // Une SEULE définition de « l'autre partie », partagée avec la jointure ci-dessus :
      // deux copies de cette question divergeraient, et la seconde servirait `null`.
      const other = autrePartie(row.payload, userId);
      try {
        return [toNotificationView(row, other ? (firstNames.get(other) ?? null) : null)];
      } catch (e) {
        controllerLogger.warn(
          { notificationId: row.id, type: row.type, err: e },
          "Notification illisible ignorée — type absent du contrat ?"
        );
        return [];
      }
    });

    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
}

/** PATCH /me/notifications/read-all — idempotent (A91). */
export async function markAllNotificationsRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const updated = await prisma.notification.updateMany({
      where: { userId: req.user.id, OR: [{ readAt: null }, { readAt: { isSet: false } }] },
      data: { readAt: new Date() },
    });
    res.json({ updatedCount: updated.count });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = ObjectIdSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new ValidationError("Invalid notification id.");
    }
    const notification = await prisma.notification.findUnique({
      where: { id: parsed.data },
    });
    if (!notification) {
      throw new NotFoundError("Notification not found.");
    }
    if (notification.userId !== req.user.id) {
      throw new ForbiddenError("You are not the recipient of this notification.");
    }
    const updated = notification.readAt
      ? notification
      : await prisma.notification.update({
          where: { id: notification.id },
          data: { readAt: new Date() },
        });
    res.json({ notification: toNotificationView(updated) });
  } catch (err) {
    next(err);
  }
}
