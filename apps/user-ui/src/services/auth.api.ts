import axios from "axios";
import apiClient from "@/lib/api-client";
import { getCurrentLocale } from "@/lib/current-locale";
import { oublierSession } from "@/lib/session-marker";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

export const authApi = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// ANO-WEB-87 (recette 5.26) — D44 : les flux SANS compte (code d'activation, mot de passe oublié, renvoi)
// passent par ce client dédié, qui ne posait pas `x-locale` : leurs emails partaient toujours en français,
// et `User.preferredLocale` naissait « fr » même pour une inscription faite en anglais. Même interception
// que `apiClient`.
authApi.interceptors.request.use((config) => {
  const locale = getCurrentLocale();
  if (locale) config.headers.set("x-locale", locale);
  return config;
});

export type Gender = "MALE" | "FEMALE" | "OTHER";

export type ApiErrorResponse = {
  message?: string;
  errors?: Record<string, string>;
  details?: unknown;
  status?: string;
};

// ─── Register types ────────────────────────────────────
export type RegisterPayload = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  termsAccepted: boolean;
  termsVersion: string;
  privacyVersion: string;
};

export type RegisterResponse = {
  message?: string;
  verificationToken?: string;
};

export type VerifyRegisterPayload = {
  verificationToken: string;
  otp: string;
};

export type VerifyRegisterResponse = {
  message?: string;
};

export type ResendRegistrationOtpPayload = {
  verificationToken: string;
};

export type ResendRegistrationOtpResponse = {
  message?: string;
  verificationToken?: string;
  /** D157 1E — l'échéance du code, décidée par le SERVEUR (ISO UTC). */
  expiresAt?: string;
};

// 🆕 Cancel registration
export type CancelRegistrationPayload = {
  verificationToken: string;
};

export type CancelRegistrationResponse = {
  success?: boolean;
  message?: string;
};

// ─── Login types ───────────────────────────────────────
export type LoginPayload = {
  email: string;
  password: string;
  rememberMe: boolean;
};

export type LoginResponse = {
  message?: string;
  accessToken?: string;
};

// ─── Forgot password types ─────────────────────────────
export type ForgotPasswordPayload = {
  email: string;
};

export type ForgotPasswordResponse = {
  message?: string;
};

export type VerifyPasswordResetOtpPayload = {
  email: string;
  otp: string;
};

export type VerifyPasswordResetOtpResponse = {
  message?: string;
  passwordResetToken?: string;
};

// 🆕 Resend forgot password OTP
export type ResendPasswordResetOtpPayload = {
  email: string;
};

export type ResendPasswordResetOtpResponse = {
  message?: string;
};

export type ResetPasswordPayload = {
  passwordResetToken: string;
  newPassword: string;
};

export type ResetPasswordResponse = {
  message?: string;
};

// ─── Register API calls ────────────────────────────────
export async function registerUser(payload: RegisterPayload) {
  const response = await authApi.post<RegisterResponse>("/auth/register", payload);
  return response.data;
}

export async function verifyRegistrationOtp(payload: VerifyRegisterPayload) {
  const response = await authApi.post<VerifyRegisterResponse>(
    "/auth/register/verify",
    payload
  );
  return response.data;
}

export async function resendRegistrationOtp(payload: ResendRegistrationOtpPayload) {
  const response = await authApi.post<ResendRegistrationOtpResponse>(
    "/auth/register/resend",
    payload
  );
  return response.data;
}

// 🆕
export async function cancelRegistration(payload: CancelRegistrationPayload) {
  const response = await authApi.post<CancelRegistrationResponse>(
    "/auth/register/cancel",
    payload
  );
  return response.data;
}

// ─── Login API calls ───────────────────────────────────
export async function loginUser(payload: LoginPayload) {
  const response = await authApi.post<LoginResponse>("/auth/login", payload);
  return response.data;
}

// ─── D158 — connexion par code e-mail ──────────────────
/**
 * **Ces trois routes passent par `authApi`, le client SANS compte**, comme le code
 * d'activation et le mot de passe oublié : elles s'appellent avant toute session, et
 * `authApi` pose l'en-tête `x-locale` — sans quoi l'e-mail partirait en français à
 * quelqu'un qui lit le site en anglais (défaut ANO-WEB-87).
 *
 * **Aucun `x-token-delivery` ici, et c'est la différence avec le téléphone** : le site vit
 * de cookies `httpOnly`, qu'un XSS ne peut pas lire. L'app, elle, n'a pas de magasin de
 * cookies et demande les jetons dans le corps (A201). *Le même parcours, deux livraisons —
 * et c'est le serveur qui décide, à partir d'un en-tête, pas le hasard.*
 */
