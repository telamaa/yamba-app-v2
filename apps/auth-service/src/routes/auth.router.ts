import express, { Router } from "express";
import { eraseMyAccount, exportMyData, getMyErasureBlockers, requestSudoCode, updateMyPreferences } from "../controller/privacy.controller"; // C-PR8b (D63)
import { changeMyPassword, confirmEmailChange, getSudoStatus, listMySessions, requestEmailChange, revokeMyAllSessions, revokeMyOtherSessions, revokeMySession, verifySudo } from "../controller/account.controller"; // D65
import { deleteMyAvatar, getMyProfile, setMyAvatar, updateMyProfile } from "../controller/profile.controller"; // D67
import { makeReportController } from "../controller/report.controller"; // D68
import { makeBlockController } from "../controller/block.controller"; // D244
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
import { requestLoginCode, resendLoginCode, verifyLoginCode } from "../controller/auth-login-code.controller"; // D158
import { LOGIN_CODE_IP_MAX_PER_WINDOW, LOGIN_CODE_WINDOW_SECONDS } from "../utils/login-code-policy";
import { creerLimiteParIp } from "../utils/limite-par-ip";

const router: Router = express.Router();

/**
 * D158 1F — LE GARDE-FOU RÉSEAU DE CE PARCOURS, ET IL MANQUAIT.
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
 * La clé, le regroupement IPv6 et le passage par le middleware d'erreur vivent dans
 * `utils/limite-par-ip.ts` — **une seule fois**, parce que ce service a désormais deux
 * quotas par IP et qu'une règle recopiée est une règle qui divergera (leçon D110).
 */
const limiteDemandesDeCodeParIp = creerLimiteParIp({
  max: LOGIN_CODE_IP_MAX_PER_WINDOW,
  fenetreSecondes: LOGIN_CODE_WINDOW_SECONDS,
  type: "login_code",
  code: "TOO_MANY_REQUESTS_FROM_IP",
  message: "Too many sign-in code requests from this network. Please try again later.",
});

/**
 * D159 — POURQUOI `/auth/register` N'A **PAS** DE QUOTA PAR IP, ALORS QU'IL PORTE L'ORACLE
 * D'ÉNUMÉRATION LE MOINS CHER DU SERVICE.
 *
 * **Ce garde-fou a été écrit, mesuré, puis retiré.** Il comptait les refus `409` d'une même
 * IP (vingt par heure) en laissant passer les 200 et les 400 — donc, croyait-on, sans
 * jamais gêner un inscrit légitime. **La mesure sur la pile réelle dit l'inverse** : une
 * fois le compteur épuisé par vingt refus, `express-rate-limit` bloque TOUT ce qui vient de
 * cette IP, y compris l'inscription suivante, parfaitement légitime (mesuré : `429`).
 *
 * `skipSuccessfulRequests` signifie « ne pas COMPTER ce qui a réussi », pas « ne jamais
 * refuser ce qui réussirait » — et personne ne peut savoir ce qu'une requête aurait rendu
 * avant de la traiter.
 *
 * **Le mode de panne est donc : plus personne de ce réseau ne peut créer de compte pendant
 * une heure.** Sur le marché de Yamba, le NAT d'un opérateur mobile place des milliers
 * d'abonnés derrière une seule IPv4, et « cette adresse a déjà un compte » est une erreur
 * d'utilisateur ORDINAIRE — vingt par heure derrière un opérateur n'ont rien d'anormal.
 * *Un garde-fou dont la panne est « un opérateur entier ne peut plus s'inscrire » coûte
 * plus cher que la fuite qu'il ferme.*
 *
 * **Et il ne fermait rien** : mille adresses IP coûtent quelques euros, l'argument même qui
 * borne ce qu'un quota par IP peut prétendre (D159 1B).
 *
 * **Ce qui reste, et qui tient vraiment** : aucune route de Yamba n'envoie un e-mail à un
 * tiers sur demande (le quota ci-dessus, D158 1F), et aucune de ces routes ne dit si
 * l'adresse a un compte (D157 1E, D158 1B). L'énumération par `register`, elle, est un
 * NON-OBJECTIF écrit (D159 0C/1A), pas un oubli — et `limite-par-ip.spec.ts` interdit
 * qu'un quota revienne ici sans que la décision change d'abord.
 */

// ─── Inscription ───────────────────────────────────────
router.post("/auth/register", registerUser); // D159 — aucun quota ici, et la raison est ci-dessus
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

// D244 — « ne plus faire affaire avec cette personne » (BLO-01…05)
// Le signalement (au-dessus) et le blocage sont offerts côte à côte à l'écran
// mais ne sont PAS le même geste : le premier ouvre un dossier de modération,
// le second est privé, bilatéral, silencieux et réversible.
const blocks = makeBlockController();
router.post("/auth/me/blocks", isAuthenticated, blocks.create);
router.get("/auth/me/blocks", isAuthenticated, blocks.list);
router.delete("/auth/me/blocks/:slug", isAuthenticated, blocks.remove);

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
