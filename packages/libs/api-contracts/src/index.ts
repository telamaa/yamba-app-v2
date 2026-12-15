/**
 * @packages/api-contracts — barrel
 * ================================
 * Point d'entrée unique du module. Importer ce barrel a un effet de bord
 * voulu : chaque schéma portant .meta({ id }) s'enregistre dans
 * z.globalRegistry, ce qui alimente la génération OpenAPI.
 *
 * A22 : registre commun assumé — les documents OAS de chaque service
 * embarquent l'ensemble des components de la plateforme (un seul
 * espace de noms de schémas).
 */

export * from "./common";
export * from "./locale";
export * from "./theme"; // D147
export * from "./trip/trip.enums";
export * from "./trip/trip.schema";
export * from "./trip/trip-search.schema";
export * from "./trip/trip-public.schema";
export * from "./booking/booking.enums";
export * from "./booking/booking.schema";
export * from "./booking/booking-events.schema";
export * from "./booking/booking-request.schema";
export * from "./booking/etat-du-versement"; // R41.13 ③ — où est l'argent, de bout en bout
export * from "./booking/booking-refunds"; // A166 / A167 — liste des remboursements, règle partagée
export * from "./auth/compte-de-paiement"; // R41.15 / D322 — une seule règle, deux écrivains
export * from "./admin/redact-contacts"; // § 5.12, partagée au § 5.18 — coordonnées masquées pour les lectures admin
export * from "./booking/booking-lifecycle.schema";
export * from "./booking/booking-transport.schema";
export * from "./booking/booking-settlement.schema";
export * from "./booking/booking-wallet.schema";
export * from "./booking/booking-rating.schema";
export * from "./notification/notification.schema";
export * from "./trip/trip-pricing.schema";
export * from "./trip/trip-favorite.schema";
export * from "./places/places.schema"; // A211 — autocomplétion de villes relayée par notre API
export * from "./admin/admin-dispute.schema";
export * from "./admin/admin-users.schema";
export * from "./admin/admin-trips.schema";
export * from "./admin/admin-finances.schema";
export * from "./admin/admin-pilotage.schema";
export * from "./messaging/messaging.schema";
export * from "./messaging/messaging-events.schema";
export * from "./messaging/direct-thread.schema";
export * from "./admin/admin-alerts.schema";
export * from "./admin/platform-settings.schema"; // C-PR8a (D62)
export * from "./admin/admin-privacy.schema"; // C-PR8b (D63)
export * from "./admin/admin-status.schema"; // C-PR8c (D64)
export * from "./admin/cron-catalogue"; // A176, A178 (recette § 5.22)
export * from "./admin/member-sessions.schema"; // D65
export * from "./admin/member-profile.schema"; // D67
export * from "./admin/reports.schema"; // D68
export * from "./admin/report-decision.schema"; // décision du 15/09 : qui a décidé un signalement, quand, avec quelle note
export * from "./admin/trust.schema"; // D71
export * from "./booking/tracking-link.schema"; // D69
export * from "./auth/member-blocks.schema"; // D244
export * from "./auth/member-auth.schema"; // A145 — surface membre d'auth-service (OpenAPI)
