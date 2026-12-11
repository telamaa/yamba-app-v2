/**
 * auth.api.ts — la session du mobile (A201) : login / me / logout / amorçage.
 * Le login demande la livraison des jetons dans le corps (`x-token-delivery:
 * body`, jamais de cookies) ; la déconnexion révoque la session côté serveur
 * par Bearer AVANT de purger le stockage local.
 */
import { apiFetch, refreshSession, storeSessionTokens, type SessionTokens } from './client';
import { apiBaseUrl } from './base-url';
import { clearTokens, getAccessToken, getRefreshToken } from './token-store';

export type SessionUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  /** Langue du COMPTE (D44) — prime sur celle de l'appareil quand elle existe. */
  preferredLocale?: string | null;
  /** D147 — « system » | « light » | « dark ». Amorce un appareil neuf ; un choix local l'emporte. */
  themePreference?: string | null;
  /**
   * La photo de profil (D88 5A), telle que `/auth/me` la projette déjà
   * (`avatar: { url }` — liste blanche `me-projection.ts`, rien à ouvrir côté
   * serveur). Facultative à double titre : tout le monde n'en a pas, et la
   * réponse de `/auth/login` ne la porte PAS — la pastille montre donc les
   * initiales jusqu'au premier `/auth/me`.
   */
  avatar?: { url: string } | null;
  /**
   * D149 — l'adresse du profil public (`/user/[slug]`). Elle n'ouvre la carte de
   * compte des Paramètres QUE si elle existe : une porte sans destination n'est
   * pas une porte.
   */
  publicSlug?: string | null;
  /**
   * D149 — les deux préférences que `privacy.api.ts` savait écrire depuis D147
   * et qu'AUCUN écran n'envoyait. Elles sont dans la liste blanche
   * `ME_USER_SELECT` du serveur depuis bien avant : rien à ouvrir côté API,
   * seulement à déclarer ici. *Un champ servi que le client ne déclare pas est
   * jeté au `JSON.parse` — le défaut de D102, cinq compteurs en moins.*
   */
  messagingReminderEmails?: boolean | null;
  analyticsOptIn?: boolean | null;
  /**
   * D274 — la page Voyageur, servie par `/auth/me` depuis longtemps
   * (`ME_RELATION_FIELDS`) et que ce client ne DÉCLARAIT PAS : elle était donc
   * jetée au `JSON.parse`, et le téléphone ne pouvait pas savoir où en était le
   * parcours « Devenir Voyageur ». *Un champ servi que le client ne déclare pas
   * est perdu* — le défaut de D102, cinq compteurs en moins, rejoué ici.
   *
   * Absente tant que le membre n'a rien commencé : son absence EST l'information
   * « ce membre n'est pas Voyageur ».
   */
  carrierPage?: {
    id: string;
    name?: string | null;
    bio?: string | null;
    phoneE164?: string | null;
    /** `PROFILE` | `STRIPE` | `COMPLETE` — voir `lib/profil-voyageur.ts`. */
    onboardingStep?: string | null;
    stripeOnboardingComplete?: boolean | null;
    stripeChargesEnabled?: boolean | null;
    primaryAddress?: {
      formattedAddress?: string | null;
      placeId?: string | null;
      lat?: number | null;
      lng?: number | null;
      streetLine1?: string | null;
      city?: string | null;
      region?: string | null;
      postalCode?: string | null;
      country?: string | null;
      countryCode?: string | null;
    } | null;
  } | null;
};

type LoginResponse = {
  message: string;
  user: SessionUser;
  tokens?: {
    accessToken: string;
    refreshToken: string;
    accessTokenExpiresInSeconds: number;
  };
};

export async function login(
  email: string,
  password: string,
  rememberMe = false
): Promise<SessionUser> {
  const body = await apiFetch<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { email, password, rememberMe },
    headers: { 'x-token-delivery': 'body' },
    requireAuth: false,
  });
  if (!body.tokens) {
    // Le serveur a répondu 200 sans jetons : contrat A201 non tenu (gateway
    // qui avale l'en-tête ?) — mieux vaut échouer bruyamment qu'une session fantôme.
    throw new Error('Réponse de connexion sans jetons (x-token-delivery ignoré)');
  }
  await storeSessionTokens(body.tokens);
  return body.user;
}

