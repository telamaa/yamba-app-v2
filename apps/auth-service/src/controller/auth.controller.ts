import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import prisma from "@packages/libs/prisma";
import { withWriteConflictRetry } from "@packages/libs/prisma/write-conflict-retry";
import { AuthError, ConflictError, RateLimitError, ValidationError } from "@packages/error-handler";
import { isSupportedLocale, resolveLocale, resolveThemePreference } from "@packages/api-contracts";

import {
  checkForgotPasswordOtpRestrictions,
  checkOtpRestrictions,
  consumePasswordResetToken,
  createPasswordResetToken,
  createRefreshJti,
  createVerificationToken,
  deletePendingRegistration,
  deleteVerificationToken,
  getEmailKeyFromToken,
  getPendingRegistration,
  getRefreshSession,
  normalizeEmail,
  revokeRefreshJti,
  sendAccountCreatedEmail,
  expirationDuCode, // D157 1E
  sendForgotPasswordOtp,
  sendOtp,
  sendPasswordChangedEmail,
  storePasswordResetToken,
  storePendingRegistration,
  refreshPendingRegistration,
  storeRefreshSession,
  storeVerificationToken,
  refuserSiTropDeDemandesMotDePasse,
  refuserSiTropDeDemandesInscription,
  validatePasswordStrength,
  validateRegistrationData,
  verifyForgotPasswordOtpCode,
  verifyOtp,
} from "../utils/auth.helper";
// D27 — politique de session (SES-01 inactivité / SES-02 vie absolue)
import {
  loadSessionPolicy,
  isAbsoluteExpired,
  remainingLifetimeMs,
} from "../utils/session-policy";
import { langueDeLEnvoi } from "../utils/langue-de-lenvoi";
import { recordRegistrationConsents } from "../utils/consent/consent.helper";
import { describeUserAgent, shortUserAgent } from "../utils/session-device";
import { assertLoginNotLocked, clearLoginFailures, registerLoginFailure } from "../utils/login-guard"; // D78
import { notifyNewSignIn } from "../utils/notify-sign-in"; // D78
import { sendAuthEmail } from "../emails/send-auth-email";
import { getAuthEmails } from "../emails/auth-emails";
import type { SessionMeta } from "../utils/auth.helper";

/** D65 2A — ce qu'une session retient de l'appareil (jamais une empreinte). */
export function sessionMetaOf(req: Request): SessionMeta {
  const ua = (req.headers["user-agent"] as string | undefined) ?? null;
  return { ip: req.ip ?? null, userAgent: shortUserAgent(ua), device: describeUserAgent(ua) };
}
import { socialSignIn, type Fournisseur, type TokenVerifier } from "../services/social-auth.service";
import { buildFacebookTokenVerifier } from "../services/facebook-token.verifier";
import { buildAppleTokenVerifier } from "../services/apple-token.verifier";
import { effectiveAccountStatus, type SanctionState } from "@packages/middleware/account-status";
import { buildGoogleTokenVerifier } from "../services/google-token.verifier";
import { clearAuthCookies, setCookie } from "../utils/cookies/setCookie";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  bearerTokenOf,
  resolveTokenDelivery,
  sessionTokensBody,
  type TokenDelivery,
} from "../utils/token-delivery";
import jwt from "jsonwebtoken";
import { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";

// ✨ NEW — Helper pour la génération du slug public à l'inscription
import { generateUniquePublicSlug } from "../utils/slug.helper";
import { ME_USER_SELECT } from "../utils/me-projection";
import { comparePasswordConstantTime } from "../utils/password-timing";

// ───────────────────────────────────────────────────────
// Helpers
// ───────────────────────────────────────────────────────

function getClientIp(req: Request): string | undefined {
  const xForwardedFor = req.headers["x-forwarded-for"];
  if (typeof xForwardedFor === "string") {
    return xForwardedFor.split(",")[0]?.trim();
  }
  return req.ip;
}

/**
 * A195 — « ce document existe déjà » (Prisma P2002), et sur QUEL champ. Une lecture d'unicité ne réserve
 * rien : entre le « c'est libre » et l'écriture, une autre requête a pu prendre la place. Le seul juge de
 * l'unicité est l'index de la base ; sa collision doit donc porter la même réponse métier que la lecture,
 * pas un 500. Le champ visé arrive dans `meta.target` — nom d'index Mongo compris, d'où la comparaison souple.
 */
function collisionSur(e: unknown, champ: "email" | "slug"): boolean {
  if (typeof e !== "object" || e === null || (e as { code?: string }).code !== "P2002") return false;
  const cible = (e as { meta?: { target?: unknown } }).meta?.target;
  const texte = (Array.isArray(cible) ? cible.join(",") : String(cible ?? "")).toLowerCase();
  // Cible absente (le pilote ne la donne pas toujours) : on l'attribue à l'email, seule collision plausible
  // sur ce chemin — un slug tiré au hasard ne se répète pas deux fois de suite.
  if (!texte) return champ === "email";
  return texte.includes(champ);
}

/* R20 / D273 — cette fonction était la TROISIÈME implémentation de la même
 * règle, après `localeFromHeaders` et le corps de `resolveViewerLocale`. Elle est
 * supprimée : la langue d'un envoi se décide dans `utils/langue-de-lenvoi.ts` et
 * nulle part ailleurs. *Une source de vérité que l'on n'importe pas est un
 * commentaire* (D110).
 */

// ───────────────────────────────────────────────────────
// REGISTER
// ───────────────────────────────────────────────────────

export const registerUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = validateRegistrationData(req.body);
    const emailKey = data.emailNormalized;

    const existingUser = await prisma.user.findUnique({
      where: { emailNormalized: emailKey },
    });
    if (existingUser) {
      return next(
        new ConflictError("User already exists with this email!", {
          type: "register",
          code: "EMAIL_ALREADY_USED",
          field: "email",
        })
      );
    }

    await checkOtpRestrictions(emailKey);
    await refuserSiTropDeDemandesInscription(emailKey);

    const passwordHash = await bcrypt.hash(data.password, 10);

    const consentIp = getClientIp(req);
    const consentUserAgent = req.headers["user-agent"];
    // R20 — inscription : aucun compte n'existe encore, donc l'appareil décide,
    // et sa valeur devient `preferredLocale` juste en dessous. Le `null` est
    // explicite pour que la lecture dise POURQUOI l'en-tête l'emporte ici.
    const consentLocale = langueDeLEnvoi(null, req.headers);
    // D44 — la langue de l'interface au moment de l'inscription devient la
    // langue de l'utilisateur (emails), modifiable ensuite via PATCH /auth/me/locale.
    const preferredLocale = consentLocale; // déjà résolue par la porte

    await storePendingRegistration(emailKey, {
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      emailNormalized: data.emailNormalized,
      passwordHash,
      termsVersion: data.termsVersion,
      privacyVersion: data.privacyVersion,
      consentIp,
      consentUserAgent: typeof consentUserAgent === "string" ? consentUserAgent : undefined,
      consentLocale,
      preferredLocale,
    });

    const { expiresAt } = await sendOtp(data.firstName, emailKey, preferredLocale);

    const verificationToken = createVerificationToken();
    await storeVerificationToken(verificationToken, emailKey);

    return res.status(200).json({
      message: "OTP sent to email. Please verify your account.",
      verificationToken,
      // D157 1E — l'écran compte à partir de CETTE date, pas de son horloge.
      expiresAt,
    });
  } catch (error) {
    return next(error);
  }
};

