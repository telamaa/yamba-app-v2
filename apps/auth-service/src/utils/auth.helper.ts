// auth.helper.ts
import { AppError, AuthError, RateLimitError, ValidationError } from "@packages/error-handler";
import { nomMisEnForme } from "@packages/noms";
import crypto from "node:crypto";
import redis from "@packages/libs/redis";
import { sendAuthEmail } from "../emails/send-auth-email";
import { getAuthEmails, type AuthEmail } from "../emails/auth-emails";
import { resolveLocale } from "@packages/api-contracts";
import { getOtpFailurePolicy, formatLockDuration } from "./otp-policy";
import {
  empreindreLeCode,
  empreintesEgales,
  expirationEnIso,
  resoudreLePoivre,
  tirerUnCode,
} from "./otp-empreinte"; // D157 — le code est un SECRET : condensat + temps constant
import { validatePasswordStrength } from "./password-rules";
import { collectRegistrationErrors } from "./registration-rules";

// Ré-exports : les contrôleurs continuent d'importer depuis auth.helper.
export { validatePasswordStrength };
export type {
  PasswordValidationContext,
  PasswordRuleCode,
  PasswordErrorDetails,
} from "./password-rules";
import {
  loadSessionPolicy,
  computeSessionTtlSeconds,
} from "./session-policy";

/** ---------- Constants ---------- */

// OTP lifecycle
const OTP_TTL_SECONDS = 600;                 // 10 min (était 5 min, aligné avec OTP 6 chiffres)
/** Durée affichée dans les emails OTP — TOUJOURS dérivée du TTL réel (recette 03/09 : « 5 minutes » en dur vs 10 réelles). */
export const OTP_TTL_MINUTES = OTP_TTL_SECONDS / 60;

/**
 * **L'EXPIRATION DU PROCHAIN CODE, SANS RIEN RÉVÉLER** (D157 1E).
 *
 * `sendOtpScoped` rend déjà `expiresAt` à ses appelants directs. Mais le
 * parcours « mot de passe oublié » envoie **en arrière-plan** pour que la
 * réponse parte en un temps constant que l'adresse existe ou non
 * (`envoyerSansRienReveler`, ANO-API-08) : il ne PEUT donc pas attendre la
 * valeur rendue par l'envoi.
 *
 * Cette fonction la calcule indépendamment, à partir du même TTL. **Et elle se
 * renvoie dans TOUS les cas, compte existant ou non** — sinon la présence même
 * d'`expiresAt` dans la réponse deviendrait l'oracle que le reste du parcours
 * s'applique à fermer. *Cette valeur énonce une POLITIQUE de durée, pas la
 * confirmation qu'un e-mail est parti.*
 */
export const expirationDuCode = (maintenantMs: number = Date.now()): string =>
  expirationEnIso(maintenantMs, OTP_TTL_SECONDS);
const OTP_COOLDOWN_SECONDS = 60;             // Entre 2 demandes d'OTP
const OTP_REQUEST_WINDOW_SECONDS = 3600;     // Fenêtre 1h pour rate limiting des resend
const OTP_SPAM_LOCK_SECONDS = 3600;          // Lock anti-spam 1h
const OTP_MAX_REQUESTS_PER_WINDOW = 6;       // Max 6 resend par heure

// Compteur d'échecs : durée 24h (matche le palier max)
const OTP_FAILED_COUNTER_TTL = 86400;

// Pending registration & verify token
// 30 min (était 15) : doit couvrir l'OTP (10 min) + au moins un renvoi, et le
// renvoi PROLONGE la fenêtre (refreshPendingRegistration) — recette 03/09.
const PENDING_REG_TTL_SECONDS = 1800;
const VERIFY_TOKEN_TTL_SECONDS = 900;

// Forgot password
const PASSWORD_RESET_TOKEN_TTL_SECONDS = 900;

// Refresh tokens — les TTL sont désormais calculés par session-policy.ts
// (D27 : min(fenêtre d'inactivité, vie absolue restante)).

/** ---------- Types ---------- */
export type GenderInput = "MALE" | "FEMALE" | "OTHER";

export type RegistrationInput = {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  termsAccepted?: boolean;
  termsVersion?: string;
  privacyVersion?: string;
};

export type ValidatedRegistrationData = {
  firstName: string;
  lastName: string;
  email: string;
  emailNormalized: string;
  password: string;
  termsVersion: string;
  privacyVersion: string;
};

export type CarrierOnboardingInput = {
  phone_number?: string;
  country?: string;
  shopName?: string;
};

export type ValidatedCarrierOnboardingData = {
  phone_number: string;
  country: string;
  shopName?: string;
};