export async function me(): Promise<SessionUser> {
  const body = await apiFetch<{ user: SessionUser }>('/auth/me');
  return body.user;
}

/** Au démarrage : s'il y a un refresh en réserve, rouvre la session. */
/**
 * **R18 — TROIS ISSUES, et le booléen en cachait une.** Cette fonction rendait
 * `false` aussi bien quand il n'y avait **aucun jeton** que quand le
 * rafraîchissement était **injoignable**. Le contexte de session en concluait
 * « anonyme » dans les deux cas, et l'app proposait une connexion dont elle
 * n'avait pas besoin — avec les jetons encore en place, d'où le retour :
 * *« il me propose de me connecter […] pourtant je reste connecté »*.
 *
 *   · `aucune`      — il n'y a rien à restaurer. **Certitude.**
 *   · `restauree`   — un jeton d'accès est en place.
 *   · `injoignable` — il y a un jeton de rafraîchissement, et on n'a pas pu
 *                     s'en servir. **On ne sait pas**, donc on ne conclut pas.
 *
 * *« Je n'ai pas pu demander » n'est pas « il n'y a personne »* — la règle que
 * D246 et D247 ont posée pour le relais de lieux, appliquée à la session.
 */
export type IssueDuDemarrage = 'restauree' | 'aucune' | 'injoignable';

export async function bootstrapSession(): Promise<IssueDuDemarrage> {
  if (getAccessToken() !== null) return 'restauree';
  if ((await getRefreshToken()) === null) return 'aucune';
  if (await refreshSession()) return 'restauree';
  /**
   * **COMMENT DISTINGUER UN REFUS D'UN SILENCE SANS ÉLARGIR UNE SIGNATURE DE
   * PLUS : la présence du jeton EST le signal.** Depuis R18, `refreshSession`
   * ne jette les jetons que sur un **refus du serveur** (401, 403) ; sur un
   * silence (réseau, 5xx, corps illisible) il les garde et arme seulement son
   * disjoncteur.
   *
   * Donc : le jeton a disparu ⇒ le serveur a dit non ⇒ **certitude**. Le jeton
   * est encore là ⇒ on n'a pas pu demander ⇒ **on ne conclut pas**.
   *
   * *Lire l'effet plutôt qu'ajouter un canal* : un troisième paramètre de
   * retour aurait traversé deux fonctions pour dire ce que l'état dit déjà.
   */
  return (await getRefreshToken()) === null ? 'aucune' : 'injoignable';
}

/* ── Inscription (miroir des endpoints du web : pending Redis + OTP 6 chiffres,
      AUCUNE session ouverte à la vérification — le login se chaîne après) ─── */

export type RegisterPayload = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  termsAccepted: true;
  termsVersion: string;
  privacyVersion: string;
};

export async function register(payload: RegisterPayload): Promise<{ verificationToken: string }> {
  return apiFetch<{ message: string; verificationToken: string }>('/auth/register', {
    method: 'POST',
    body: payload,
    requireAuth: false,
  });
}

export async function verifyRegistrationOtp(
  verificationToken: string,
  otp: string
): Promise<void> {
  await apiFetch<{ success: boolean }>('/auth/register/verify', {
    method: 'POST',
    body: { verificationToken, otp },
    requireAuth: false,
  });
}

export async function resendRegistrationOtp(
  verificationToken: string
): Promise<{ verificationToken: string; expiresAt?: string }> {
  // D157 1E — `expiresAt` vient du SERVEUR : c'est lui qui décide de
  // l'expiration, et l'écran compte à partir de cette date plutôt que depuis
  // l'horloge du téléphone.
  return apiFetch<{ message: string; verificationToken: string; expiresAt?: string }>('/auth/register/resend', {
    method: 'POST',
    body: { verificationToken },
    requireAuth: false,
  });
}

export async function cancelRegistration(verificationToken: string): Promise<void> {
  await apiFetch<{ success: boolean }>('/auth/register/cancel', {
    method: 'POST',
    body: { verificationToken },
    requireAuth: false,
  });
}