export const resendRegistrationOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { verificationToken } = req.body as { verificationToken?: string };

    if (!verificationToken) {
      return next(new ValidationError("verificationToken is required!", { code: "MISSING_FIELDS" }));
    }

    const token = String(verificationToken);
    const emailKey = await getEmailKeyFromToken(token);

    const pending = await getPendingRegistration(emailKey);
    if (!pending) {
      return next(
        new ValidationError("Registration session expired. Please register again.", { code: "REGISTRATION_EXPIRED" })
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { emailNormalized: emailKey },
    });
    if (existingUser) {
      return next(
        new ConflictError("User already exists with this email!", {
          type: "register",
          code: "EMAIL_ALREADY_USED",
          field: "email",
        })
      );
    }

    await checkOtpRestrictions(emailKey);
    await refuserSiTropDeDemandesInscription(emailKey);

    const { expiresAt } = await sendOtp(pending.firstName, emailKey, langueDeLEnvoi(pending, req.headers));
    // Le renvoi PROLONGE la fenêtre d'inscription (sinon : code valide, session morte)
    await refreshPendingRegistration(emailKey);

    return res.status(200).json({
      message: "OTP sent again.",
      verificationToken: token,
      expiresAt,
    });
  } catch (error) {
    return next(error);
  }
};

// ───────────────────────────────────────────────────────
// 🆕 CANCEL REGISTRATION
// ───────────────────────────────────────────────────────
// Permet à l'utilisateur d'annuler sa session pending et de
// recommencer proprement (ex: trompé d'email).
//
// Cleanup complet :
// 1. Supprime le pending Redis
// 2. Invalide le verificationToken
//
// Note : le compteur d'échecs OTP (otp_attempts) n'est PAS reset
// pour empêcher un attaquant de "réinitialiser" sa session après
// avoir épuisé les tentatives.

export const cancelRegistration = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { verificationToken } = req.body as { verificationToken?: string };

    if (!verificationToken) {
      return next(new ValidationError("verificationToken is required!", { code: "MISSING_FIELDS" }));
    }

    const token = String(verificationToken);

    // Tenter de retrouver l'email associé pour le cleanup
    try {
      const emailKey = await getEmailKeyFromToken(token);
      await deletePendingRegistration(emailKey);
    } catch {
      // Token déjà expiré : on continue, c'est OK
    }

    // Toujours supprimer le verificationToken
    await deleteVerificationToken(token);

    return res.status(200).json({
      success: true,
      message: "Registration cancelled.",
    });
  } catch (error) {
    return next(error);
  }
};

// ───────────────────────────────────────────────────────
// VERIFY REGISTRATION OTP
// ───────────────────────────────────────────────────────

