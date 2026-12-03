/**
 * auth-error-codes.ts — codes d'erreur de l'auth-service → messages localisés
 * ==========================================================================
 * L'API parle anglais (surface publique) ; le front ne montre JAMAIS un
 * `message` brut de l'API à l'utilisateur. Il lit `details.code` (types
 * « safe » exposés par error-middleware : password, register, otp) et
 * construit la phrase dans la langue de l'interface.
 *
 * Miroir serveur : apps/auth-service/src/utils/password-rules.ts (codes
 * PASSWORD_*) et auth.helper.ts (OtpErrorDetails).
 */
import type { PasswordChecks } from "./password-strength";

export type PasswordRuleCode =
  | "PASSWORD_REQUIRED"
  | "PASSWORD_TOO_SHORT"
  | "PASSWORD_NO_LOWERCASE"
  | "PASSWORD_NO_UPPERCASE"
  | "PASSWORD_NO_DIGIT"
  | "PASSWORD_NO_SPECIAL"
  | "PASSWORD_LOOKS_LIKE_DATE"
  | "PASSWORD_PREDICTABLE"
  | "PASSWORD_CONTAINS_PERSONAL_INFO";

export type OtpErrorCode = "OTP_INCORRECT" | "OTP_INVALIDATED" | "OTP_LOCKED" | "OTP_EXPIRED";

export type AuthErrorDetails =
  | { type: "password"; code: PasswordRuleCode; field?: "password" }
  | { type: "register"; code: "EMAIL_ALREADY_USED"; field?: "email" }
  | {
      type: "otp";
      code?: OtpErrorCode;
      attemptsLeft?: number;
      locked?: boolean;
      lockUntilSeconds?: number;
      otpInvalidated?: boolean;
    };

/** Ordre d'affichage = ordre de vérification serveur (du plus simple au plus subtil). */
const CHECK_ORDER: Array<keyof PasswordChecks> = [
  "minLength",
  "lowercase",
  "uppercase",
  "number",
  "special",
  "simpleDate",
  "predictable",
  "personalInfo",
];

const CODE_TO_CHECK: Record<PasswordRuleCode, keyof PasswordChecks | null> = {
  PASSWORD_REQUIRED: null,
  PASSWORD_TOO_SHORT: "minLength",
  PASSWORD_NO_LOWERCASE: "lowercase",
  PASSWORD_NO_UPPERCASE: "uppercase",
  PASSWORD_NO_DIGIT: "number",
  PASSWORD_NO_SPECIAL: "special",
  PASSWORD_LOOKS_LIKE_DATE: "simpleDate",
  PASSWORD_PREDICTABLE: "predictable",
  PASSWORD_CONTAINS_PERSONAL_INFO: "personalInfo",
};

/** Premier critère non satisfait (null si tout est bon). */
export function firstFailingCheck(checks: PasswordChecks): keyof PasswordChecks | null {
  return CHECK_ORDER.find((key) => !checks[key]) ?? null;
}

/**
 * Phrase complète nommant LE critère fautif (formulation impersonnelle,
 * valable quel que soit le registre tutoiement/vouvoiement de la page).
 */