export type PendingRegistration = {
  firstName: string;
  lastName: string;
  email: string;
  emailNormalized: string;
  passwordHash: string;
  termsVersion: string;
  privacyVersion: string;
  consentIp?: string;
  consentUserAgent?: string;
  consentLocale?: string;
  /** D44 — locale résolue à l'inscription (x-locale), copiée sur User.preferredLocale. */
  preferredLocale?: string;
};

/**
 * Les cinq parcours qui envoient un code. Le scope entre dans la CLÉ Redis **et** dans
 * l'empreinte du code (D157 1A) : un code tiré pour l'inscription ne peut donc pas être
 * rejoué pour ouvrir une session, même sur la même adresse à la même seconde.
 *
 * `login_code` est le cinquième (D158). Il ne s'appelle pas `login` **à dessein** : ce
 * nom-là désigne déjà le verrou du MOT DE PASSE (D78, `login-guard.ts`), qui bloque la
 * connexion entière. Celui-ci ne ferme qu'un chemin.
 */
type OtpScope = "register" | "forgot" | "sudo" | "email_change" | "login_code"; // sudo : D63 1A ; email_change : D65 4A (clé = NOUVELLE adresse) ; login_code : D158

/**
 * Type du contexte enrichi pour les erreurs OTP.
 * Transmis via le paramètre `details` de ValidationError (type « safe »,
 * exposé même en production par error-middleware).
 *
 * Le frontend construit SES messages (dans la langue de l'utilisateur) à
 * partir de `code`, `attemptsLeft` et `lockUntilSeconds` — jamais à partir
 * du `message` anglais de l'API.
 */
export type OtpErrorCode =
  | "OTP_INCORRECT"
  | "OTP_INVALIDATED"
  | "OTP_LOCKED"
  | "OTP_EXPIRED";

export type OtpErrorDetails = {
  type: "otp";
  code: OtpErrorCode;
  /** Essais restants avant le prochain palier (voir otp-policy.ts). */
  attemptsLeft?: number;
  locked: boolean;
  lockUntilSeconds?: number;
  /** Le code saisi ne sera plus jamais accepté : il faut en redemander un. */
  otpInvalidated?: boolean;
};

/**
 * **AUCUN CODE N'A PU PARTIR** — et donc aucun code n'existe.
 *
 * Ce refus n'appartient PAS à la famille ci-dessus : celle-là décrit une
 * SAISIE (essais restants, verrou, code invalidé), et ici rien n'a été saisi.
 * D'où une forme à elle, sans `locked` ni `attemptsLeft` — *un champ posé par
 * habitude affirme quelque chose que personne n'a vérifié*, et ce dépôt a déjà
 * payé deux fois un contrôle qui affichait une valeur qu'il n'appliquait pas
 * (D99 3C, D100).
 *
 * **503 et non 500** : la panne est chez le fournisseur d'e-mail, elle est
 * passagère, et *redemander tout de suite est la bonne conduite* — ce que le
 * code public permet enfin à l'écran de dire. Le garde-fou du front ne s'y
 * trompe pas : `api-client.ts` ne reconnaît la maintenance qu'au couple
 * « 503 **et** `code === "MAINTENANCE"` ».
 */
export const OTP_SEND_FAILED = "OTP_SEND_FAILED" as const;

export type OtpSendFailedDetails = { code: typeof OTP_SEND_FAILED };

/** ---------- Redis Keys ---------- */
const keys = {
  otp: (scope: OtpScope, emailKey: string) => `otp:${scope}:${emailKey}`,
  otpCooldown: (scope: OtpScope, emailKey: string) => `otp_cooldown:${scope}:${emailKey}`,
  otpSpamLock: (scope: OtpScope, emailKey: string) => `otp_spam_lock:${scope}:${emailKey}`,
  otpLock: (scope: OtpScope, emailKey: string) => `otp_lock:${scope}:${emailKey}`,
  otpAttempts: (scope: OtpScope, emailKey: string) => `otp_attempts:${scope}:${emailKey}`,
  otpRequestCount: (scope: OtpScope, emailKey: string) => `otp_request_count:${scope}:${emailKey}`,
  otpSecurityAlerted: (scope: OtpScope, emailKey: string) =>
    `otp_security_alerted:${scope}:${emailKey}`,

  pendingUser: (emailKey: string) => `pending_user:${emailKey}`,
  verifyToken: (token: string) => `verify_token:${token}`,

  passwordResetToken: (token: string) => `pwd_reset_token:${token}`,

  refreshJti: (userId: string) => `refresh_jti:${userId}`,
};

/** ---------- Utils ---------- */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** ---------- Validation ---------- */