export const verifyRegistrationOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { verificationToken, otp } = req.body;

    if (!verificationToken || !otp) {
      return next(new ValidationError("verificationToken and OTP are required!", { code: "MISSING_FIELDS" }));
    }

    const token = String(verificationToken);
    const emailKey = await getEmailKeyFromToken(token);

    // L'alerte sécurité (10e échec) part dans la langue de la requête ;
    // l'inscription elle-même n'est lue qu'après un code correct.
    await verifyOtp(emailKey, String(otp), langueDeLEnvoi(null, req.headers)); // R20 — pas encore de compte

    const pending = await getPendingRegistration(emailKey);
    if (!pending) {
      return next(
        new ValidationError("Registration session expired. Please register again.", { code: "REGISTRATION_EXPIRED" })
      );
    }
    const registrationLocale = pending.preferredLocale ?? langueDeLEnvoi(null, req.headers);

    const existingUser = await prisma.user.findUnique({
      where: { emailNormalized: emailKey },
    });
    if (existingUser) {
      return next(
        new ConflictError("User already exists with this email!", {
          type: "register",
          code: "EMAIL_ALREADY_USED",
          field: "email",
        })
      );
    }

    // ✨ NEW — Génération du slug public AVANT la transaction.
    // La vérif d'unicité est hors transaction pour ne pas allonger le lock.
    // A195 — « pas de race condition possible » était faux : la lecture d'unicité ne réserve rien, et deux
    // tirages simultanés peuvent sortir le même slug. C'est un accident de tirage, pas une réponse au membre :
    // on retire une fois (le slug porte un discriminant aléatoire, deux collisions de suite sont invraisemblables).
    const creerLeCompte = async () => {
      const publicSlug = await generateUniquePublicSlug(pending.firstName, pending.lastName);
      await withWriteConflictRetry(() =>
        prisma.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: {
              firstName: pending.firstName,
              lastName: pending.lastName,
              email: pending.email,
              emailNormalized: pending.emailNormalized,
              passwordHash: pending.passwordHash,
              publicSlug, // ✨ NEW — Slug public unique pour /u/[slug]
              preferredLocale: resolveLocale(registrationLocale), // D44
            },
          });

          await recordRegistrationConsents(tx, user.id, {
            termsVersion: pending.termsVersion,
            privacyVersion: pending.privacyVersion,
            ipAddress: pending.consentIp,
            userAgent: pending.consentUserAgent,
            locale: pending.consentLocale,
          });
        })
      );
    };

    // A195 — la vérification d'existence ci-dessus ne PROTÈGE de rien sous concurrence : deux validations du
    // même code (double clic, ou le navigateur qui rejoue la requête) lisent toutes deux « libre », créent
    // toutes deux le compte, et la seconde prenait un 500 sur l'index unique. La base est le seul juge de
    // l'unicité : sa collision porte exactement la même réponse métier que la lecture — EMAIL_ALREADY_USED.
    try {
      try {
        await creerLeCompte();
      } catch (error) {
        if (!collisionSur(error, "slug")) throw error;
        await creerLeCompte(); // second tirage de slug
      }
    } catch (error) {
      if (!collisionSur(error, "email")) throw error;
      return next(
        new ConflictError("User already exists with this email!", {
          type: "register",
          code: "EMAIL_ALREADY_USED",
          field: "email",
        })
      );
    }

    sendAccountCreatedEmail(pending.firstName, pending.emailNormalized, registrationLocale, {
      loginUrl: process.env.USER_APP_URL
        ? `${process.env.USER_APP_URL}/login`
        : undefined,
      supportEmail: "support@yamba.com",
    }).catch((err) => {
      console.error("Welcome email failed:", err);
    });

    await deletePendingRegistration(emailKey);
    await deleteVerificationToken(token);

    return res.status(201).json({
      success: true,
      message: "User registered successfully!",
    });
  } catch (error) {
    return next(error);
  }
};

// ───────────────────────────────────────────────────────
// LOGIN, REFRESH, etc. — INCHANGÉS
// ───────────────────────────────────────────────────────

/**
 * Ouvre une session (D27) : cookies access + refresh, record Redis.
 * Partagé par le login mot de passe, la connexion Google (D47) **et la
 * connexion par clé d'accès (lot 1 ①, D153)** — troisième appelant, d'où
 * l'export : une clé d'accès ouvre la MÊME session qu'un mot de passe, avec le
 * même `jti`, la même politique d'inactivité et la même révocation. *Un
 * deuxième chemin d'entrée qui ouvrirait une session d'un autre genre serait
 * une deuxième politique de session à maintenir.*
 */
