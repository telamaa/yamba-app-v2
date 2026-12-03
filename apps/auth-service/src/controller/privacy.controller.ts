/**
 * privacy.controller.ts — les droits sur les données, côté membre et côté admin (C-PR8b, D63)
 * ============================================================================================
 * Membre : POST /auth/me/sudo/request (code par email) · POST /auth/me/data-export { code } (JSON)
 *          GET /auth/me/erasure/blockers · POST /auth/me/erasure { code, confirmation } · PATCH /auth/me/preferences
 * Admin  : POST /admin/users/:id/erase { reason } (PRIVACY / SUPER_ADMIN) · GET /admin/privacy/requests
 */
import type { NextFunction, Request, Response } from "express";
import prisma from "@packages/libs/prisma";
import {
  AdminEraseUserRequestSchema,
  DATA_EXPORT_MIN_INTERVAL_HOURS,
  EraseMyAccountRequestSchema,
  ObjectIdSchema,
  UpdateMyPreferencesRequestSchema,
  resolveLocale,
  resolveThemePreference,
  type DataRequestsResponse,
  type ErasureBlockedResponse,
  type ErasureCheckResponse,
} from "@packages/api-contracts";
import { AuthError, ForbiddenError, NotFoundError, ValidationError } from "@packages/error-handler";
import { recordAdminAction, recordAdminRead } from "@packages/admin-audit";
import redis from "@packages/libs/redis";
import type { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";
import { deleteImageKitFile } from "@packages/libs/imagekit";
import { checkSudoOtpRestrictions, revokeRefreshJti, refuserSiTropDeDemandesSudo, sendSudoOtp } from "../utils/auth.helper";
import { requireSudo } from "../utils/sudo";
import { sendAuthEmail } from "../emails/send-auth-email";
import { getAuthEmails } from "../emails/auth-emails";
import { AccountNotFoundError, ErasureBlockedError, makePrivacyService, type EraseResult, type PrivacyDb } from "../services/privacy.service";
import { recordCookiesConsent } from "../utils/consent/consent.helper";

const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || "support@yamba.app";
const REQUESTS_PAGE = 50;

function zodErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const errors: Record<string, string> = {};
  for (const i of issues) errors[i.path.map(String).join(".") || "_"] = i.message;
  return errors;
}
const meta = (req: Request) => ({ ip: req.ip ?? null, userAgent: (req.headers["user-agent"] as string | undefined) ?? null });

/** Après le commit (D63 4A) : sessions, fichiers ImageKit, email à l'ancienne adresse — best effort, tracé. */
async function afterErase(r: EraseResult): Promise<void> {
  await Promise.all([
    revokeRefreshJti(r.userId).catch(() => undefined),
    ...r.fileIds.map((id) => deleteImageKitFile(id).catch((err) => console.warn("[privacy] ImageKit delete failed", id, err instanceof Error ? err.message : err))),
  ]);
  const locale = resolveLocale(r.locale);
  await sendAuthEmail(r.email, locale, getAuthEmails(locale).accountErased({ firstName: r.firstName, supportEmail: SUPPORT_EMAIL })).catch(() => undefined);
}

export const privacyService = makePrivacyService({ db: prisma as unknown as PrivacyDb, afterErase });

function blocked(res: Response, e: ErasureBlockedError) {
  const body: ErasureBlockedResponse = { code: "ERASURE_BLOCKED", blockers: e.check.blockers, counts: e.check.counts };
  return res.status(409).json({ message: e.message, ...body });
}

/* ── Membre ─────────────────────────────────────────────────────────────── */

export const requestSudoCode = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    const emailKey = req.user.emailNormalized ?? req.user.email.toLowerCase();
    await checkSudoOtpRestrictions(emailKey);
    await refuserSiTropDeDemandesSudo(emailKey);
    const { expiresAt } = await sendSudoOtp(req.user.firstName, emailKey, req.user.preferredLocale);
    // D157 1E — l'écran compte à partir de CETTE date, jamais de son horloge.
    return res.status(200).json({ success: true, message: "Code sent.", expiresAt });
  } catch (e) {
    return next(e);
  }
};

/** D65 1A — la fenêtre sudo (code vérifié par `POST /auth/me/sudo/verify`) remplace le code dans le corps. */
const assertSudo = (req: AuthenticatedRequest) => requireSudo(req);