/* ── Mot de passe oublié (anti-énumération ANO-API-08 : forgot et resend
      répondent TOUJOURS 200 — les compteurs d'attente sont purement client) ── */

export async function forgotPassword(email: string): Promise<void> {
  await apiFetch<{ message: string }>('/auth/password/forgot', {
    method: 'POST',
    body: { email },
    requireAuth: false,
  });
}

export async function resendPasswordOtp(email: string): Promise<void> {
  await apiFetch<{ message: string }>('/auth/password/resend', {
    method: 'POST',
    body: { email },
    requireAuth: false,
  });
}

export async function verifyPasswordOtp(
  email: string,
  otp: string
): Promise<{ passwordResetToken: string }> {
  return apiFetch<{ message: string; passwordResetToken: string }>('/auth/password/verify', {
    method: 'POST',
    body: { email, otp },
    requireAuth: false,
  });
}

export async function resetPassword(
  passwordResetToken: string,
  newPassword: string
): Promise<void> {
  await apiFetch<{ message: string }>('/auth/password/reset', {
    method: 'POST',
    body: { passwordResetToken, newPassword },
    requireAuth: false,
  });
}

/* ── D158 — se connecter par code e-mail ─────────────────────────────────── */

/**
 * Demande un code de connexion. **Rend toujours la même chose**, que l'adresse ait un
 * compte ou non (D158 1B) : même corps, même `expiresAt`, même délai. L'écran ne peut donc
 * RIEN en déduire, et c'est voulu — il avance vers la saisie dans les deux cas, parce que
 * l'absence d'écran serait elle-même la réponse.
 *
 * `expiresAt` est l'échéance **décidée par le serveur** (D157 1E) : le compte à rebours de
 * l'écran part de là, pas de l'horloge du téléphone.
 */
export async function requestLoginCode(email: string): Promise<{ expiresAt: string | null }> {
  const body = await apiFetch<{ success: true; message: string; expiresAt?: string }>(
    '/auth/login/code/request',
    { method: 'POST', body: { email }, requireAuth: false }
  );
  return { expiresAt: body.expiresAt ?? null };
}

/** Un code de plus. Côté serveur c'est le même geste que la demande (D158) : le barème décide. */
export async function resendLoginCode(email: string): Promise<{ expiresAt: string | null }> {
  const body = await apiFetch<{ success: true; message: string; expiresAt?: string }>(
    '/auth/login/code/resend',
    { method: 'POST', body: { email }, requireAuth: false }
  );
  return { expiresAt: body.expiresAt ?? null };
}

/**
 * Vérifie le code et rend les jetons de la session.
 *
 * **La réponse est celle de `/auth/login`, au champ près** (D158 1I) : c'est la MÊME
 * session — même `jti`, même inactivité, même révocation, même e-mail de nouvel appareil.
 * D'où la réutilisation d'`adopterLesJetons` côté écran, comme la connexion tierce (D144) :
 * *deux chemins qui ouvrent la même session doivent la peupler de la même façon.*
 */
export async function verifyLoginCode(
  email: string,
  otp: string,
  rememberMe = false
): Promise<{ user: SessionUser; tokens: SessionTokens }> {
  const body = await apiFetch<LoginResponse>('/auth/login/code/verify', {
    method: 'POST',
    body: { email, otp, rememberMe },
    headers: { 'x-token-delivery': 'body' },
    requireAuth: false,
  });
  if (!body.tokens) {
    // Même garde que `login()` : un 200 sans jetons est un contrat A201 non tenu, et une
    // session fantôme coûte plus cher qu'un échec bruyant.
    throw new Error('Réponse de connexion par code sans jetons (x-token-delivery ignoré)');
  }
  return { user: body.user, tokens: body.tokens };
}

export async function logout(): Promise<void> {
  const refreshToken = await getRefreshToken();
  if (refreshToken !== null) {
    try {
      await fetch(`${apiBaseUrl()}/auth/logout`, {
        method: 'POST',
        headers: { authorization: `Bearer ${refreshToken}` },
      });
    } catch {
      // Hors ligne : la purge locale suffit, la session Redis expirera.
    }
  }
  await clearTokens();
}