export function passwordCheckMessage(fr: boolean, check: keyof PasswordChecks | null): string {
  switch (check) {
    case "minLength":
      return fr
        ? "Le mot de passe doit contenir au moins 8 caractères."
        : "The password must be at least 8 characters long.";
    case "lowercase":
      return fr
        ? "Le mot de passe doit contenir au moins une lettre minuscule."
        : "The password must contain at least one lowercase letter.";
    case "uppercase":
      return fr
        ? "Le mot de passe doit contenir au moins une lettre majuscule."
        : "The password must contain at least one uppercase letter.";
    case "number":
      return fr
        ? "Le mot de passe doit contenir au moins un chiffre."
        : "The password must contain at least one number.";
    case "special":
      return fr
        ? "Le mot de passe doit contenir au moins un caractère spécial (!, ?, #, …)."
        : "The password must contain at least one special character (!, ?, #, …).";
    case "simpleDate":
      return fr
        ? "Le mot de passe ne doit pas ressembler à une date (année, naissance…)."
        : "The password must not look like a date (year, birthday…).";
    case "predictable":
      return fr
        ? "Le mot de passe ne doit pas contenir de suite simple (1234, azerty) ni de caractère répété trois fois."
        : "The password must not contain a simple sequence (1234, qwerty) or a character repeated three times.";
    case "personalInfo":
      return fr
        ? "Le mot de passe ne doit pas contenir le prénom, le nom ni l'adresse e-mail."
        : "The password must not contain the first name, last name or email address.";
    default:
      return fr ? "Le mot de passe est requis." : "Password is required.";
  }
}

export function passwordCodeMessage(fr: boolean, code: PasswordRuleCode): string {
  return passwordCheckMessage(fr, CODE_TO_CHECK[code]);
}

export function registerCodeMessage(fr: boolean, code: "EMAIL_ALREADY_USED"): string {
  if (code === "EMAIL_ALREADY_USED") {
    return fr
      ? "Un compte existe déjà avec cet e-mail. Connecte-toi ou utilise « Mot de passe oublié »."
      : "An account already exists with this email. Sign in or use “Forgot password”.";
  }
  return fr ? "Inscription impossible pour le moment." : "Unable to sign up right now.";
}

/** Message principal d'une erreur OTP (le compte à rebours du verrou est rendu à part). */
export function otpCodeMessage(
  fr: boolean,
  details: Extract<AuthErrorDetails, { type: "otp" }>
): string {
  switch (details.code) {
    case "OTP_LOCKED":
      return fr
        ? "Trop de tentatives : saisie bloquée temporairement."
        : "Too many attempts: entry temporarily blocked.";
    case "OTP_INVALIDATED":
      return fr
        ? "Code incorrect. Ce code n'est plus valable : demande un nouveau code une fois le délai écoulé."
        : "Incorrect code. This code is no longer valid: request a new one once the delay has passed.";
    case "OTP_EXPIRED":
      return fr
        ? "Ce code a expiré. Demande un nouveau code."
        : "This code has expired. Request a new one.";
    case "OTP_INCORRECT":
    default:
      return fr ? "Code incorrect." : "Incorrect code.";
  }
}

/* ── Le refus de la DEMANDE : aucun code n'est parti ───────────────────── */

/**
 * **`OTP_SEND_FAILED` — et il ne ressemble à aucun des refus ci-dessus.**
 *
 * Tous les autres répondent à une SAISIE : code faux, invalidé, expiré,
 * verrouillé. Celui-ci répond à une DEMANDE, et il dit que le fournisseur
 * d'e-mail n'a pas pu envoyer — *donc qu'aucun code n'existe*. Serveur :
 * `auth.helper.ts`, `OTP_SEND_FAILED` (503).
 *
 * **Pourquoi la phrase doit nommer le fait et pas seulement l'échec.** Les
 * deux fronts donnaient deux réponses différentes, fausses toutes les deux :
 * le téléphone retombait sur `err.message`, donc une phrase ANGLAISE sous une
 * interface française (ce que l'en-tête de ce fichier interdit en propres
 * termes) ; le site affichait son `genericError`, localisé mais muet — et
 * *un message générique après « Renvoyer le code » laisse attendre un e-mail
 * qui n'arrivera jamais.* La phrase dit donc les deux choses utiles : rien
 * n'est en route, et réessayer marche (le serveur n'a armé aucun cooldown,
 * puisqu'il n'a rien écrit).
 */
export const OTP_SEND_FAILED = "OTP_SEND_FAILED" as const;

export function otpSendFailedMessage(fr: boolean): string {
  return fr
    ? "Le code n'a pas pu partir. Aucun code n'est en route — réessaie."
    : "The code could not be sent. No code is on its way — please try again.";
}

