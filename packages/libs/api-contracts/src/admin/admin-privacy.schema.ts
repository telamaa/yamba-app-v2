/**
 * admin-privacy.schema.ts — droits sur les données (C-PR8b, D63)
 * ==============================================================
 * Côté membre : sudo par code email, export JSON, effacement. Côté admin (PRIVACY) : registre des
 * demandes, effacement à la demande. Les motifs de refus d'un effacement sont une liste FERMÉE :
 * le front les traduit, le serveur ne rédige pas.
 */
import { z } from "zod";

import { THEME_PREFERENCES } from "../theme"; // D147 — la liste vit dans theme.ts, pas ici

export const ERASURE_CONFIRMATION_WORD = "SUPPRIMER";
export const ERASURE_REASON_MIN_LENGTH = 20;
export const DATA_EXPORT_MIN_INTERVAL_HOURS = 24;

export const ERASURE_BLOCKERS = ["ACTIVE_DEAL", "PENDING_REQUEST", "PAYOUT_PENDING", "RETENTION_HELD", "PUBLISHED_TRIP", "ADMIN_ACCOUNT"] as const;
export const ErasureBlockerSchema = z.enum(ERASURE_BLOCKERS).meta({ id: "ErasureBlocker", description: "Why an account cannot be erased yet (D63 3A) — closed list, translated by the client" });
export type ErasureBlocker = z.infer<typeof ErasureBlockerSchema>;

export const ErasureBlockedResponseSchema = z
  .object({ code: z.literal("ERASURE_BLOCKED"), blockers: z.array(ErasureBlockerSchema), counts: z.record(z.string(), z.number().int()) })
  .meta({ id: "ErasureBlockedResponse" });
export type ErasureBlockedResponse = z.infer<typeof ErasureBlockedResponseSchema>;

/** A179 (recette § 5.22) — l'admin lit les bloqueurs AVANT de cliquer « Effacer » (lecture non journalisée, `users.erase`). */
export const ErasureCheckResponseSchema = z
  .object({ blockers: z.array(ErasureBlockerSchema), counts: z.record(z.string(), z.number().int()) })
  .meta({ id: "ErasureCheckResponse", description: "Why this account cannot be erased yet (empty list = erasable now). Re-checked inside the erasure transaction." });
export type ErasureCheckResponse = z.infer<typeof ErasureCheckResponseSchema>;

/** D65 : les gestes sensibles passent par la fenêtre sudo (`POST /auth/me/sudo/verify`), plus de code dans le corps. */
export const EraseMyAccountRequestSchema = z
  .object({ confirmation: z.literal(ERASURE_CONFIRMATION_WORD) })
  .meta({ id: "EraseMyAccountRequest" });
export type EraseMyAccountRequest = z.infer<typeof EraseMyAccountRequestSchema>;

export const UpdateMyPreferencesRequestSchema = z
  .object({
    messagingReminderEmails: z.boolean().optional(),
    analyticsOptIn: z.boolean().optional().meta({ description: "D66 2A — audience measurement consent (written to ConsentLog COOKIES)" }),
    /**
     * D147 — le thème est ici parce qu'une préférence de plus n'est pas une ROUTE de plus :
     * `PATCH /auth/me/preferences` existait déjà et servait deux réglages.
     *
     * Côté serveur ce champ est un SEAU, pas une commande : il ne décide d'aucun rendu, il
     * permet seulement à un appareil NEUF de démarrer sur le bon thème. D147 tranche que
     * l'appareil gagne en cas de conflit — un thème est une propriété de l'écran qu'on
     * regarde, pas de la personne qui lit. C'est l'inverse de `preferredLocale`, qui, elle,
     * l'emporte sur l'appareil (D44) parce qu'elle décide aussi la langue des e-mails.
     */
    themePreference: z.enum(THEME_PREFERENCES).optional().meta({ description: "D147 — display preference, seeds a NEW device; the device wins on conflict" }),
  })
  .meta({ id: "UpdateMyPreferencesRequest", description: "Member preferences (D63 8A, D66 2A, D147)" });
export type UpdateMyPreferencesRequest = z.infer<typeof UpdateMyPreferencesRequestSchema>;

export const AdminEraseUserRequestSchema = z
  .object({ reason: z.string().trim().min(ERASURE_REASON_MIN_LENGTH).max(500) })
  .meta({ id: "AdminEraseUserRequest", description: "Erasure on behalf of a member (request received by email) — PRIVACY or SUPER_ADMIN, journaled" });
export type AdminEraseUserRequest = z.infer<typeof AdminEraseUserRequestSchema>;

export const DataRequestItemSchema = z
  .object({
    id: z.string(),
    userId: z.string(),
    userLabel: z.string().meta({ description: "First name + initial, or « Membre supprimé »" }),
    type: z.enum(["EXPORT", "ERASURE"]),
    channel: z.enum(["MEMBER", "ADMIN"]),
    status: z.enum(["DONE", "REFUSED"]),
    refusalReasons: z.array(z.string()),
    requestedByAdmin: z.string().nullable(),
    reason: z.string().nullable(),
    requestedAt: z.string().datetime(),
    completedAt: z.string().datetime().nullable(),
  })
  .meta({ id: "DataRequestItem" });
export type DataRequestItem = z.infer<typeof DataRequestItemSchema>;
export const DataRequestsResponseSchema = z.object({ items: z.array(DataRequestItemSchema), nextCursor: z.string().nullable() }).meta({ id: "DataRequestsResponse" });
export type DataRequestsResponse = z.infer<typeof DataRequestsResponseSchema>;

/** Ce que le fichier d'export contient — décrit en OpenAPI, produit par l'auth-service (D63 2A). */
export const DataExportSchema = z
  .object({
    exportedAt: z.string().datetime(),
    format: z.literal("yamba-data-export/1"),
    profile: z.record(z.string(), z.unknown()),
    preferences: z.record(z.string(), z.unknown()),
    addresses: z.array(z.record(z.string(), z.unknown())),
    consents: z.array(z.record(z.string(), z.unknown())),
    carrierProfile: z.record(z.string(), z.unknown()).nullable(),
    trips: z.array(z.record(z.string(), z.unknown())),
    bookings: z.array(z.record(z.string(), z.unknown())),
    reviewsGiven: z.array(z.record(z.string(), z.unknown())),
    reviewsReceived: z.array(z.record(z.string(), z.unknown())),
    messages: z.array(z.record(z.string(), z.unknown())),
    meetups: z.array(z.record(z.string(), z.unknown())),
    phoneReveals: z.array(z.record(z.string(), z.unknown())),
    savedRoutes: z.array(z.record(z.string(), z.unknown())),
    favorites: z.array(z.record(z.string(), z.unknown())),
    following: z.array(z.record(z.string(), z.unknown())),
    notifications: z.array(z.record(z.string(), z.unknown())),
    reportsMade: z.array(z.record(z.string(), z.unknown())),
    dataRequests: z.array(z.record(z.string(), z.unknown())),
  })
  .meta({ id: "DataExport", description: "What belongs to the member (D63 2A): never the counterpart's contact details, the delivery code, reports targeting the member, internal notes or mediation files" });
export type DataExport = z.infer<typeof DataExportSchema>;
