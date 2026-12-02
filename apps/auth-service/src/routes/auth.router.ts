import express, { Router } from "express";
import { eraseMyAccount, exportMyData, getMyErasureBlockers, requestSudoCode, updateMyPreferences } from "../controller/privacy.controller"; // C-PR8b (D63)
import { changeMyPassword, confirmEmailChange, getSudoStatus, listMySessions, requestEmailChange, revokeMyAllSessions, revokeMyOtherSessions, revokeMySession, verifySudo } from "../controller/account.controller"; // D65
import { deleteMyAvatar, getMyProfile, setMyAvatar, updateMyProfile } from "../controller/profile.controller"; // D67
import { makeReportController } from "../controller/report.controller"; // D68
import {
  finishPasskeyAuthentication,
  finishPasskeyRegistration,
  listMyPasskeys,
  renameMyPasskey,
  revokeMyPasskey,
  startPasskeyAuthentication,
  startPasskeyRegistration,
} from "../controller/webauthn.controller"; // D153, lot 1 ①
import {
  cancelRegistration,
  getMe,
  appleSignIn,
  facebookSignIn,
  googleSignIn,
  loginUser,
  logoutUser,
  refreshAuthTokens,
  registerUser,
  requestPasswordResetOtp,
  resendPasswordResetOtp,
  resendRegistrationOtp,
  resetPassword,
  verifyPasswordResetOtp,
  verifyRegistrationOtp,
  updateMyLocale,
} from "../controller/auth.controller";
import isAuthenticated from "@packages/middleware/isAuthenticated";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { requestLoginCode, resendLoginCode, verifyLoginCode } from "../controller/auth-login-code.controller"; // D158
import { LOGIN_CODE_IP_MAX_PER_WINDOW, LOGIN_CODE_WINDOW_SECONDS } from "../utils/login-code-policy";
import { ipDuClient } from "../utils/ip-du-client";
import { RateLimitError } from "@packages/error-handler";

const router: Router = express.Router();

/**
 * D158 1F — LE SEUL GARDE-FOU RÉSEAU DE CE PARCOURS, ET IL MANQUAIT.
 *
 * Mesuré avant d'écrire : `captcha|turnstile|hcaptcha` ne rend **aucun** fichier dans ce
 * dépôt, et le seul plafond réseau est celui du gateway (100 requêtes / 15 min par IP
 * anonyme, A147) — trop large pour une route dont chaque appel envoie un e-mail.
 *
 * **Pourquoi pas un captcha** : ce serait un service tiers à créer, à payer et à charger
 * chez le visiteur, contre un abus dont le coût réel (l'e-mail) est déjà borné par adresse
 * à cinq par heure. *On ferme le trou qui existe avant d'ajouter une dépendance contre
 * celui qu'on imagine.*
 *
 * **La clé est l'IP DU CLIENT, pas `req.ip`** : derrière le gateway, `req.ip` vaut
 * `127.0.0.1` pour tout le monde — un limiteur « par IP » monté là-dessus serait un
 * limiteur GLOBAL, qui refuserait le vingt-et-unième visiteur de l'heure à cause des vingt
 * premiers. L'en-tête `x-client-ip` est posé par le gateway, qui ÉCRASE ce qu'un client
 * aurait mis (D80, étendu au catch-all par ce lot) : elle est donc infalsifiable à travers
 * nous. `ipKeyGenerator` regroupe les adresses IPv6 par sous-réseau — sans lui, un seul
 * abonné disposant d'un /64 aurait autant de seaux qu'il veut d'adresses.
 *
 * Le refus passe par `RateLimitError`, donc par le middleware d'erreur du dépôt : même
 * forme, même `details.code`, même capture Sentry qu'ailleurs. *Un middleware qui écrit sa
 * propre réponse crée une deuxième forme d'erreur à comprendre côté client* (ANO-API-05).
 */
const limiteDemandesDeCodeParIp = rateLimit({
  windowMs: LOGIN_CODE_WINDOW_SECONDS * 1000,
  limit: LOGIN_CODE_IP_MAX_PER_WINDOW,
  keyGenerator: (req) => {
    const ip = ipDuClient(req);
    // Aucune IP lisible : un seul seau partagé, avec le MÊME plafond. Jamais une chaîne
    // vide dispersée en clés distinctes, jamais un passe-droit.
    return ip ? ipKeyGenerator(ip) : "ip-inconnue";
  },
  standardHeaders: true,
  validate: false,
  handler: (_req, _res, next) =>
    next(
      new RateLimitError("Too many sign-in code requests from this network. Please try again later.", {
        type: "login_code",
        code: "TOO_MANY_REQUESTS_FROM_IP",
      })
    ),
});

// ─── Inscription ───────────────────────────────────────
router.post("/auth/register", registerUser);
router.post("/auth/register/verify", verifyRegistrationOtp);
router.post("/auth/register/resend", resendRegistrationOtp);
router.post("/auth/register/cancel", cancelRegistration); // 🆕

