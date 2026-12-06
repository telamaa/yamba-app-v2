/**
 * block.controller.ts — « ne plus faire affaire » (D244)
 * =======================================================
 *  POST   /me/blocks            bloquer un membre        (isAuthenticated)
 *  DELETE /me/blocks/:slug      le débloquer             (isAuthenticated)
 *  GET    /me/blocks            la liste qu'il a posée   (isAuthenticated)
 *
 * Aucune route admin : un blocage n'est pas un dossier (BLO-05).
 *
 * Ces trois gestes ne passent PAS par la fenêtre sudo (D65), et c'est un choix :
 * sudo protège ce qui est **irréversible ou sensible** (mot de passe, e-mail,
 * export, suppression). Un blocage se défait d'un geste ; demander un code par
 * e-mail pour mettre quelqu'un à distance ajouterait une attente au moment
 * exact où le membre veut que ça cesse.
 */
import type { NextFunction, Response } from "express";
import { CreateBlockRequestSchema } from "@packages/api-contracts";
import { ValidationError } from "@packages/error-handler";
import type { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";
import { makeBlockService, type BlockService } from "../services/block.service";

export function makeBlockController(service: BlockService = makeBlockService()) {
  return {
    async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
      try {
        const parsed = CreateBlockRequestSchema.safeParse(req.body);
        if (!parsed.success) return next(new ValidationError("Invalid block.", parsed.error.flatten()));
        const result = await service.createBlock(req.user.id as string, parsed.data.targetRef);
        // BLO-03 — 201 quand l'état vient d'être créé, 200 quand il existait
        // déjà : le code dit ce qui s'est passé sans que l'opération échoue.
        res.status(result.alreadyBlocked ? 200 : 201).json(result);
      } catch (e) {
        next(e);
      }
    },
    async remove(req: AuthenticatedRequest, res: Response, next: NextFunction) {
      try {
        res.status(200).json(await service.removeBlock(req.user.id as string, req.params.slug as string));
      } catch (e) {
        next(e);
      }
    },
    async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
      try {
        res.status(200).json(await service.listBlocks(req.user.id as string));
      } catch (e) {
        next(e);
      }
    },
  };
}