export async function issueSession(
  res: Response,
  user: { id: string; roles: string[] },
  shouldRemember: boolean,
  meta: SessionMeta = {},
  // A201 — "cookies" (web, défaut) ou "body" (client sans cookies : mobile D36).
  // En mode body, AUCUN cookie n'est posé : les jetons partent dans le corps.
  delivery: TokenDelivery = "cookies"
): Promise<{ jti: string; accessToken: string; refreshToken: string }> {
  clearAuthCookies(res);

  // D27 — nouvelle session : createdAt = now, TTL = min(inactivité, vie absolue)
  const sessionCreatedAt = Date.now();
  const jti = createRefreshJti();
  await storeRefreshSession(user.id, jti, shouldRemember, sessionCreatedAt, meta);

  // ANO-API-07 — le jeton d'accès porte le `jti` de SA session : isAuthenticated vérifie
  // que la session existe encore, donc une révocation coupe l'accès immédiatement.
  const accessToken = jwt.sign(
    { id: user.id, roles: user.roles, jti },
    process.env.ACCESS_TOKEN_SECRET as string,
    { expiresIn: ACCESS_TOKEN_TTL_SECONDS }
  );

  // Le JWT refresh est borné à la vie absolue de la session (SES-02) —
  // plus jamais un "30d" plein pot re-signé à chaque rotation.
  const refreshLifetimeSeconds = Math.ceil(
    remainingLifetimeMs(sessionCreatedAt, shouldRemember, loadSessionPolicy(), sessionCreatedAt) / 1000
  );
  const refreshToken = jwt.sign(
    { id: user.id, jti, rememberMe: shouldRemember, sca: sessionCreatedAt },
    process.env.REFRESH_TOKEN_SECRET as string,
    { expiresIn: refreshLifetimeSeconds }
  );

  if (delivery === "cookies") {
    setCookie(res, "access_token", accessToken);
    setCookie(res, "refresh_token", refreshToken, { rememberMe: shouldRemember });
  }
  return { jti, accessToken, refreshToken };
}

export const loginUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, rememberMe } = req.body as {
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };

    if (!email || !password) {
      return next(new ValidationError("Email and password are required!", { code: "MISSING_FIELDS" }));
    }

    const emailKey = normalizeEmail(String(email));
    // D78 — verrou anti-force-brute, AVANT tout : indexé par adresse (existante ou non), donc
    // indistinguable ; un compte verrouillé répond 429 sans révéler s'il existe.
    await assertLoginNotLocked(emailKey);

    const user = await prisma.user.findUnique({
      where: { emailNormalized: emailKey },
    });

    // ANO-API-18 — le refus coûte le même temps que le compte existe ou non : sans cela, une
    // adresse connue payait le hachage (≈ 168 ms) et une inconnue non (≈ 20 ms), ce qui
    // suffisait à énumérer les comptes en un appel malgré un corps identique.
    const isMatch = await comparePasswordConstantTime(String(password), user?.passwordHash);
    if (!user || !isMatch) {
      // D78 — on compte l'échec pour TOUTE adresse (verrou indistinguable). L'alerte au titulaire
      // n'est envoyée que si le compte existe (jamais d'email à une adresse inconnue).
      const outcome = await registerLoginFailure(emailKey);
      if (outcome.shouldAlert && user) {
        void sendAuthEmail(
          user.email,
          user.preferredLocale,
          getAuthEmails(user.preferredLocale).securityAlert({ scope: "login", attemptCount: outcome.attemptCount, lockSeconds: outcome.lockSeconds, supportEmail: "support@yamba.com" })
        ).catch(() => undefined);
      }
      if (outcome.locked) {
        return next(new RateLimitError("Too many attempts. Please try again later.", { type: "login", code: "TOO_MANY_ATTEMPTS", lockUntilSeconds: outcome.lockSeconds }));
      }
      return next(new AuthError("Invalid email or password", { code: "INVALID_CREDENTIALS" }));
    }
    // C-PR3 (D56 2A) — un compte suspendu ne se connecte pas ; le motif est dans l'email reçu.
    // ANO-ADM-07 — statut EFFECTIF : une suspension échue n'empêche plus la connexion.
    if (effectiveAccountStatus(user as SanctionState) === "SUSPENDED") return next(new AuthError("Account suspended", { code: "ACCOUNT_SUSPENDED" }));

    await clearLoginFailures(emailKey); // D78 — succès : le compteur repart de zéro
    const shouldRemember = Boolean(rememberMe);
    const loginMeta = sessionMetaOf(req);
    const delivery = resolveTokenDelivery(req.headers["x-token-delivery"]); // A201
    const { jti: loginJti, accessToken, refreshToken } = await issueSession(res, user, shouldRemember, loginMeta, delivery); // D65 2A
    // D78 — email de nouvelle connexion (nouvel appareil par défaut), en tâche de fond : aucune
    // latence sur la réponse, échec silencieux (SMTP, géo) sans casser la connexion.
    void notifyNewSignIn({
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
      locale: user.preferredLocale,
      device: loginMeta.device ?? describeUserAgent(undefined),
      ip: loginMeta.ip ?? null,
      currentJti: loginJti,
    }).catch(() => undefined);

    return res.status(200).json({
      message: "Login successful!",
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roles: user.roles,
      },
      // A201 — jetons dans le corps SEULEMENT sur opt-in explicite (mobile).
      ...(delivery === "body" ? { tokens: sessionTokensBody(accessToken, refreshToken) } : {}),
    });
  } catch (error) {
    return next(error);
  }
};

type RefreshPayload = {
  id: string;
  jti: string;
  rememberMe?: boolean;
  iat?: number;
  exp?: number;
};