// ─── Authentification ──────────────────────────────────
router.post("/auth/login", loginUser);
router.post("/auth/google", googleSignIn); // D47
// D144 — mêmes quatre étapes, vérificateurs différents. Une route par fournisseur
// plutôt qu'un paramètre d'URL : un fournisseur inconnu doit rendre 404, pas 503.
router.post("/auth/facebook", facebookSignIn); // D144
router.post("/auth/apple", appleSignIn); // D144 — exigé par la règle 4.8 de l'App Store
router.post("/auth/refresh", refreshAuthTokens);
router.post("/auth/logout", logoutUser);
router.get("/auth/me", isAuthenticated, getMe);
router.patch("/auth/me/locale", isAuthenticated, updateMyLocale); // D44
// C-PR8b (D63) — droits sur les données : sudo par code email, export, effacement, préférences
router.post("/auth/me/sudo/request", isAuthenticated, requestSudoCode);
router.post("/auth/me/data-export", isAuthenticated, exportMyData);
router.get("/auth/me/erasure/blockers", isAuthenticated, getMyErasureBlockers);
router.post("/auth/me/erasure", isAuthenticated, eraseMyAccount);
router.patch("/auth/me/preferences", isAuthenticated, updateMyPreferences);
// D65 — sudo à fenêtre, sessions, identifiants
router.post("/auth/me/sudo/verify", isAuthenticated, verifySudo);
router.get("/auth/me/sudo", isAuthenticated, getSudoStatus);
router.get("/auth/me/sessions", isAuthenticated, listMySessions);
router.delete("/auth/me/sessions", isAuthenticated, revokeMyOtherSessions);
router.delete("/auth/me/sessions/all", isAuthenticated, revokeMyAllSessions); // D78 — avant :jti (sinon « all » y tombe)
router.delete("/auth/me/sessions/:jti", isAuthenticated, revokeMySession);
router.post("/auth/me/password", isAuthenticated, changeMyPassword);
router.post("/auth/me/email/request", isAuthenticated, requestEmailChange);
router.post("/auth/me/email/confirm", isAuthenticated, confirmEmailChange);
// D153 — clés d'accès (WebAuthn). **L'ordre compte** : les deux routes
// `registration/...` sont littérales, donc aucune ne tombe dans `/:id` — mais
// elles sont écrites AVANT par précaution, comme `sessions/all` l'exige déjà
// au-dessus (D78). Enregistrer et révoquer passent par la fenêtre sudo
// (`requireSudo` dans le contrôleur) ; LIRE sa propre liste, non.
router.get("/auth/me/passkeys", isAuthenticated, listMyPasskeys);
router.post("/auth/me/passkeys/registration/options", isAuthenticated, startPasskeyRegistration);
router.post("/auth/me/passkeys/registration/verify", isAuthenticated, finishPasskeyRegistration);
router.patch("/auth/me/passkeys/:id", isAuthenticated, renameMyPasskey);
router.delete("/auth/me/passkeys/:id", isAuthenticated, revokeMyPasskey);
// Connexion par clé d'accès : PUBLIQUE par nature — c'est une porte d'entrée.
// Aucune adresse n'est demandée (voir `optionsDAuthentification`).
router.post("/auth/passkeys/authentication/options", startPasskeyAuthentication);
router.post("/auth/passkeys/authentication/verify", finishPasskeyAuthentication);
// D67 — profil éditable
router.get("/auth/me/profile", isAuthenticated, getMyProfile);
router.patch("/auth/me/profile", isAuthenticated, updateMyProfile);
router.post("/auth/me/avatar", isAuthenticated, setMyAvatar);
router.delete("/auth/me/avatar", isAuthenticated, deleteMyAvatar);
// D68 — signaler un trajet ou un membre (un seul endpoint, SIG-02)
const reports = makeReportController();
router.post("/reports", isAuthenticated, reports.createReport);

// ─── Connexion par code e-mail (D158) ──────────────────
// Le limiteur par IP ne garde que les deux routes qui ENVOIENT un e-mail. `verify`
// n'envoie rien et son abus est déjà borné par adresse (cinq essais, puis le code est
// invalidé — `otp-policy.ts`).
router.post("/auth/login/code/request", limiteDemandesDeCodeParIp, requestLoginCode);
router.post("/auth/login/code/verify", verifyLoginCode);
router.post("/auth/login/code/resend", limiteDemandesDeCodeParIp, resendLoginCode);

// ─── Mot de passe oublié ───────────────────────────────
router.post("/auth/password/forgot", requestPasswordResetOtp);
router.post("/auth/password/verify", verifyPasswordResetOtp);
router.post("/auth/password/resend", resendPasswordResetOtp); // 🆕
router.post("/auth/password/reset", resetPassword);

export default router;