export const validateRegistrationData = (
  data: RegistrationInput
): ValidatedRegistrationData => {
  /**
   * D172 — **le nom est mis en forme À L'ÉCRITURE, et c'est tout le lot.**
   * `.firstName` est lu 487 fois dans 196 fichiers : corriger la capitale à
   * l'affichage demanderait de toucher 487 sites et d'en oublier — les e-mails,
   * les reçus, les notifications ne passent par aucun composant. *Une donnée
   * correcte rend corrects les consommateurs qu'on n'a pas recensés.*
   *
   * `nomMisEnForme` ne met JAMAIS rien en minuscule : elle est non destructrice
   * par construction, donc il n'y a aucun nom à « ne pas écraser ».
   */
  const firstName = nomMisEnForme(data.firstName);
  const lastName = nomMisEnForme(data.lastName);
  const emailRaw = data.email?.trim();
  const password = data.password;
  const termsVersion = data.termsVersion?.trim();
  const privacyVersion = data.privacyVersion?.trim();

  // ANO-API-03 (recette API 08/09/2026, fiche API-GW-14) — la validation s'arrêtait au
  // PREMIER champ fautif et ne renvoyait qu'un message anglais : le front ne pouvait pas
  // afficher l'erreur sous chaque champ, alors que deal-service et message-service le font
  // déjà. Les champs sont donc TOUS examinés, et l'erreur porte un objet `errors`
  // { champ → code }, comme le PATCH de profil.
  const errors: Record<string, string> = collectRegistrationErrors(data);
  const emailNormalized = emailRaw ? normalizeEmail(emailRaw) : "";

  // Le mot de passe garde son erreur typée (`details.type: "password"` + code de règle) :
  // on la capture pour l'agréger sans rien perdre.
  let passwordError: ValidationError | null = null;
  if (password) {
    try {
      validatePasswordStrength(password, { firstName, lastName, email: emailNormalized });
    } catch (e) {
      passwordError = e as ValidationError;
      const d = passwordError.details as { code?: string } | undefined;
      errors.password = d?.code ?? "PASSWORD_WEAK";
    }
  }

  if (Object.keys(errors).length > 0) {
    // Un seul champ fautif, et c'est le mot de passe : on relaie SON erreur telle quelle,
    // pour que `details.type` et `details.code` restent au format que les clients lisent.
    if (passwordError && Object.keys(errors).length === 1) throw passwordError;
    throw new ValidationError("Some fields are invalid.", { errors });
  }

  return {
    firstName: firstName as string,
    lastName: lastName as string,
    email: emailRaw as string,
    emailNormalized,
    password: password as string,
    termsVersion: termsVersion as string,
    privacyVersion: privacyVersion as string,
  };
};

export const validateCarrierOnboardingData = (
  data: CarrierOnboardingInput
): ValidatedCarrierOnboardingData => {
  const phone_number = data.phone_number?.trim();
  const country = data.country?.trim();
  const shopName = data.shopName?.trim();

  if (!phone_number || !country) {
    throw new ValidationError("Missing required fields!", { code: "MISSING_FIELDS" });
  }

  if (country.length < 2) {
    throw new ValidationError("Invalid country!", { code: "INVALID_COUNTRY" });
  }

  return {
    phone_number,
    country,
    ...(shopName ? { shopName } : {}),
  };
};

/** ---------- OTP Core (scoped) ---------- */

const checkOtpRestrictionsScoped = async (scope: OtpScope, emailKey: string) => {
  // Lock actif (suite à des échecs répétés)
  const lockTtl = await redis.ttl(keys.otpLock(scope, emailKey));
  if (lockTtl > 0) {
    throw new RateLimitError(
      `Account temporarily locked. Try again in ${formatLockDuration(lockTtl)}.`,
      {
        type: "otp",
        code: "OTP_LOCKED",
        locked: true,
        lockUntilSeconds: lockTtl,
      } satisfies OtpErrorDetails
    );
  }

  // Lock anti-spam (trop de demandes de resend)
  if (await redis.get(keys.otpSpamLock(scope, emailKey))) {
    throw new ValidationError(
      "Too many OTP requests! Please wait 1 hour before requesting again.",
      { code: "OTP_TOO_MANY" }
    );
  }

  // Cooldown entre 2 envois
  if (await redis.get(keys.otpCooldown(scope, emailKey))) {
    throw new ValidationError("Please wait 1 minute before requesting a new OTP!", { code: "OTP_COOLDOWN" });
  }
};

/**
 * **Les quatre parcours soumis au quota PLAT** (six par heure, puis une heure de
 * verrou). `login_code` n'y est pas, et pas par oubli : une porte d'entrée se
 * tient avec un barème croissant, qui a sa propre règle pure
 * (`login-code-policy.ts`) et son propre état (`login-code.store.ts`). Un
 * compteur parallèle inutilisé serait un second état à maintenir pour rien.
 */
const SCOPES_A_QUOTA_PLAT: readonly OtpScope[] = ["register", "forgot", "sudo", "email_change"];