/**
 * Les refus de la CONNEXION (D96 4A). Miroir serveur :
 * `apps/auth-service/src/controller/auth.controller.ts` — `loginUser` pose un
 * `details.code` sur chacun de ses quatre refus, et le middleware d'erreur
 * expose `details` dès que `code` est une chaîne (A146).
 *
 * Avant D96, le site comparait le MESSAGE anglais de l'API à dix-huit chaînes
 * normalisées (« request failed with status code 401 »…) : il suffisait qu'un
 * mot change côté serveur pour que l'Expéditeur reçoive « Connexion
 * impossible pour le moment » au lieu de la vraie raison. Le mobile lisait
 * déjà le code (RG-MOB-1) — une règle, deux implémentations, dont une fausse.
 */
export const LOGIN_ERROR_CODES = [
  "INVALID_CREDENTIALS",
  "TOO_MANY_ATTEMPTS",
  "ACCOUNT_SUSPENDED",
  "MISSING_FIELDS",
] as const;

export type LoginErrorCode = (typeof LOGIN_ERROR_CODES)[number];

export function isLoginErrorCode(code: string): code is LoginErrorCode {
  return (LOGIN_ERROR_CODES as readonly string[]).includes(code);
}

/* ── D158 — les refus de la connexion par CODE E-MAIL ────────────────────── */

/**
 * **Les deux seuls refus que l'écran de code traduit lui-même.** Tout le reste appartient à
 * `OtpVerifyView`, qui sait déjà dire un code faux, invalidé, expiré ou verrouillé — avec
 * ses essais restants et son compte à rebours. *Deux messages pour un même refus, ce sont
 * deux endroits où se tromper, et deux textes qui divergeront.*
 *
 * La liste est **FERMÉE** : un code hors liste retombe sur une phrase générique. Afficher
 * `TOO_MANY_REQUESTS_FROM_IP` à un Expéditeur, c'est lui montrer un identifiant technique
 * (défaut D83).
 *
 * **La parité avec le téléphone porte sur la RÈGLE, pas sur le fichier** : le mobile a son
 * `lib/login-code-refus.ts` dans son idiome, le site garde le sien ici, et une fiche de
 * parité compare les deux listes. *Copier ce qui ne sert pas, c'est s'engager à maintenir
 * ce qu'on n'utilise pas.*
 */
export const LOGIN_CODE_REFUSAL_CODES = ["ACCOUNT_SUSPENDED", "TOO_MANY_REQUESTS_FROM_IP"] as const;

export type LoginCodeRefusalCode = (typeof LOGIN_CODE_REFUSAL_CODES)[number];

/** Les refus que l'écran de saisie prend déjà en charge — on les laisse passer. */
export const LOGIN_CODE_ENTRY_CODES = [
  "OTP_INCORRECT",
  "OTP_INVALIDATED",
  "OTP_EXPIRED",
  "OTP_LOCKED",
] as const;

/**
 * Ce refus met-il fin au parcours ?
 *
 * Seul le compte suspendu : le code était BON (D158 1C), et aucun nouvel essai n'y changera
 * rien. Le quota réseau, lui, se purge tout seul — on reste sur l'écran.
 */
export function isFatalLoginCodeRefusal(code: string | null | undefined): boolean {
  return code === "ACCOUNT_SUSPENDED";
}

/** Ce refus est-il déjà dit par l'écran de saisie partagé ? */
export function isLoginCodeEntryRefusal(code: string | null | undefined): boolean {
  return typeof code === "string" && (LOGIN_CODE_ENTRY_CODES as readonly string[]).includes(code);
}