export const refreshAuthTokens = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const cookieToken = req.cookies?.["refresh_token"];
    const headerToken = bearerTokenOf(req.headers.authorization);

    const token = cookieToken || headerToken;
    if (!token) return next(new AuthError("Unauthorized! No refresh token.", { code: "REFRESH_TOKEN_MISSING" }));

    let decoded: RefreshPayload;
    try {
      decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET as string) as RefreshPayload;
    } catch {
      clearAuthCookies(res);
      return next(new AuthError("Unauthorized! Invalid refresh token.", { code: "REFRESH_TOKEN_INVALID" }));
    }

    if (!decoded?.id || !decoded?.jti) {
      clearAuthCookies(res);
      return next(new AuthError("Unauthorized! Invalid refresh token payload.", { code: "REFRESH_TOKEN_INVALID" }));
    }

    const user = await prisma.user.findUnique({ where: { id: decoded.id } });
    if (!user) {
      clearAuthCookies(res);
      return next(new AuthError("Unauthorized! User not found.", { code: "USER_NOT_FOUND" }));
    }
    // ANO-ADM-09 — un compte suspendu ne renouvelle pas ses jetons (les sessions sont révoquées à la suspension ;
    // ceinture-bretelles pour une session ouverte entre-temps, par Google par exemple).
    if (effectiveAccountStatus(user as SanctionState) === "SUSPENDED") {
      clearAuthCookies(res);
      return next(new AuthError("Account suspended", { code: "ACCOUNT_SUSPENDED" }));
    }

    // D27 — lecture du record de session.
    // Clé absente = expirée (inactivité SES-01 / plafond SES-02) OU jti
    // réutilisé : indistinguables → message neutre.
    const session = await getRefreshSession(user.id, decoded.jti);
    if (session === null) {
      clearAuthCookies(res);
      return next(new AuthError("Unauthorized! Session expired or invalid. Please log in again.", { code: "SESSION_EXPIRED" }));
    }

    const shouldRemember =
      session === "legacy" ? Boolean(decoded.rememberMe) : session.rememberMe;

    // Legacy "1" (pré-D27) : accepter-et-migrer — createdAt réinitialisé
    // à now (fenêtre absolue repart une seule fois pour ces sessions).
    // Chemin à supprimer en PR de cleanup une fois les sessions
    // pré-déploiement toutes expirées (≤ 30 j après mise en prod).
    const sessionCreatedAt =
      session === "legacy" ? Date.now() : session.createdAt;

    // SES-02 — plafond absolu (ceinture-bretelles : le TTL Redis le
    // garantit déjà, mais on revérifie applicativement).
    const policy = loadSessionPolicy();
    if (isAbsoluteExpired(sessionCreatedAt, shouldRemember, policy, Date.now())) {
      await revokeRefreshJti(user.id, decoded.jti);
      clearAuthCookies(res);
      return next(new AuthError("Unauthorized! Session expired. Please log in again.", { code: "SESSION_EXPIRED" }));
    }

    await revokeRefreshJti(user.id, decoded.jti);

    // Rotation : nouveau jti, MÊME createdAt (c'est lui qui borne SES-02).
    const newJti = createRefreshJti();
    const ttlSet = await storeRefreshSession(
      user.id,
      newJti,
      shouldRemember,
      sessionCreatedAt,
      // D65 2A — la rotation garde l'appareil de la connexion, rafraîchit l'IP
      session === "legacy" ? sessionMetaOf(req) : { ip: req.ip ?? session.ip ?? null, userAgent: session.userAgent ?? null, device: session.device ?? null }
    );
    if (ttlSet <= 0) {
      // La vie absolue s'est éteinte entre le check et l'écriture (course
      // improbable) : rien n'a été écrit, on refuse proprement.
      clearAuthCookies(res);
      return next(new AuthError("Unauthorized! Session expired. Please log in again.", { code: "SESSION_EXPIRED" }));
    }

    // ANO-API-07 — le nouveau jeton d'accès porte le nouveau `jti` (signé après lui).
    const newAccessToken = jwt.sign(
      { id: user.id, roles: user.roles, jti: newJti },
      process.env.ACCESS_TOKEN_SECRET as string,
      { expiresIn: ACCESS_TOKEN_TTL_SECONDS }
    );

    // JWT refresh borné à la vie absolue restante (plus jamais 30d plein pot).
    const refreshLifetimeSeconds = Math.ceil(
      remainingLifetimeMs(sessionCreatedAt, shouldRemember, policy, Date.now()) / 1000
    );
    const newRefreshToken = jwt.sign(
      { id: user.id, jti: newJti, rememberMe: shouldRemember, sca: sessionCreatedAt },
      process.env.REFRESH_TOKEN_SECRET as string,
      { expiresIn: refreshLifetimeSeconds }
    );

    // A201 — même opt-in qu'au login : un client mobile rafraîchit par Bearer
    // et reçoit la paire tournée dans le corps, sans qu'aucun cookie soit posé.
    const delivery = resolveTokenDelivery(req.headers["x-token-delivery"]);
    if (delivery === "cookies") {
      setCookie(res, "access_token", newAccessToken);
      setCookie(res, "refresh_token", newRefreshToken, { rememberMe: shouldRemember });
    }

    return res.status(200).json({
      success: true,
      ...(delivery === "body" ? { tokens: sessionTokensBody(newAccessToken, newRefreshToken) } : {}),
    });
  } catch (error) {
    return next(error);
  }
};

// ───────────────────────────────────────────────────────
// FORGOT PASSWORD
// ───────────────────────────────────────────────────────

