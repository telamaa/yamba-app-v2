/**
 * member-blocks.schema.ts — « ne plus faire affaire avec cette personne » (D244, BLO-01…05)
 * ==========================================================================================
 * Trois endpoints membres, aucune surface admin : un blocage n'est **pas** un
 * dossier de modération (BLO-05). Le canal de la modération reste le
 * signalement (`reports.schema.ts`), et les deux gestes sont proposés côte à
 * côte à l'écran **sans être le même geste**.
 *
 * Comme pour un signalement, la cible est désignée par son identifiant PUBLIC —
 * le **slug** du membre — parce que le DTO public d'un membre ne porte pas son
 * id. Le serveur le résout.
 */
import { z } from "zod";

/**
 * BLO-02 — le refus est NEUTRE et ne nomme pas d'auteur.
 *
 * `BLOCKED` est servi à l'identique dans les deux sens : *dire à quelqu'un
 * qu'il a été bloqué transforme une mise à distance en motif de représailles*
 * (doctrine SIG-04, « la cible n'apprend jamais qui l'a signalée »).
 */
export const BLOCK_REFUSAL_CODE = "BLOCKED" as const;

export const CreateBlockRequestSchema = z
  .object({ targetRef: z.string().min(1).max(200) })
  .meta({ id: "CreateBlockRequest" });
export type CreateBlockRequest = z.infer<typeof CreateBlockRequestSchema>;

/**
 * BLO-03 — un blocage est un ÉTAT, pas un événement : l'opération est
 * idempotente, donc la réponse décrit l'état atteint et non ce qui vient
 * d'arriver. `createdAt` est celle du blocage EXISTANT quand il existait déjà.
 */
export const BlockItemSchema = z
  .object({
    userSlug: z.string(),
    displayName: z.string(),
    avatarUrl: z.string().nullable(),
    createdAt: z.string().datetime(),
  })
  .meta({ id: "BlockItem" });
export type BlockItem = z.infer<typeof BlockItemSchema>;

export const BlocksResponseSchema = z
  .object({ items: z.array(BlockItemSchema), total: z.number().int() })
  .meta({ id: "BlocksResponse" });
export type BlocksResponse = z.infer<typeof BlocksResponseSchema>;

export const CreateBlockResponseSchema = z
  .object({ block: BlockItemSchema, alreadyBlocked: z.boolean() })
  .meta({ id: "CreateBlockResponse" });
export type CreateBlockResponse = z.infer<typeof CreateBlockResponseSchema>;