/**
 * **« Cette demande est-elle une de trop ? »** — et rien d'autre.
 *
 * Cette fonction s'appelait `trackOtpRequestsScoped` et faisait DEUX choses :
 * elle refusait la demande excédentaire *et* elle enregistrait la demande
 * courante. Appelée avant l'envoi (ses six appelants le faisaient tous), elle
 * consommait donc le quota d'un membre qui n'allait rien recevoir — et à la
 * sixième panne d'affilée elle lui posait **une heure de verrou** pour un
 * e-mail jamais parti. *Un compteur qui compte les tentatives punit la panne du
 * fournisseur à la place du fournisseur.*
 *
 * La séparation est celle que ce dépôt applique déjà ailleurs (CQS) : ici on
 * AFFIRME, l'enregistrement se fait après un envoi réussi, dans le moteur
 * (`sendOtpScoped`) — là où aucun appelant ne peut l'oublier. *Une règle qu'il
 * faut penser à appeler finit par n'être appelée que dans cinq cas sur six.*
 *
 * Elle écrit tout de même dans UN cas, et c'est assumé : poser le verrou
 * anti-spam EST le refus. Son nom pose la question, sa documentation annonce
 * l'écriture — comme `premierBlocageDeLaFenetre` (D158).
 */
const refuserSiTropDeDemandesScoped = async (scope: OtpScope, emailKey: string) => {
  const envois = Number.parseInt((await redis.get(keys.otpRequestCount(scope, emailKey))) || "0", 10);

  if (envois >= OTP_MAX_REQUESTS_PER_WINDOW - 1) {
    await redis.set(
      keys.otpSpamLock(scope, emailKey),
      "locked",
      "EX",
      OTP_SPAM_LOCK_SECONDS
    );
    throw new ValidationError(
      "Too many OTP requests. Please wait 1 hour before requesting again.",
      { code: "OTP_TOO_MANY" }
    );
  }
};

/**
 * **Un envoi RÉUSSI se compte** — appelé par `sendOtpScoped`, jamais par un
 * contrôleur. Le compteur mesure donc des codes PARTIS, pas des tentatives.
 */
const enregistrerUnEnvoiOtp = async (scope: OtpScope, emailKey: string) => {
  if (!SCOPES_A_QUOTA_PLAT.includes(scope)) return;
  const countKey = keys.otpRequestCount(scope, emailKey);
  const envois = Number.parseInt((await redis.get(countKey)) || "0", 10);
  await redis.set(countKey, String(envois + 1), "EX", OTP_REQUEST_WINDOW_SECONDS);
};

/**
 * Envoie un code et le range **EMPREINT** (D157).
 *
 * **L'ORDRE EST DÉLIBÉRÉ — ET IL NE SUFFIT PAS.** L'e-mail part avant
 * l'écriture, mais `sendAuthEmail` est *best-effort* : il ne jette JAMAIS, il
 * REND `false`. Pendant tout ce temps la valeur était ignorée, donc l'ordre
 * protégeait de l'exception et de rien d'autre : sur une panne du fournisseur,
 * Redis recevait quand même l'empreinte d'un code que personne n'avait reçu, le
 * cooldown de soixante secondes interdisait d'en redemander un, et le quota
 * horaire de la connexion par code était consommé chez l'appelant pour la même
 * raison. *Un ordre d'instructions ne protège que de ce qui INTERROMPT ; il ne
 * protège de rien quand l'échec se contente de répondre.*
 *
 * Donc **l'envoi décide** : il est lu, et un échec sort par une exception avant
 * la première écriture. Les trois parcours qui ne révèlent rien
 * (`envoyerSansRienReveler`) l'absorbent et journalisent — ce qui compte là
 * n'est pas le message rendu, c'est qu'aucune clé ne soit posée.
 *
 * Rend **`expiresAt` en ISO UTC** : c'est le serveur qui décide de l'expiration,
 * et les écrans comptent à partir de lui plutôt que depuis l'horloge de
 * l'appareil (D157 1E).
 */
