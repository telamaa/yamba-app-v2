/**
 * webauthn.controller.ts — les six portes des clés d'accès (lot 1 ①, D153)
 * ========================================================================
 * GET    /auth/me/passkeys
 * POST   /auth/me/passkeys/registration/options   (sudo)
 * POST   /auth/me/passkeys/registration/verify    (sudo)
 * PATCH  /auth/me/passkeys/:id
 * DELETE /auth/me/passkeys/:id                    (sudo)
 * POST   /auth/passkeys/authentication/options    (public)
 * POST   /auth/passkeys/authentication/verify     (public — ouvre une session)
 *
 * **Pourquoi `requireSudo` sur l'enregistrement ET la révocation, pas sur la
 * lecture** : ajouter ou retirer un moyen de se connecter est aussi sensible
 * qu'un changement de mot de passe (D65 en liste littéralement les gestes).
 * Lire la liste de ses propres clés ne change rien et ne révèle rien qu'un
 * membre connecté ne sache déjà — exiger sudo pour l'AFFICHER rendrait la page
 * Sécurité inouvrable sans code e-mail, pour rien.
 *
 * **Et pourquoi AUCUN e-mail « nouvelle clé enregistrée »** : la fenêtre sudo
 * vient d'être ouverte par un code reçu PAR E-MAIL, quinze minutes plus tôt au
 * maximum. Le membre a donc déjà la preuve dans sa boîte. *Un deuxième e-mail
 * qui n'apporte aucune information nouvelle apprend aux membres à les ignorer.*
 */
import type { NextFunction, Request, Response } from "express";
import prisma from "@packages/libs/prisma";
import redis from "@packages/libs/redis";
import { AuthError, ConflictError, NotFoundError, ValidationError } from "@packages/error-handler";
import type { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";
import { effectiveAccountStatus, type SanctionState } from "@packages/middleware/account-status";
import { requireSudo } from "../utils/sudo";
import { describeUserAgent } from "../utils/session-device";
import { notifyNewSignIn } from "../utils/notify-sign-in";
import { resolveTokenDelivery, sessionTokensBody } from "../utils/token-delivery";
import { issueSession, sessionMetaOf } from "./auth.controller";
import { resoudreLHote } from "../lib/webauthn.rules";
import {
  ErreurWebAuthn,
  listerLesClefs,
  optionsDAuthentification,
  optionsDEnregistrement,
  renommerUneClef,
  revoquerUneClef,
  verifierLAuthentification,
  verifierLEnregistrement,
  type DepsWebAuthn,
  type MagasinDeDefis,
} from "../services/webauthn.service";

/** Le nom que l'appareil affichera à côté de la clé, dans SA propre liste. */
const RP_NAME = "Yamba";

/**
 * **Résolu UNE fois, au chargement du module.** L'hôte d'une clé d'accès ne
 * change pas en cours d'exécution, et le relire à chaque requête inviterait à
 * le lire ailleurs aussi — la dette nommée par D137 5A (onze lectures de
 * `USER_APP_URL`). Ici : **une**, et elle passe par la règle pure.
 */
const HOTE = resoudreLHote({ raw: process.env.USER_APP_URL, nodeEnv: process.env.NODE_ENV });

function deps(): DepsWebAuthn {
  if (!HOTE) {
    // A220 — refuser franchement vaut mieux que signer une clé pour un domaine
    // que personne ne retrouvera. Le code atteint le client (A146) : le front
    // masque la rangée au lieu de proposer un réglage qui échouera.
    throw new ConflictError("Passkeys are not configured on this environment.", { code: "PASSKEYS_UNAVAILABLE" });
  }
  return {
    clefs: prisma.webAuthnCredential as unknown as DepsWebAuthn["clefs"],
    defis: redis as unknown as MagasinDeDefis,
    hote: HOTE,
    rpName: RP_NAME,
  };
}

/** Traduit un refus nommé du service en HTTP. Le service ne connaît aucun statut. */
function traduire(e: unknown): unknown {
  if (!(e instanceof ErreurWebAuthn)) return e;
  switch (e.code) {
    case "CHALLENGE_EXPIRED":
      return new ValidationError("The passkey challenge has expired. Start again.", { code: e.code });
    case "PASSKEY_UNKNOWN":
      // 404 et non 403 : un 403 confirmerait que la clé existe chez un autre
      // membre (sémantique 403/404 du dépôt).
      return new NotFoundError("Passkey not found.", { code: e.code });
    case "PASSKEY_ALREADY_REGISTERED":
      return new ConflictError("This device already holds a passkey for this account.", { code: e.code });
    case "PASSKEY_COUNTER_REGRESSION":
    case "PASSKEY_VERIFICATION_FAILED":
      return new AuthError("Passkey verification failed.", { code: e.code });
  }
}

/* ══ Lire, renommer, révoquer ════════════════════════════════════════════ */

export const listMyPasskeys = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    return res.status(200).json({ items: await listerLesClefs(deps(), req.user.id) });
  } catch (e) {
    return next(traduire(e));
  }
};