/**
 * ANO-API-08 (recette API 08/09/2026, fiche API-AUTH-14, bloquante) — « mot de passe oublié »
 * répond volontairement la même chose que le compte existe ou non. Le corps était bien
 * identique… mais le compte EXISTANT payait l'aller-retour SMTP dans la requête : 95,7 ms de
 * médiane contre 18,8 ms, distributions disjointes. Un seul appel suffisait à savoir si une
 * adresse a un compte Yamba.
 *
 * La réponse ne doit donc dépendre de RIEN de ce qui suit : le travail (compteurs anti-abus et
 * envoi) part en arrière-plan et son issue — succès, verrou anti-abus, panne du fournisseur —
 * ne change ni le corps, ni le statut, ni le temps. C'est aussi ce qui referme une seconde
 * fuite plus discrète : un compte existant en cooldown recevait une erreur, un compte inconnu
 * un 200.
 */
export function envoyerSansRienReveler(travail: () => Promise<unknown>, contexte: string): void {
  void travail().catch((e) => {
    console.error(`[${contexte}] envoi silencieux échoué :`, e instanceof Error ? e.message : e);
  });
}

export const requestPasswordResetOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { email } = req.body as { email?: string };
    if (!email) return next(new ValidationError("Email is required!", { code: "MISSING_FIELDS" }));

    const emailKey = normalizeEmail(String(email));
    const user = await prisma.user.findUnique({ where: { emailNormalized: emailKey } });

    // Le travail part en arrière-plan : la réponse ne l'attend pas (ANO-API-08).
    if (user) {
      // R20 / D273 — la langue du COMPTE. Et pas seulement par correction : un
      // tiers qui demande une réinitialisation pour l'adresse d'autrui depuis un
      // appareil anglais ferait arriver un e-mail ANGLAIS chez un francophone —
      // la langue devient le signal que la demande vient d'ailleurs.
      const locale = langueDeLEnvoi(user, req.headers);
      envoyerSansRienReveler(async () => {
        await checkForgotPasswordOtpRestrictions(emailKey);
        await refuserSiTropDeDemandesMotDePasse(emailKey);
        await sendForgotPasswordOtp(user.firstName, emailKey, locale);
      }, "password/forgot");
    }

    return res.status(200).json({
      message: "If an account exists, an OTP has been sent to the email.",
      // **Rendu que le compte existe ou NON** : sinon la présence de ce champ
      // serait l'oracle que tout ce parcours s'applique à fermer (D157 1E).
      expiresAt: expirationDuCode(),
    });
  } catch (error) {
    return next(error);
  }
};

// 🆕 RESEND PASSWORD RESET OTP
// Permet de renvoyer un OTP au même email pendant le flow forgot.
// Réutilise rate limiting + exponential backoff existants.
export const resendPasswordResetOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { email } = req.body as { email?: string };
    if (!email) return next(new ValidationError("Email is required!", { code: "MISSING_FIELDS" }));

    const emailKey = normalizeEmail(String(email));
    const user = await prisma.user.findUnique({
      where: { emailNormalized: emailKey },
    });

    // Anti-énumération : même réponse, et même TEMPS de réponse, que le compte
    // existe ou non (ANO-API-08 — la même fuite valait ici).
    if (user) {
      // R20 / D273 — la langue du COMPTE. Et pas seulement par correction : un
      // tiers qui demande une réinitialisation pour l'adresse d'autrui depuis un
      // appareil anglais ferait arriver un e-mail ANGLAIS chez un francophone —
      // la langue devient le signal que la demande vient d'ailleurs.
      const locale = langueDeLEnvoi(user, req.headers);
      envoyerSansRienReveler(async () => {
        await checkForgotPasswordOtpRestrictions(emailKey);
        await refuserSiTropDeDemandesMotDePasse(emailKey);
        await sendForgotPasswordOtp(user.firstName, emailKey, locale);
      }, "password/resend");
    }

    return res.status(200).json({
      message: "If an account exists, a new OTP has been sent.",
      expiresAt: expirationDuCode(),
    });
  } catch (error) {
    return next(error);
  }
};

export const verifyPasswordResetOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { email, otp } = req.body as { email?: string; otp?: string };
    if (!email || !otp) {
      return next(new ValidationError("Email and OTP are required!", { code: "MISSING_FIELDS" }));
    }

    const emailKey = normalizeEmail(String(email));
    await verifyForgotPasswordOtpCode(emailKey, String(otp), langueDeLEnvoi(null, req.headers)); // R20 — message rendu à l'appelant

    const passwordResetToken = createPasswordResetToken();
    await storePasswordResetToken(passwordResetToken, emailKey);

    return res.status(200).json({
      message: "OTP verified. You can now reset your password.",
      passwordResetToken,
    });
  } catch (error) {
    return next(error);
  }
};

// ───────────────────────────────────────────────────────
// SESSION & PROFILE
// ───────────────────────────────────────────────────────