const sendOtpScoped = async (
  scope: OtpScope,
  firstName: string,
  emailKey: string,
  locale: string | null | undefined
): Promise<{ expiresAt: string }> => {
  const otp = tirerUnCode(); // six chiffres, CSPRNG, sans zéro de tête
  const emails = getAuthEmails(locale);
  const params = { firstName, otp, expiresInMinutes: OTP_TTL_MINUTES };
  // Un scope ↔ un e-mail. La table remplace la cascade de ternaires : un scope ajouté
  // sans son e-mail ne compile plus (`Record<OtpScope, …>` est exhaustif), là où le
  // ternaire tombait silencieusement dans son dernier cas — « mot de passe oublié »
  // aurait été envoyé pour une demande de connexion.
  const parScope: Record<OtpScope, () => AuthEmail> = {
    register: () => emails.verifyEmail(params),
    forgot: () => emails.resetPassword(params),
    sudo: () => emails.sudoCode(params),
    email_change: () => emails.verifyNewEmail(params),
    login_code: () => emails.loginCode(params), // D158
  };
  const email = parScope[scope]();
  const parti = await sendAuthEmail(emailKey, locale, email);
  if (!parti) {
    // Rien n'a encore été écrit, et rien ne le sera : pas d'empreinte, pas de
    // cooldown, pas de quota consommé. Le membre peut redemander aussitôt.
    throw new AppError("Could not send the code. Please try again.", 503, true, {
      code: OTP_SEND_FAILED,
    } satisfies OtpSendFailedDetails);
  }

  // **Le code NU ne touche jamais Redis** : seule son empreinte, liée au scope
  // et à l'adresse, y entre (D157 1A/1B).
  const empreinte = empreindreLeCode({ scope, sujet: emailKey, code: otp, poivre: resoudreLePoivre() });
  await redis.set(keys.otp(scope, emailKey), empreinte, "EX", OTP_TTL_SECONDS);
  await redis.set(
    keys.otpCooldown(scope, emailKey),
    "true",
    "EX",
    OTP_COOLDOWN_SECONDS
  );
  // Le quota horaire compte des codes PARTIS. Ici, et pas chez l'appelant :
  // ses six appelants l'avaient tous placé AVANT l'envoi.
  await enregistrerUnEnvoiOtp(scope, emailKey);
  return { expiresAt: expirationEnIso(Date.now(), OTP_TTL_SECONDS) };
};

/**
 * Vérifie un OTP avec le barème par paliers de Yamba (otp-policy.ts) :
 *  - échecs 1 → 4 : essais restants annoncés, pas de verrou
 *  - 5e : code invalidé + 1 min · 10e : invalidé + 30 min + alerte · 15e+ : invalidé + 24 h
 *
 * Le compteur d'échecs persiste 24 h. Le renvoi ne remet PAS le compteur à zéro
 * (sécurité) — il fournit seulement un nouveau code.
 */
const verifyOtpScoped = async (
  scope: OtpScope,
  emailKey: string,
  otp: string,
  locale: string | null | undefined
) => {
  // 1. Vérifier si lock actif
  const existingLockTtl = await redis.ttl(keys.otpLock(scope, emailKey));
  if (existingLockTtl > 0) {
    throw new RateLimitError(
      `Account temporarily locked. Try again in ${formatLockDuration(existingLockTtl)}.`,
      {
        type: "otp",
        code: "OTP_LOCKED",
        locked: true,
        lockUntilSeconds: existingLockTtl,
      } satisfies OtpErrorDetails
    );
  }

  // 2. Récupérer l'EMPREINTE attendue (D157 — jamais le code)
  const storedOtp = await redis.get(keys.otp(scope, emailKey));
  if (!storedOtp) {
    throw new ValidationError("Code expired. Please request a new one.", {
      type: "otp",
      code: "OTP_EXPIRED",
      locked: false,
    } satisfies OtpErrorDetails);
  }

  // 3. Comparer — **à temps constant**, sur les empreintes. `===` sortait au
  //    premier caractère différent, ce qui mesure la longueur du préfixe commun.
  const candidat = empreindreLeCode({ scope, sujet: emailKey, code: otp, poivre: resoudreLePoivre() });
  if (empreintesEgales(storedOtp, candidat)) {
    // Succès : on nettoie tout
    await redis.del(
      keys.otp(scope, emailKey),
      keys.otpAttempts(scope, emailKey),
      keys.otpSecurityAlerted(scope, emailKey)
    );
    return;
  }

  // 4. Échec : incrémenter le compteur cumulé (TTL 24h, jamais remis à zéro par un renvoi)
  const attemptsKey = keys.otpAttempts(scope, emailKey);
  const previousAttempts = Number.parseInt((await redis.get(attemptsKey)) || "0", 10);
  const currentAttempt = previousAttempts + 1;

  await redis.set(attemptsKey, String(currentAttempt), "EX", OTP_FAILED_COUNTER_TTL);

  // 5. Politique du palier (otp-policy.ts) : verrou ? code invalidé ? alerte ?
  const policy = getOtpFailurePolicy(currentAttempt);

  if (policy.invalidateOtp) {
    // Le code courant ne sera plus jamais accepté : brute-force impossible
    // au-delà de 5 essais sur un même code. L'utilisateur en redemande un
    // (cooldown 60 s) une fois le verrou levé.
    await redis.del(keys.otp(scope, emailKey));
  }

  if (policy.lockSeconds > 0) {
    await redis.set(keys.otpLock(scope, emailKey), "locked", "EX", policy.lockSeconds);

    if (policy.securityAlert) {
      await maybeSendSecurityAlert(scope, emailKey, locale, currentAttempt, policy.lockSeconds);
    }

    throw new RateLimitError(
      `Incorrect code. This code is no longer valid — request a new one in ${formatLockDuration(policy.lockSeconds)}.`,
      {
        type: "otp",
        code: "OTP_INVALIDATED",
        locked: true,
        lockUntilSeconds: policy.lockSeconds,
        otpInvalidated: true,
        attemptsLeft: 0,
      } satisfies OtpErrorDetails
    );
  }

  // 6. Pas de palier atteint : informer du nombre d'essais restants
  throw new AuthError(
    `Incorrect code. ${policy.attemptsLeft} attempt(s) left before this code is invalidated.`,
    {
      type: "otp",
      code: "OTP_INCORRECT",
      attemptsLeft: policy.attemptsLeft,
      locked: false,
    } satisfies OtpErrorDetails
  );
};