export const renameMyPasskey = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    const { name } = req.body as { name?: unknown };
    if (typeof name !== "string" || !name.trim()) {
      return next(new ValidationError("A passkey name is required.", { code: "MISSING_FIELDS" }));
    }
    return res.status(200).json({ passkey: await renommerUneClef(deps(), req.user.id, String(req.params.id), name) });
  } catch (e) {
    return next(traduire(e));
  }
};

export const revokeMyPasskey = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    await requireSudo(req);
    const { plusAucuneClef } = await revoquerUneClef(deps(), req.user.id, String(req.params.id));
    // `noPasskeyLeft` n'est PAS un refus : c'est une information. Retirer sa
    // dernière clé est permis — le mot de passe et le code e-mail restent
    // ouverts. Le front le DIT, il ne l'empêche pas.
    return res.status(200).json({ revoked: true, noPasskeyLeft: plusAucuneClef });
  } catch (e) {
    return next(traduire(e));
  }
};

/* ══ Enregistrer ═════════════════════════════════════════════════════════ */

export const startPasskeyRegistration = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    await requireSudo(req);
    const membre = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!membre || membre.isDeleted) return next(new AuthError("Unauthorized", { code: "USER_NOT_FOUND" }));
    const options = await optionsDEnregistrement(deps(), {
      id: membre.id,
      email: membre.email,
      firstName: membre.firstName,
      lastName: membre.lastName,
    });
    return res.status(200).json({ options });
  } catch (e) {
    return next(traduire(e));
  }
};

export const finishPasskeyRegistration = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    await requireSudo(req);
    const { response, name } = req.body as { response?: unknown; name?: unknown };
    if (!response || typeof response !== "object") {
      return next(new ValidationError("The passkey response is required.", { code: "MISSING_FIELDS" }));
    }
    const { clef } = await verifierLEnregistrement(
      deps(),
      { id: req.user.id },
      {
        response: response as Parameters<typeof verifierLEnregistrement>[2]["response"],
        name: typeof name === "string" ? name : null,
        // **Le nom par défaut décrit l'APPAREIL, jamais la clé** : « Chrome ·
        // macOS » se reconnaît, un AAGUID non (D83).
        nomParDefaut: describeUserAgent(req.headers["user-agent"] as string | undefined),
      }
    );
    return res.status(201).json({ passkey: clef });
  } catch (e) {
    return next(traduire(e));
  }
};

/* ══ Se connecter ════════════════════════════════════════════════════════ */

export const startPasskeyAuthentication = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { ceremonyId, options } = await optionsDAuthentification(deps());
    return res.status(200).json({ ceremonyId, options });
  } catch (e) {
    return next(traduire(e));
  }
};

export const finishPasskeyAuthentication = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { ceremonyId, response, rememberMe } = req.body as { ceremonyId?: unknown; response?: unknown; rememberMe?: unknown };
    if (typeof ceremonyId !== "string" || !response || typeof response !== "object") {
      return next(new ValidationError("The ceremony id and the passkey response are required.", { code: "MISSING_FIELDS" }));
    }

    const { userId } = await verifierLAuthentification(deps(), {
      ceremonyId,
      response: response as Parameters<typeof verifierLAuthentification>[1]["response"],
    });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    // Une clé dont le compte a disparu ne doit rien apprendre de plus qu'une
    // signature fausse.
    if (!user || user.isDeleted) return next(new AuthError("Passkey verification failed.", { code: "PASSKEY_VERIFICATION_FAILED" }));
    // ANO-ADM-09 — même refus que le mot de passe et que la connexion tierce :
    // une clé d'accès n'est pas une porte de service.
    if (effectiveAccountStatus(user as SanctionState) === "SUSPENDED") return next(new AuthError("Account suspended", { code: "ACCOUNT_SUSPENDED" }));

    const meta = sessionMetaOf(req);
    const delivery = resolveTokenDelivery(req.headers["x-token-delivery"]); // A201
    const { jti, accessToken, refreshToken } = await issueSession(res, user, Boolean(rememberMe), meta, delivery);

    // D78 — une connexion est une connexion : le titulaire est prévenu d'un
    // appareil inconnu, quel que soit le moyen employé pour entrer.
    void notifyNewSignIn({
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
      locale: user.preferredLocale,
      device: meta.device ?? describeUserAgent(undefined),
      ip: meta.ip ?? null,
      currentJti: jti,
    }).catch(() => undefined);

    return res.status(200).json({
      message: "Login successful!",
      user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName, roles: user.roles },
      ...(delivery === "body" ? { tokens: sessionTokensBody(accessToken, refreshToken) } : {}),
    });
  } catch (e) {
    return next(traduire(e));
  }
};
