/**
 * fil-direct.controller.ts — valider l'entrée, et rien d'autre (D338, R56.2)
 * ==========================================================================
 * Même discipline que `message.controller.ts` : les règles vivent dans `lib/` et
 * `services/`, ici on valide au contrat Zod et on laisse le middleware d'erreurs
 * commun servir les refus — qui portent tous un `details.code` arrivant au
 * client (A146).
 */
import type { NextFunction, Response } from "express";
import { ValidationError } from "@packages/error-handler";
import type { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";
import { ObjectIdSchema, OpenDirectThreadRequestSchema, PostDirectMessageRequestSchema } from "@packages/api-contracts";
import type { FilDirectService } from "../services/fil-direct.service";

function zodErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const errors: Record<string, string> = {};
  for (const i of issues) errors[i.path.map(String).join(".") || "_"] = i.message;
  return errors;
}
function id(raw: unknown, what: string): string {
  const parsed = ObjectIdSchema.safeParse(raw);
  if (!parsed.success) throw new ValidationError(`Invalid ${what}.`);
  return parsed.data;
}

export function makeFilDirectController(service: FilDirectService) {
  return {
    /**
     * Ouvrir ou retrouver : **200, jamais 201**, et c'est délibéré. Le geste est
     * idempotent et le client ne doit pas distinguer les deux cas — c'est ce qui
     * permet au bouton « Discuter avec X » de n'avoir qu'un comportement.
     */
    async open(req: AuthenticatedRequest, res: Response, next: NextFunction) {
      try {
        const parsed = OpenDirectThreadRequestSchema.safeParse(req.body);
        if (!parsed.success) throw new ValidationError("Invalid member.", zodErrors(parsed.error.issues));
        res.status(200).json(await service.ouvrir(req.user.id, parsed.data.memberId));
      } catch (e) {
        next(e);
      }
    },
    async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
      try {
        res.status(200).json(await service.list(req.user.id));
      } catch (e) {
        next(e);
      }
    },
    async thread(req: AuthenticatedRequest, res: Response, next: NextFunction) {
      try {
        const cursor = typeof req.query.cursor === "string" ? id(req.query.cursor, "cursor") : undefined;
        res.status(200).json(await service.thread(req.user.id, id(req.params.id, "thread id"), cursor));
      } catch (e) {
        next(e);
      }
    },
    async postMessage(req: AuthenticatedRequest, res: Response, next: NextFunction) {
      try {
        const parsed = PostDirectMessageRequestSchema.safeParse(req.body);
        if (!parsed.success) throw new ValidationError("Invalid message.", zodErrors(parsed.error.issues));
        res.status(201).json(await service.postMessage(req.user.id, id(req.params.id, "thread id"), parsed.data.body));
      } catch (e) {
        next(e);
      }
    },
    async markRead(req: AuthenticatedRequest, res: Response, next: NextFunction) {
      try {
        res.status(200).json(await service.markRead(req.user.id, id(req.params.id, "thread id")));
      } catch (e) {
        next(e);
      }
    },
  };
}