/**
 * Envoie un email d'alerte sécurité à partir du 10e échec OTP (palier 2, A50).
 * Une seule alerte par session de tentatives (pour ne pas spammer).
 */
async function maybeSendSecurityAlert(
  scope: OtpScope,
  emailKey: string,
  locale: string | null | undefined,
  attemptCount: number,
  lockSeconds: number
) {
  const alertedKey = keys.otpSecurityAlerted(scope, emailKey);
  const alreadySent = await redis.get(alertedKey);
  if (alreadySent) return;

  await redis.set(alertedKey, "1", "EX", OTP_FAILED_COUNTER_TTL);

  await sendAuthEmail(
    emailKey,
    locale,
    getAuthEmails(locale).securityAlert({
      scope,
      attemptCount,
      lockSeconds,
      supportEmail: "support@yamba.com",
    })
  );
}

// ─── Exports backward-compatible ──────────────────────────
export const checkOtpRestrictions = async (emailKey: string) =>
  checkOtpRestrictionsScoped("register", emailKey);

export const refuserSiTropDeDemandesInscription = async (emailKey: string) =>
  refuserSiTropDeDemandesScoped("register", emailKey);

export const sendOtp = async (
  firstName: string,
  emailKey: string,
  locale: string | null | undefined
) => sendOtpScoped("register", firstName, emailKey, locale);

export const verifyOtp = async (
  emailKey: string,
  otp: string,
  locale: string | null | undefined
) => verifyOtpScoped("register", emailKey, otp, locale);

export const checkForgotPasswordOtpRestrictions = async (emailKey: string) =>
  checkOtpRestrictionsScoped("forgot", emailKey);

export const refuserSiTropDeDemandesMotDePasse = async (emailKey: string) =>
  refuserSiTropDeDemandesScoped("forgot", emailKey);

export const sendForgotPasswordOtp = async (
  firstName: string,
  emailKey: string,
  locale: string | null | undefined
) => sendOtpScoped("forgot", firstName, emailKey, locale);

export const verifyForgotPasswordOtpCode = async (
  emailKey: string,
  otp: string,
  locale: string | null | undefined
) => verifyOtpScoped("forgot", emailKey, otp, locale);

/** ---------- Sudo (C-PR8b, D63 1A) : export / effacement — mêmes paliers que l'OTP ---------- */
export const checkSudoOtpRestrictions = async (emailKey: string) => checkOtpRestrictionsScoped("sudo", emailKey);
export const refuserSiTropDeDemandesSudo = async (emailKey: string) => refuserSiTropDeDemandesScoped("sudo", emailKey);
export const sendSudoOtp = async (firstName: string, emailKey: string, locale: string | null | undefined) => sendOtpScoped("sudo", firstName, emailKey, locale);
export const verifySudoOtp = async (emailKey: string, otp: string, locale: string | null | undefined) => verifyOtpScoped("sudo", emailKey, otp, locale);

// ─── D158 — connexion par code e-mail (cinquième parcours) ─────────────────
/**
 * **Ce parcours n'utilise PAS `checkOtpRestrictionsScoped`.** Les quatre autres se
 * contentent du palier plat (60 s, six par heure, puis une heure de verrou) ; une porte
 * d'entrée se tient avec un barème croissant, qui vit dans sa propre règle pure
 * (`login-code-policy.ts`) et son propre état (`login-code.store.ts`).
 *
 * Ce qui reste partagé, et doit l'être : le tirage du code, son empreinte, le temps
 * constant (D157) et le barème d'ÉCHECS de saisie (`otp-policy.ts`). *Un cinquième
 * parcours qui réécrirait la comparaison d'un secret serait un cinquième endroit où se
 * tromper.*
 */