/**
 * La clé i18n d'un refus, ou `null` quand l'écran n'a rien de mieux qu'un message générique.
 *
 * **Clé CALCULÉE** : `tsc` ne la vérifie pas (un gabarit se type toujours) et le contrôle
 * i18n de la CI compare FR et EN entre eux sans savoir laquelle est appelée — l'angle mort
 * de D83. Une fiche confronte donc cette liste aux DEUX dictionnaires.
 */
export function loginCodeRefusalKey(code: string | null | undefined): string | null {
  return typeof code === "string" && (LOGIN_CODE_REFUSAL_CODES as readonly string[]).includes(code)
    ? `errors.${code}`
    : null;
}

/** Le `details.code` d'une réponse d'erreur, ou null — on ne devine jamais. */
export function readLoginErrorCode(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const details = (data as { details?: unknown }).details;
  if (!details || typeof details !== "object") return null;
  const code = (details as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

/**
 * **Le `code` d'un refus, quelle que soit la place où il arrive.**
 *
 * `readAuthErrorDetails` ne rend QUE les refus qui portent un `type`
 * (`password`, `register`, `otp`) : c'est voulu, il choisit un champ de
 * formulaire à marquer. Mais tous les codes ne portent pas de `type` —
 * `OTP_SEND_FAILED` n'en porte pas, et c'est délibéré : il ne décrit aucune
 * saisie. Sans ce lecteur, un tel refus était INVISIBLE au site.
 *
 * Les deux places sont lues parce que le serveur en écrit deux : `details.code`
 * est la forme de référence, et le middleware recopie la même valeur au
 * premier niveau pour les clients historiques (dette D-5, documentée dans
 * `packages/error-handler/error-middleware.ts`). *Lire une seule des deux, c'est
 * dépendre d'un détail d'implémentation du serveur.*
 */
export function lireLeCodeDErreur(entree: unknown): string | null {
  if (!entree || typeof entree !== "object") return null;
  // **On accepte l'erreur axios ELLE-MÊME autant que son corps.** Les appelants
  // tiennent une erreur ; exiger d'eux `getApiErrorData(e)` obligerait ce module
  // pur à connaître axios (frontière A224) ou chaque appelant à se souvenir d'un
  // déballage. *Un lecteur unique qui refuse la forme la plus courante de son
  // entrée se fait contourner.*
  const reponse = (entree as { response?: unknown }).response;
  const data =
    reponse && typeof reponse === "object" && (reponse as { data?: unknown }).data
      ? ((reponse as { data?: unknown }).data as unknown)
      : entree;
  if (!data || typeof data !== "object") return null;
  const details = (data as { details?: unknown }).details;
  const dansDetails =
    details && typeof details === "object" ? (details as { code?: unknown }).code : undefined;
  const code = typeof dansDetails === "string" ? dansDetails : (data as { code?: unknown }).code;
  return typeof code === "string" && code.length > 0 ? code : null;
}

export function readAuthErrorDetails(data: unknown): AuthErrorDetails | null {
  if (!data || typeof data !== "object") return null;
  const details = (data as { details?: unknown }).details;
  if (!details || typeof details !== "object") return null;
  const type = (details as { type?: unknown }).type;
  if (type === "password" || type === "register" || type === "otp") {
    return details as AuthErrorDetails;
  }
  return null;
}

/* ── LE DERNIER RECOURS : UNE PHRASE, JAMAIS CELLE DU SERVEUR ─────────────── */

/**
 * **CE BLOC EXISTE PARCE QUE LA RÈGLE DE CE FICHIER ÉTAIT VIOLÉE VINGT-ET-UNE FOIS.**
 *
 * L'en-tête l'énonce depuis le premier jour : *« le front ne montre JAMAIS un
 * `message` brut de l'API à l'utilisateur »*. Le compte dit l'ampleur —
 * **18 endroits du site et 3 du téléphone** affichaient exactement cela, par
 * **quatre chemins différents** (`getApiErrorMessage`, `apiMessage`, `errorText`,
 * et des lectures en ligne de `response.data.message`).
 *
 * *Une règle écrite dans un module ne protège personne si rien n'oblige à s'en
 * servir* — c'est la leçon de D110, et elle se répète ici mot pour mot.
 *
 * **Et le dépôt avait déjà la bonne forme, en TROIS exemplaires** :
 * `components/carrier/deal/deal.api.ts`, `components/booking/booking.types.ts`
 * et `components/rating/rating.api.ts` portent chacun une liste FERMÉE de codes
 * et un cas `GENERIC`. Leur `message` existe, mais pour le journal — c'est le
 * CODE qui décide de la phrase. Ces vingt-et-un sites sont simplement ceux que
 * personne n'a convertis.
 *
 * ── CE QUE LA FONCTION PEUT ET NE PEUT PAS ─────────────────────────────────
 * Elle ne traduit que ce qu'elle CONNAÎT, et retombe sinon sur la phrase
 * générique de l'appelant — jamais sur l'anglais du serveur. C'est un choix
 * assumé : la plateforme émet **227** codes distincts, et prétendre les traduire
 * tous serait un dictionnaire mort dans six mois. On traduit les codes que ces
 * écrans peuvent RÉELLEMENT recevoir, relevés sur les routes qu'ils appellent.
 *
 * `SUDO_REQUIRED` est **volontairement absent** : le front ne le dit pas, il
 * AGIT (il ouvre `SudoGate`, D65). Lui donner une phrase ferait apparaître un
 * message là où un écran doit s'ouvrir.
 */
const PHRASES_DE_COMPTE: Record<string, (fr: boolean) => string> = {
  UNAUTHENTICATED: (fr) => phraseDeSessionMorte(fr),
  NO_SESSION: (fr) =>
    fr
      ? "Aucune session active sur cet appareil. Reconnecte-toi."
      : "No active session on this device. Sign in again.",
  PASSWORD_SAME_AS_CURRENT: (fr) =>
    fr
      ? "Ce mot de passe est déjà le tien. Choisis-en un autre."
      : "That is already your current password. Choose a different one.",
  EMAIL_SAME: (fr) =>
    fr
      ? "C'est déjà ton adresse actuelle."
      : "That is already your current email address.",
  EMAIL_CHANGE_EXPIRED: (fr) =>
    fr
      ? "Cette demande de changement d'adresse a expiré. Recommence."
      : "This email change request has expired. Start again.",
  EXPORT_RATE_LIMITED: (fr) =>
    fr
      ? "Un export a déjà été demandé récemment. Réessaie plus tard."
      : "An export was requested recently. Please try again later.",
  ERASURE_BLOCKED: (fr) =>
    fr
      ? "La suppression est impossible tant qu'une opération est en cours sur ton compte."
      : "Deletion is not possible while an operation is still live on your account.",
  NOTHING_TO_UPDATE: (fr) =>
    fr ? "Rien n'a changé." : "Nothing changed.",
  USER_NOT_FOUND: (fr) =>
    fr
      ? "Ce compte est introuvable. Reconnecte-toi."
      : "This account could not be found. Sign in again.",
  MISSING_FIELDS: (fr) =>
    fr
      ? "Il manque une information obligatoire."
      : "A required field is missing.",

  /* ── La famille de la SESSION MORTE ──────────────────────────────────────
   *
   * **Ces codes-là ne viennent pas des contrôleurs, mais du MIDDLEWARE**, qui
   * est devant TOUTES les routes membres — donc atteignable depuis chacun des
   * sept écrans convertis. Le relevé initial les avait manqués : il lisait les
   * contrôleurs. *On n'inventorie pas ce qu'on croit que l'écran reçoit, on
   * inventorie ce qui lui PARVIENT* — c'est un appel réel à la pile qui a rendu
   * `TOKEN_MISSING` là où on attendait `UNAUTHENTICATED`.
   *
   * Les quatre disent une seule chose au membre : « il faut te reconnecter ».
   * Distinguer « jeton absent » de « jeton expiré » l'informerait de la
   * mécanique et pas de son geste.
   */
  TOKEN_MISSING: (fr) => phraseDeSessionMorte(fr),
  TOKEN_EXPIRED: (fr) => phraseDeSessionMorte(fr),
  TOKEN_INVALID: (fr) => phraseDeSessionMorte(fr),
  SESSION_REVOKED: (fr) =>
    fr
      ? "Cette session a été fermée. Reconnecte-toi pour continuer."
      : "This session was closed. Sign in again to continue.",

  /* ── Les SANCTIONS de compte ─────────────────────────────────────────────
   *
   * La phrase d'`ACCOUNT_SUSPENDED` est **celle du dictionnaire de la
   * connexion**, au caractère près, et une fiche compare les deux : *une même
   * phrase écrite à deux endroits dérive.* Ce module étant pur, il ne peut pas
   * lire l'i18n (frontière A224) — alors on compare au lieu de supposer.
   */
  ACCOUNT_SUSPENDED: (fr) => (fr ? "Ce compte est suspendu." : "This account is suspended."),
  ACCOUNT_RESTRICTED: (fr) =>
    fr
      ? "Ce geste est momentanément indisponible sur ton compte. Contacte le support."
      : "This action is temporarily unavailable on your account. Please contact support.",
};

/** Les quatre refus de jeton disent une seule chose : reconnecte-toi. */
function phraseDeSessionMorte(fr: boolean): string {
  return fr
    ? "Ta session a expiré. Reconnecte-toi pour continuer."
    : "Your session has expired. Sign in again to continue.";
}

/** Les codes de SAISIE d'un code à usage unique — `otpCodeMessage` les dit déjà. */
const CODES_OTP: readonly OtpErrorCode[] = [
  "OTP_INCORRECT",
  "OTP_INVALIDATED",
  "OTP_LOCKED",
  "OTP_EXPIRED",
];

/** Les refus d'une DEMANDE de code — frères d'`OTP_SEND_FAILED`. */
const PHRASES_DE_DEMANDE: Record<string, (fr: boolean) => string> = {
  OTP_COOLDOWN: (fr) =>
    fr
      ? "Un code vient d'être envoyé. Patiente une minute avant d'en redemander un."
      : "A code was just sent. Wait a minute before requesting another one.",
  OTP_TOO_MANY: (fr) =>
    fr
      ? "Trop de codes demandés. Patiente une heure avant de réessayer."
      : "Too many codes requested. Please wait an hour before trying again.",
};

/**
 * **La phrase d'un refus, dans la langue du lecteur — ou la générique de
 * l'appelant.** Jamais `message`.
 *
 * `generique` reste à la charge de l'appelant parce que la bonne phrase
 * générique dépend de l'écran (« Inscription impossible pour le moment »,
 * « Impossible de mettre à jour ton mot de passe »…) : *une seule phrase
 * générique pour tout le site dirait moins que chacune des leurs.*
 */
export function messageDuRefus(fr: boolean, erreur: unknown, generique: string): string {
  const code = lireLeCodeDErreur(erreur);
  if (code === null) return generique;

  // Le front AGIT sur celui-là, il ne le dit pas.
  if (code === "SUDO_REQUIRED") return generique;

  if (code in CODE_TO_CHECK) return passwordCodeMessage(fr, code as PasswordRuleCode);
  if (code === OTP_SEND_FAILED) return otpSendFailedMessage(fr);
  if ((CODES_OTP as readonly string[]).includes(code)) {
    return otpCodeMessage(fr, { type: "otp", code: code as OtpErrorCode });
  }
  if (code === "EMAIL_ALREADY_USED") return registerCodeMessage(fr, "EMAIL_ALREADY_USED");

  return (PHRASES_DE_DEMANDE[code] ?? PHRASES_DE_COMPTE[code])?.(fr) ?? generique;
}