export const getMe = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    // ANO-API-06 — liste BLANCHE explicite (me-projection.ts) : la réponse ne suit plus
    // le modèle Prisma, un champ nouveau n'est renvoyé que si quelqu'un l'a décidé.
    const fullUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        ...ME_USER_SELECT,
        carrierPage: {
          select: {
            id: true,
            name: true,
            bio: true,
            phoneE164: true,
            onboardingStep: true,
            stripeOnboardingComplete: true,
            stripeChargesEnabled: true,
            primaryAddress: {
              select: {
                formattedAddress: true,
                placeId: true,
                lat: true,
                lng: true,
                streetLine1: true,
                city: true,
                region: true,
                postalCode: true,
                country: true,
                countryCode: true,
              },
            },
          },
        },
        avatar: { select: { url: true } },
      },
    });

    if (!fullUser) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    return res.status(200).json({
      success: true,
      // D147 — `themePreference` a été AJOUTÉ au modèle : il est absent des documents écrits
      // avant ce lot, donc `select` rend `undefined` et le champ DISPARAÎT du JSON. Un client
      // lirait alors « jamais réglé » sur un compte qui l'a réglé, et l'amorçage d'un appareil
      // neuf serait muet. On normalise donc en sortie, en plus de combler la base avec
      // `repair-absent-scalars.ts` : la base se répare une fois, le chemin de lecture protège
      // toujours — y compris un document restauré d'une sauvegarde antérieure.
      user: { ...fullUser, themePreference: resolveThemePreference(fullUser.themePreference) },
      roles: req.roles ?? fullUser.roles ?? [],
    });
  } catch (error) {
    return next(error);
  }
};

export const logoutUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // A201 — un client mobile n'a pas de cookie : sa déconnexion révoque la
    // session via le refresh porté en Bearer (même règle de révocation).
    const logoutToken = req.cookies?.["refresh_token"] ?? bearerTokenOf(req.headers.authorization);

    if (logoutToken) {
      try {
        const decoded = jwt.verify(
          logoutToken,
          process.env.REFRESH_TOKEN_SECRET as string
        ) as RefreshPayload;

        if (decoded?.id && decoded?.jti) {
          await revokeRefreshJti(decoded.id, decoded.jti);
        }
      } catch {
        // Token invalide ou expiré
      }
    }

    clearAuthCookies(res);
    return res.status(200).json({ success: true, message: "Logged out successfully." });
  } catch (error) {
    return next(error);
  }
};

export const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { passwordResetToken, newPassword } = req.body as {
      passwordResetToken?: string;
      newPassword?: string;
    };

    if (!passwordResetToken || !newPassword) {
      return next(new ValidationError("passwordResetToken and newPassword are required!", { code: "MISSING_FIELDS" }));
    }

    const emailKey = await consumePasswordResetToken(String(passwordResetToken));

    const user = await prisma.user.findUnique({ where: { emailNormalized: emailKey } });
    if (!user) return next(new ValidationError("User not found!", { code: "USER_NOT_FOUND" }));

    validatePasswordStrength(String(newPassword), {
      firstName: user.firstName ?? "",
      lastName: user.lastName ?? "",
      email: user.emailNormalized,
    });

    const isSamePassword = await bcrypt.compare(String(newPassword), user.passwordHash ?? "");
    if (isSamePassword) {
      return next(new ValidationError("New password cannot be the same as the old password!", { code: "PASSWORD_UNCHANGED" }));
    }

    const passwordHash = await bcrypt.hash(String(newPassword), 10);

    // A195 — le refus « même mot de passe qu'avant » porte sur l'empreinte LUE : si le mot de passe change
    // entre la lecture et l'écriture (l'autre demande de réinitialisation du même membre, ou un changement
    // depuis le compte), l'écriture sans condition écrasait ce changement en silence. Conditionnée à
    // l'empreinte lue, elle ne peut plus écraser que ce qu'elle a vraiment vérifié. Pitfall Mongo : un
    // compte SANS mot de passe (connexion Google, D47) a un champ null ou ABSENT → les deux sont visés.
    const ancienne = user.passwordHash;
    const ecrit = await withWriteConflictRetry(() =>
      prisma.user.updateMany({
        where: ancienne === null ? { id: user.id, OR: [{ passwordHash: null }, { passwordHash: { isSet: false } }] } : { id: user.id, passwordHash: ancienne },
        data: { passwordHash },
      })
    );
    if (ecrit.count !== 1) {
      return next(
        new ConflictError("This password was just changed. Please start the reset again.", {
          type: "password",
          code: "PASSWORD_STATE_CHANGED",
        })
      );
    }

    // R20 — la langue du COMPTE dont le mot de passe vient de changer.
    const resetLocale = langueDeLEnvoi(user, req.headers);
    await sendPasswordChangedEmail(user.firstName, emailKey, resetLocale, {
      changedAt: new Date().toLocaleString(resetLocale === "en" ? "en-US" : "fr-FR"),
      ip: req.ip,
      userAgent: req.headers["user-agent"] as string,
    });

    return res.status(200).json({ message: "Password reset successfully!" });
  } catch (error) {
    return next(error);
  }
};

// ───────────────────────────────────────────────────────
// D44 — langue préférée (emails + interface)
// ───────────────────────────────────────────────────────

/**
 * PATCH /auth/me/locale — body { locale: "fr" | "en" | … }
 * Appelé par le header quand un utilisateur CONNECTÉ bascule la langue :
 * la préférence est enregistrée immédiatement, sans écran de profil.
 */