export const sendLoginCodeOtp = async (firstName: string, emailKey: string, locale: string | null | undefined) => sendOtpScoped("login_code", firstName, emailKey, locale);
export const verifyLoginCodeOtp = async (emailKey: string, otp: string, locale: string | null | undefined) => verifyOtpScoped("login_code", emailKey, otp, locale);
/**
 * Secondes de verrou restantes sur la SAISIE du code de connexion (0 = aucun).
 *
 * Sert à ne pas envoyer un code que son destinataire ne pourra pas saisir : le verrou de
 * `otp-policy.ts` bloque `verify`, donc un e-mail de plus serait un e-mail pour rien —
 * payé par Yamba, et lu par quelqu'un qu'on vient d'alerter.
 */
export const loginCodeLockSeconds = async (emailKey: string): Promise<number> => Math.max(0, await redis.ttl(keys.otpLock("login_code", emailKey)));

/** ---------- Changement d'email (D65 4A) : code à la NOUVELLE adresse ---------- */
export const checkEmailChangeOtpRestrictions = async (newEmailKey: string) => checkOtpRestrictionsScoped("email_change", newEmailKey);
export const refuserSiTropDeDemandesChangementDEmail = async (newEmailKey: string) => refuserSiTropDeDemandesScoped("email_change", newEmailKey);
export const sendEmailChangeOtp = async (firstName: string, newEmailKey: string, locale: string | null | undefined) => sendOtpScoped("email_change", firstName, newEmailKey, locale);
export const verifyEmailChangeOtp = async (newEmailKey: string, otp: string, locale: string | null | undefined) => verifyOtpScoped("email_change", newEmailKey, otp, locale);

/** ---------- Pending Registration ---------- */
export const storePendingRegistration = async (
  emailKey: string,
  payload: PendingRegistration
) => {
  await redis.set(
    keys.pendingUser(emailKey),
    JSON.stringify(payload),
    "EX",
    PENDING_REG_TTL_SECONDS
  );
};

/**
 * Prolonge la fenêtre d'inscription en attente (appelé à chaque renvoi d'OTP) :
 * sans cela, un code renvoyé à la 10e minute restait valable jusqu'à la 20e
 * alors que l'inscription mourait à la 15e (« session expirée » avec un code
 * valide en main — recette 03/09).
 */
export const refreshPendingRegistration = async (emailKey: string) => {
  await redis.expire(keys.pendingUser(emailKey), PENDING_REG_TTL_SECONDS);
};

export const getPendingRegistration = async (
  emailKey: string
): Promise<PendingRegistration | null> => {
  const raw = await redis.get(keys.pendingUser(emailKey));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PendingRegistration;
  } catch {
    await redis.del(keys.pendingUser(emailKey));
    return null;
  }
};

export const deletePendingRegistration = async (emailKey: string) => {
  await redis.del(keys.pendingUser(emailKey));
};

/** ---------- Verification Token ---------- */
export const createVerificationToken = () => crypto.randomBytes(32).toString("hex");

export const storeVerificationToken = async (token: string, emailKey: string) => {
  await redis.set(keys.verifyToken(token), emailKey, "EX", VERIFY_TOKEN_TTL_SECONDS);
};

export const getEmailKeyFromToken = async (token: string) => {
  const emailKey = await redis.get(keys.verifyToken(token));
  if (!emailKey) {
    throw new ValidationError(
      "Verification session expired or invalid. Please register again.",
      { code: "VERIFICATION_EXPIRED" }
    );
  }
  return emailKey;
};

export const deleteVerificationToken = async (token: string) => {
  await redis.del(keys.verifyToken(token));
};

/** ---------- Forgot Password Reset Token ---------- */
export const createPasswordResetToken = () => crypto.randomBytes(32).toString("hex");

export const storePasswordResetToken = async (token: string, emailKey: string) => {
  await redis.set(
    keys.passwordResetToken(token),
    emailKey,
    "EX",
    PASSWORD_RESET_TOKEN_TTL_SECONDS
  );
};

export const consumePasswordResetToken = async (token: string) => {
  const emailKey = await redis.get(keys.passwordResetToken(token));
  if (!emailKey) {
    throw new ValidationError(
      "Password reset session expired or invalid. Please retry.",
      { code: "RESET_SESSION_EXPIRED" }
    );
  }
  await redis.del(keys.passwordResetToken(token));
  return emailKey;
};

/** ---------- Refresh token rotation (D27 — SES-01/SES-02) ---------- */
export const createRefreshJti = () => crypto.randomBytes(16).toString("hex");

/**
 * Record de session stocké en Redis (JSON) — remplace l'ancien "1".
 * `createdAt` est TRANSPORTÉ de rotation en rotation : c'est lui qui
 * borne la vie absolue (SES-02). `lastActivityAt` prépare SES-05
 * (liste des sessions actives dans le dashboard Sécurité).
 */
