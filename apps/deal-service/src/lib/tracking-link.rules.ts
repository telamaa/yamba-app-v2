/**
 * tracking-link.rules.ts — règles pures de la page destinataire (D69)
 * ====================================================================
 * - `canIssueTrackingLink` : un lien existe dès l'acceptation et tant que le deal n'est pas fini
 *   sans livraison (DECLINED / EXPIRED / CANCELLED) — avant l'acceptation il n'y a rien à suivre ;
 * - `isTrackingVisible` : un seul interrupteur, aligné sur l'effacement du tiers (D63 5A) ;
 * - `publicMilestones` : la progression lisible par le destinataire, calculée du statut et des jalons
 *   de transit (jamais l'adresse, le code, les photos).
 */
import type { TrackingMilestone } from "@packages/api-contracts";

export const TRACKING_ISSUABLE_STATUSES = ["ACCEPTED", "PICKED_UP", "DELIVERED", "COMPLETED", "DISPUTED"] as const;

export function canIssueTrackingLink(status: string): boolean {
  return (TRACKING_ISSUABLE_STATUSES as readonly string[]).includes(status);
}

export function isTrackingVisible(input: { isDeleted: boolean; recipientRedactedAt: Date | null; revokedAt: Date | null }): boolean {
  return !input.isDeleted && !input.recipientRedactedAt && !input.revokedAt;
}

/**
 * D137 1A/1C — L'HÔTE DE LA PAGE PUBLIQUE, NORMALISÉ, ET SON ABSENCE TRAITÉE.
 *
 * `USER_APP_URL` est lu ONZE fois dans CINQ fichiers du dépôt, avec TROIS
 * traitements différents de son absence (repli localhost ×4, `undefined` ×2) et
 * UNE SEULE normalisation du `/` final — un slash de trop donnerait
 * `https://yamba.com//track/…` dans dix cas sur onze. La règle vit donc ici,
 * pure et tenue par des fiches ; les dix autres lectures sont une dette NOMMÉE
 * (D137 5A), pas un passage en force dans une PR de fonctionnalité.
 *
 * En production SANS configuration, on rend `null` : le partage échouera
 * franchement plutôt que de donner à un destinataire un lien vers `localhost`,
 * qui est mort pour lui. Précédent A220 — le fournisseur Fake est refusé en
 * production même demandé explicitement.
 */
export const SITE_BASE_URL_FALLBACK = "http://localhost:3000";

export function resolveSiteBaseUrl(input: { raw?: string | null; nodeEnv?: string | null } = {}): string | null {
  const brut = (input.raw ?? "").trim();
  if (brut) return brut.replace(/\/+$/, "");
  return input.nodeEnv === "production" ? null : SITE_BASE_URL_FALLBACK;
}

/**
 * Le lien qu'un Expéditeur envoie à son destinataire. Le jeton n'est pas
 * ré-encodé : il est déjà `base64url` (CSPRNG, `randomBytes(32)`), donc sans
 * caractère à échapper — l'encoder produirait une URL qui ne répond pas.
 */
export function publicTrackingUrl(base: string, token: string): string {
  return `${base.replace(/\/+$/, "")}${TRACKING_PATH_PREFIX}${token}`;
}

/** Le préfixe public, unique : le service le réexporte, il ne le réécrit pas. */
export const TRACKING_PATH_PREFIX = "/track/";

export type TrackingSource = {
  status: string;
  acceptedAt: Date | null;
  pickedUpAt: Date | null;
  deliveredAt: Date | null;
  closedAt?: Date | null;
  cancelledAt?: Date | null;
  trackingEvents: { step: string; confirmedAt: Date }[];
};

/** Jalons atteints dans l'ordre ; le dernier est le jalon courant. */
export function publicMilestones(b: TrackingSource): { key: TrackingMilestone; at: Date }[] {
  const steps: { key: TrackingMilestone; at: Date }[] = [];
  if (b.acceptedAt) steps.push({ key: "ACCEPTED", at: b.acceptedAt });
  if (b.pickedUpAt) steps.push({ key: "PICKED_UP", at: b.pickedUpAt });
  const departed = b.trackingEvents.find((e) => e.step === "FLIGHT_DEPARTED");
  const arrived = b.trackingEvents.find((e) => e.step === "FLIGHT_ARRIVED");
  if (departed) steps.push({ key: "IN_TRANSIT", at: departed.confirmedAt });
  if (arrived) steps.push({ key: "ARRIVED", at: arrived.confirmedAt });
  if (b.deliveredAt) steps.push({ key: "DELIVERED", at: b.deliveredAt });
  if (["DECLINED", "EXPIRED", "CANCELLED"].includes(b.status)) {
    const at = b.cancelledAt ?? b.closedAt ?? b.acceptedAt ?? new Date(0);
    steps.push({ key: "CLOSED", at });
  }
  return steps;
}