export const updateMyLocale = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { locale } = (req.body ?? {}) as { locale?: unknown };
    if (!isSupportedLocale(locale)) {
      return next(
        new ValidationError("Unsupported locale.", {
          type: "locale",
          code: "LOCALE_UNSUPPORTED",
          field: "locale",
        })
      );
    }

    await prisma.user.update({
      where: { id: req.user.id },
      data: { preferredLocale: locale },
    });

    return res.status(200).json({ success: true, preferredLocale: locale });
  } catch (error) {
    return next(error);
  }
};

// ───────────────────────────────────────────────────────
// D47 — Connexion / inscription par Google
// ───────────────────────────────────────────────────────

const googleVerifier = buildGoogleTokenVerifier();
const facebookVerifier = buildFacebookTokenVerifier();
const appleVerifier = buildAppleTokenVerifier();

/**
 * POST /auth/google · /auth/facebook · /auth/apple (D47 · D144)
 * ------------------------------------------------------------
 * body { credential, rememberMe?, consent?: { termsVersion, privacyVersion }, firstName?, lastName? }
 * 200 { status: "LOGGED_IN", user, created, linked } (cookies posés)
 * 200 { status: "CONSENT_REQUIRED", profile } (rien créé : le front demande les CGU puis rejoue)
 * 401 <PROVIDER>_TOKEN_INVALID · 403 <PROVIDER>_EMAIL_UNVERIFIED · 503 <PROVIDER>_NOT_CONFIGURED
 *
 * **D144 — UN SEUL HANDLER, TROIS ROUTES.** Ce qui change d'un fournisseur à l'autre
 * tient dans deux choses : le vérificateur de jeton, et le fait qu'Apple n'envoie le nom
 * NULLE PART. Tout le reste — validation du corps, suspension, session, e-mail de
 * bienvenue, forme de la réponse — est identique, et le dupliquer trois fois aurait
 * produit trois chemins qui divergent au premier correctif (D105, D110).
 *
 * `firstName` / `lastName` ne servent QU'À APPLE : son jeton d'identité ne porte pas le
 * nom, et la feuille système ne le donne au client qu'à la **première** autorisation.
 * Les ignorer ferait des comptes Apple nommés « Yamba » à vie. Ils ne sont jamais
 * préférés au profil du fournisseur quand celui-ci en a un.
 */
function connexionTierce(provider: Fournisseur, verifier: TokenVerifier | null) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { credential, rememberMe, consent, firstName, lastName } = (req.body ?? {}) as {
        credential?: string;
        rememberMe?: boolean;
        consent?: { termsVersion?: string; privacyVersion?: string };
        firstName?: string;
        lastName?: string;
      };
      if (!credential || typeof credential !== "string") {
        return next(new ValidationError(`credential (${provider} token) is required.`, { code: "MISSING_FIELDS" }));
      }

      const result = await socialSignIn(
        provider,
        {
          verify: verifier,
          prisma,
          generatePublicSlug: generateUniquePublicSlug,
          recordConsents: recordRegistrationConsents,
          normalizeEmail,
        },
        {
          idToken: credential,
          consent:
            consent?.termsVersion && consent?.privacyVersion
              ? { termsVersion: String(consent.termsVersion), privacyVersion: String(consent.privacyVersion) }
              : undefined,
          nomDeSecours:
            typeof firstName === "string" || typeof lastName === "string"
              ? { firstName: typeof firstName === "string" ? firstName : undefined, lastName: typeof lastName === "string" ? lastName : undefined }
              : undefined,
          // R20 — connexion TIERCE : le compte peut ne pas exister encore (il est
          // créé ici), donc l'en-tête est la seule source à l'entrée. C'est
          // `socialSignIn` qui doit préférer `preferredLocale` pour l'alerte
          // envoyée à un compte EXISTANT — voir la fiche de R20.
          locale: langueDeLEnvoi(null, req.headers),
          ip: getClientIp(req),
          userAgent: typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : undefined,
        }
      );

      if (result.status === "CONSENT_REQUIRED") {
        return res.status(200).json(result);
      }

      // ANO-ADM-09 — une connexion tierce ne vérifiait pas la suspension : elle ouvrait une session
      // aussitôt refusée par chaque appel. Même refus que la connexion par mot de passe.
      if (effectiveAccountStatus(result.user as SanctionState) === "SUSPENDED") return next(new AuthError("Account suspended", { code: "ACCOUNT_SUSPENDED" }));
      await issueSession(res, result.user, Boolean(rememberMe), sessionMetaOf(req)); // D65 2A

      if (result.created) {
        sendAccountCreatedEmail(result.user.firstName, result.user.email, result.user.preferredLocale, {
          loginUrl: process.env.USER_APP_URL ? `${process.env.USER_APP_URL}/login` : undefined,
          supportEmail: "support@yamba.com",
        }).catch((err) => console.error("Welcome email failed:", err));
      }

      return res.status(200).json({
        status: "LOGGED_IN",
        created: result.created,
        linked: result.linked,
        user: {
          id: result.user.id,
          email: result.user.email,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
          roles: result.user.roles,
        },
      });
    } catch (error) {
      return next(error);
    }
  };
}

export const googleSignIn = connexionTierce("GOOGLE", googleVerifier);
export const facebookSignIn = connexionTierce("FACEBOOK", facebookVerifier);
export const appleSignIn = connexionTierce("APPLE", appleVerifier);