export type SessionRecord = {
  createdAt: number;      // epoch ms — création de la SESSION (pas du jti)
  lastActivityAt: number; // epoch ms — dernier refresh/login
  rememberMe: boolean;
  /** D65 2A — posés à la connexion, conservés à la rotation (jamais une empreinte) */
  ip?: string | null;
  userAgent?: string | null;
  device?: string | null;
};
export type SessionMeta = Pick<SessionRecord, "ip" | "userAgent" | "device">;

/**
 * Crée/rotate une clé de session. TTL = min(fenêtre d'inactivité,
 * vie absolue restante depuis createdAt) : l'expiration Redis EST le
 * timeout d'inactivité, et la rotation ne peut jamais dépasser le
 * plafond absolu. Retourne le TTL posé (0 = session absolument
 * expirée, RIEN n'est écrit — l'appelant DOIT refuser).
 */
export const storeRefreshSession = async (
  userId: string,
  jti: string,
  rememberMe: boolean,
  createdAt: number = Date.now(),
  meta: SessionMeta = {}
): Promise<number> => {
  const now = Date.now();
  const policy = loadSessionPolicy();
  const ttlSeconds = computeSessionTtlSeconds(createdAt, rememberMe, policy, now);
  if (ttlSeconds <= 0) return 0;

  const record: SessionRecord = { createdAt, lastActivityAt: now, rememberMe, ip: meta.ip ?? null, userAgent: meta.userAgent ?? null, device: meta.device ?? null };
  await redis.set(
    `refresh_jti:${userId}:${jti}`,
    JSON.stringify(record),
    "EX",
    ttlSeconds
  );
  return ttlSeconds;
};

/**
 * Lit une session. Retours :
 * - SessionRecord : session au format D27
 * - "legacy"      : ancienne valeur "1" (pré-D27) — l'appelant migre
 *   (accepter-et-migrer : createdAt réinitialisé à now, une seule fois ;
 *   ce chemin sera supprimé dans une PR de cleanup quand les sessions
 *   pré-déploiement auront toutes expiré)
 * - null          : inexistante (expirée par inactivité/plafond, ou
 *   jti réutilisé — indistinguables)
 */
export const getRefreshSession = async (
  userId: string,
  jti: string
): Promise<SessionRecord | "legacy" | null> => {
  const raw = await redis.get(`refresh_jti:${userId}:${jti}`);
  if (raw === null) return null;
  if (raw === "1") return "legacy";
  try {
    const parsed = JSON.parse(raw) as SessionRecord;
    if (
      typeof parsed?.createdAt === "number" &&
      typeof parsed?.lastActivityAt === "number" &&
      typeof parsed?.rememberMe === "boolean"
    ) {
      return parsed;
    }
    return "legacy"; // valeur inattendue : traitée comme legacy (migrée)
  } catch {
    return "legacy";
  }
};

export const revokeRefreshJti = async (userId: string, jti?: string) => {
  if (jti) {
    await redis.del(`refresh_jti:${userId}:${jti}`);
  } else {
    const pattern = `refresh_jti:${userId}:*`;
    let cursor = "0";
    do {
      const [nextCursor, matchedKeys] = await redis.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        100
      );
      cursor = nextCursor;
      if (matchedKeys.length > 0) {
        await redis.del(...matchedKeys);
      }
    } while (cursor !== "0");
  }
};

/** ---------- Email helpers (D44 : locale du destinataire) ---------- */
type PasswordChangedEmailPayload = {
  changedAt?: string;
  ip?: string;
  userAgent?: string;
  securityUrl?: string;
};

export const sendPasswordChangedEmail = async (
  firstName: string | undefined,
  emailKey: string,
  locale: string | null | undefined,
  payload?: PasswordChangedEmailPayload
) => {
  return sendAuthEmail(
    emailKey,
    locale,
    getAuthEmails(locale).passwordChanged({
      firstName,
      ...(payload ?? {}),
      supportEmail: "support@yamba.com",
    })
  );
};

type AccountCreatedEmailPayload = {
  loginUrl?: string;
  supportEmail?: string;
};

export const sendAccountCreatedEmail = async (
  firstName: string | undefined,
  emailKey: string,
  locale: string | null | undefined,
  payload?: AccountCreatedEmailPayload
) => {
  return sendAuthEmail(
    emailKey,
    locale,
    getAuthEmails(locale).accountCreated({
      firstName,
      loginUrl: payload?.loginUrl,
      supportEmail: payload?.supportEmail ?? "support@yamba.com",
    })
  );
};

/** Locale d'une requête HTTP (x-locale, sinon Accept-Language) — résolue. */
export const localeFromHeaders = (headers: Record<string, unknown>): string => {
  const x = headers["x-locale"];
  if (typeof x === "string" && x) return resolveLocale(x);
  const accept = headers["accept-language"];
  return resolveLocale(typeof accept === "string" ? accept : undefined);
};