export type LoginCodeRequestPayload = { email: string };
export type LoginCodeSentResponse = { success: true; message: string; expiresAt?: string };
export type VerifyLoginCodePayload = { email: string; otp: string; rememberMe?: boolean };

/** Toujours 200, que l'adresse ait un compte ou non (D158 1B) : rien à en déduire. */
export async function requestLoginCode(payload: LoginCodeRequestPayload) {
  const response = await authApi.post<LoginCodeSentResponse>("/auth/login/code/request", payload);
  return response.data;
}

/** Un code de plus. Côté serveur, c'est le même geste : le barème décide (D158). */
export async function resendLoginCode(payload: LoginCodeRequestPayload) {
  const response = await authApi.post<LoginCodeSentResponse>("/auth/login/code/resend", payload);
  return response.data;
}

/**
 * Vérifie le code et ouvre la session — **la même que par mot de passe** (D158 1I) : les
 * cookies arrivent sur la réponse, exactement comme `/auth/login`.
 */
export async function verifyLoginCode(payload: VerifyLoginCodePayload) {
  const response = await authApi.post<LoginResponse>("/auth/login/code/verify", payload);
  return response.data;
}

// ─── D47 — Google sign-in ──────────────────────────────
export type GoogleConsentPayload = { termsVersion: string; privacyVersion: string };
export type GoogleSignInPayload = { credential: string; rememberMe?: boolean; consent?: GoogleConsentPayload };
export type GoogleSignInResponse =
  | { status: "LOGGED_IN"; created: boolean; linked: boolean; user: { id: string; email: string; firstName: string; lastName: string; roles: string[] } }
  | { status: "CONSENT_REQUIRED"; profile: { email: string; firstName: string; lastName: string; avatarUrl?: string } };

export async function googleSignIn(payload: GoogleSignInPayload) {
  const response = await authApi.post<GoogleSignInResponse>("/auth/google", payload);
  return response.data;
}

// ─── Forgot password API calls ─────────────────────────
export async function requestPasswordResetOtp(payload: ForgotPasswordPayload) {
  const response = await authApi.post<ForgotPasswordResponse>(
    "/auth/password/forgot",
    payload
  );
  return response.data;
}

export async function verifyPasswordResetOtp(payload: VerifyPasswordResetOtpPayload) {
  const response = await authApi.post<VerifyPasswordResetOtpResponse>(
    "/auth/password/verify",
    payload
  );
  return response.data;
}

// 🆕
export async function resendPasswordResetOtp(payload: ResendPasswordResetOtpPayload) {
  const response = await authApi.post<ResendPasswordResetOtpResponse>(
    "/auth/password/resend",
    payload
  );
  return response.data;
}

export async function resetPassword(payload: ResetPasswordPayload) {
  const response = await authApi.post<ResetPasswordResponse>(
    "/auth/password/reset",
    payload
  );
  return response.data;
}

// ─── Helpers ───────────────────────────────────────────
export function getApiErrorData(error: unknown): ApiErrorResponse {
  if (axios.isAxiosError(error)) {
    return (error.response?.data as ApiErrorResponse | undefined) ?? {};
  }
  return {};
}

/**
 * **`getApiErrorMessage` A ÉTÉ SUPPRIMÉE, et non corrigée.** Elle rendait
 * `data.message || fallback`, c'est-à-dire la phrase ANGLAISE du serveur sous
 * une interface française — exactement ce que l'en-tête de
 * `lib/auth/auth-error-codes.ts` interdit. *Une fonction dont la seule raison
 * d'être est de violer une règle ne se corrige pas, elle s'enlève* : la
 * remplacer par un repli silencieux aurait laissé un nom rassurant sur un
 * comportement qu'on ne veut plus.
 *
 * À sa place : `messageDuRefus(fr, erreur, generique)`, qui lit le CODE et ne
 * regarde jamais `message`.
 */

export function hasApiBaseUrl() {
  return Boolean(apiBaseUrl);
}

export const logoutUser = async () => {
  const response = await apiClient.post("/auth/logout", {}, {
    withCredentials: true,
    skipAuthRefresh: true,
  });
  // ANO-WEB-01 — se déconnecter, c'est renoncer à sa session : le marqueur part avec elle,
  // sans quoi le prochain 401 rouvrirait « ta session a expiré » sur un visiteur volontaire.
  oublierSession();
  return response.data;
};