export const exportMyData = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    const last = await privacyService.lastExportAt(req.user.id);
    if (last && Date.now() - last.getTime() < DATA_EXPORT_MIN_INTERVAL_HOURS * 3_600_000) {
      throw new ValidationError(`One export per ${DATA_EXPORT_MIN_INTERVAL_HOURS} hours.`, { code: "EXPORT_RATE_LIMITED", nextAt: new Date(last.getTime() + DATA_EXPORT_MIN_INTERVAL_HOURS * 3_600_000).toISOString() });
    }
    await assertSudo(req);
    const data = await privacyService.buildDataExport(req.user.id);
    await privacyService.recordExport(req.user.id, "MEMBER", meta(req));
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="yamba-mes-donnees-${new Date().toISOString().slice(0, 10)}.json"`);
    return res.status(200).send(JSON.stringify(data, null, 2));
  } catch (e) {
    return next(e);
  }
};

export const getMyErasureBlockers = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    return res.status(200).json(await privacyService.erasureBlockers(req.user.id));
  } catch (e) {
    return next(e);
  }
};

export const eraseMyAccount = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    const parsed = EraseMyAccountRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError("Invalid request", { errors: zodErrors(parsed.error.issues) });
    await assertSudo(req);
    try {
      await privacyService.eraseAccount({ userId: req.user.id, channel: "MEMBER", ...meta(req) });
    } catch (e) {
      if (e instanceof ErasureBlockedError) return blocked(res, e);
      if (e instanceof AccountNotFoundError) throw new NotFoundError("User not found.", { code: "USER_NOT_FOUND" }); // ANO-ADM-58 : effacé entre-temps
      throw e;
    }
    res.clearCookie("access_token");
    res.clearCookie("refresh_token");
    return res.status(200).json({ success: true, erased: true });
  } catch (e) {
    return next(e);
  }
};

export const updateMyPreferences = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    const parsed = UpdateMyPreferencesRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError("Invalid request", { errors: zodErrors(parsed.error.issues) });
    const data: Record<string, unknown> = {};
    if (typeof parsed.data.messagingReminderEmails === "boolean") data.messagingReminderEmails = parsed.data.messagingReminderEmails;
    if (typeof parsed.data.analyticsOptIn === "boolean") data.analyticsOptIn = parsed.data.analyticsOptIn;
    // D147 — le thème. Le schéma Zod a déjà refusé toute valeur hors liste, donc il n'y a
    // rien à revérifier ici : ce qui arrive est l'un des trois mots ou rien.
    if (parsed.data.themePreference) data.themePreference = parsed.data.themePreference;
    if (Object.keys(data).length === 0) throw new ValidationError("Nothing to update.", { code: "NOTHING_TO_UPDATE" });
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data,
      select: { messagingReminderEmails: true, preferredLocale: true, analyticsOptIn: true, themePreference: true },
    });
    // D66 2A — le choix cookies est tracé (accepté : ligne COOKIES ; refusé : révocation de la dernière)
    if (typeof parsed.data.analyticsOptIn === "boolean" && parsed.data.analyticsOptIn !== req.user.analyticsOptIn) {
      await recordCookiesConsent(req.user.id, parsed.data.analyticsOptIn, { ipAddress: req.ip ?? null, userAgent: (req.headers["user-agent"] as string | undefined) ?? null, locale: req.user.preferredLocale }).catch(() => undefined);
    }
    // D147 — `themePreference` est un champ AJOUTÉ : il est absent des documents écrits avant
    // ce lot, et Mongo rend alors `undefined` là où le type Prisma promet une chaîne. On
    // normalise en SORTIE pour que le client reçoive toujours l'un des trois mots — sans quoi
    // un `undefined` sérialisé disparaît du JSON et le client croit n'avoir jamais rien réglé.
    // `repair-absent-scalars.ts` comble la base ; ceci protège la lecture, avant comme après.
    const preferences = { ...user, themePreference: resolveThemePreference(user.themePreference) };
    return res.status(200).json({ success: true, preferences });
  } catch (e) {
    return next(e);
  }
};

/* ── Admin (PRIVACY / SUPER_ADMIN) ──────────────────────────────────────── */

export const adminEraseUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const id = ObjectIdSchema.safeParse(req.params.id);
    if (!id.success) throw new ValidationError("Invalid user id.", { code: "INVALID_ID" });
    const parsed = AdminEraseUserRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError("Invalid request", { errors: zodErrors(parsed.error.issues) });
    if (id.data === req.user.id) throw new ForbiddenError("You cannot erase your own account from the back-office.", { code: "ADMIN_IS_SELF" });
    const target = await prisma.user.findUnique({ where: { id: id.data }, select: { id: true, isDeleted: true } });
    if (!target || target.isDeleted) throw new NotFoundError("User not found.", { code: "USER_NOT_FOUND" });
    try {
      await privacyService.eraseAccount({ userId: id.data, channel: "ADMIN", requestedByAdminId: req.user.id, reason: parsed.data.reason, ...meta(req) });
    } catch (e) {
      if (e instanceof ErasureBlockedError) return blocked(res, e);
      if (e instanceof AccountNotFoundError) throw new NotFoundError("User not found.", { code: "USER_NOT_FOUND" }); // ANO-ADM-58 : effacé entre-temps
      throw e;
    }
    return res.status(200).json({ success: true, erased: true });
  } catch (e) {
    return next(e);
  }
};

/** A179 (recette § 5.22) — les bloqueurs d'effacement avant le clic. Lecture seule, non journalisée (rien de personnel servi). */
export const adminErasureBlockers = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const id = ObjectIdSchema.safeParse(req.params.id);
    if (!id.success) throw new ValidationError("Invalid user id.", { code: "INVALID_ID" });
    const target = await prisma.user.findUnique({ where: { id: id.data }, select: { id: true, isDeleted: true } });
    if (!target || target.isDeleted) throw new NotFoundError("User not found.", { code: "USER_NOT_FOUND" });
    const check = await privacyService.erasureBlockers(id.data);
    const body: ErasureCheckResponse = { blockers: check.blockers, counts: check.counts };
    return res.status(200).json(body);
  } catch (e) {
    return next(e);
  }
};

export const listDataRequests = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const cursor = typeof req.query.cursor === "string" && /^[a-f0-9]{24}$/.test(req.query.cursor) ? req.query.cursor : undefined;
    // A179 (recette § 5.22) — le registre d'UN membre (lien depuis sa fiche) : `?userId=`, journalisé avec sa cible.
    const userId = req.query.userId === undefined ? undefined : ObjectIdSchema.safeParse(req.query.userId);
    if (userId && !userId.success) throw new ValidationError("Invalid user id.", { code: "INVALID_ID" });
    const byUser = userId?.success ? userId.data : null;
    const rows = await prisma.dataRequest.findMany({ where: byUser ? { userId: byUser } : {}, orderBy: { requestedAt: "desc" }, take: REQUESTS_PAGE + 1, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });
    const page = rows.slice(0, REQUESTS_PAGE);
    const ids = [...new Set([...page.map((r) => r.userId), ...page.map((r) => r.requestedByAdminId).filter((x): x is string => !!x)])];
    const users = ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true, isDeleted: true } }) : [];
    const label = new Map(users.map((u) => [u.id, u.isDeleted ? "Membre supprimé" : `${u.firstName} ${u.lastName.charAt(0)}.`]));
    // ANO-ADM-57 (recette 02-ADMIN § 5.21) — une ouverture du registre écrivait deux lignes (double lecture de l'écran) :
    // la première page est une lecture d'écran coalescée (A168) ; « Charger la suite » (curseur) s'écrit toujours.
    const viewed = { adminUserId: req.user.id, action: "DATA_REQUESTS_VIEWED" as const, targetType: "USER" as const, targetId: byUser, after: { rows: page.length }, ...meta(req) };
    if (cursor) await recordAdminAction(prisma, viewed);
    else await recordAdminRead(prisma, redis, viewed);
    const body: DataRequestsResponse = {
      items: page.map((r) => ({ id: r.id, userId: r.userId, userLabel: label.get(r.userId) ?? "Membre supprimé", type: r.type, channel: r.channel, status: r.status, refusalReasons: r.refusalReasons, requestedByAdmin: r.requestedByAdminId ? label.get(r.requestedByAdminId) ?? r.requestedByAdminId : null, reason: r.reason, requestedAt: r.requestedAt.toISOString(), completedAt: r.completedAt?.toISOString() ?? null })),
      nextCursor: rows.length > REQUESTS_PAGE ? page[page.length - 1].id : null,
    };
    return res.status(200).json(body);
  } catch (e) {
    return next(e);
  }
};
