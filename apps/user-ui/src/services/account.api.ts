/**
 * account.api.ts — sessions, sudo, identifiants du membre (D65)
 * =============================================================
 * Le sudo est une fenêtre de 15 min liée à la session : `requestSudoCode` envoie le code,
 * `verifySudo` l'ouvre ; un geste sensible sans fenêtre répond 403 `SUDO_REQUIRED`.
 */
import apiClient from "@/lib/api-client";
import { lireLeCodeDErreur } from "@/lib/api/refus-de-l-api";

export type SudoStatus = { active: boolean; expiresAt: string | null };
export type MemberSession = { jti: string; createdAt: string; lastActivityAt: string; rememberMe: boolean; device: string; ip: string | null; current: boolean };

/**
 * **R30.6 (D297)** — le statut reste lu ici (il n'est pas dans le corps), le
 * CODE passe par le lecteur partagé : *lire une seule des deux places où le
 * serveur écrit le code, c'est dépendre d'un détail d'implémentation.*
 */
export function isSudoRequired(e: unknown): boolean {
  const status = (e as { response?: { status?: number } })?.response?.status;
  return status === 403 && lireLeCodeDErreur(e) === "SUDO_REQUIRED";
}
/**
 * **`apiMessage` A ÉTÉ SUPPRIMÉE** (même motif que `getApiErrorMessage` dans
 * `auth.api.ts`) : elle servait la phrase anglaise du serveur à quatre écrans,
 * dont la porte sudo — *l'endroit du site où un message incompréhensible coûte
 * le plus cher.* Ses appelants passent par `messageDuRefus`.
 */

export const requestSudoCode = async () => { await apiClient.post("/auth/me/sudo/request", {}, { requireAuth: true }); };
export const verifySudo = async (code: string): Promise<SudoStatus> => (await apiClient.post<SudoStatus>("/auth/me/sudo/verify", { code }, { requireAuth: true })).data;
export const fetchSudoStatus = async (): Promise<SudoStatus> => (await apiClient.get<SudoStatus>("/auth/me/sudo", { requireAuth: true })).data;

export const fetchMySessions = async (): Promise<MemberSession[]> => (await apiClient.get<{ items: MemberSession[] }>("/auth/me/sessions", { requireAuth: true })).data.items;
export const revokeSession = async (jti: string): Promise<{ current: boolean }> => (await apiClient.delete<{ ok: true; current: boolean }>(`/auth/me/sessions/${jti}`, { requireAuth: true })).data;
export const revokeOtherSessions = async (): Promise<number> => (await apiClient.delete<{ ok: true; revoked: number }>("/auth/me/sessions", { requireAuth: true })).data.revoked;
export const revokeAllSessions = async (): Promise<number> => (await apiClient.delete<{ ok: true; revoked: number }>("/auth/me/sessions/all", { requireAuth: true })).data.revoked; // D78 — déconnexion partout (session courante comprise)

export const changePassword = async (newPassword: string): Promise<{ revokedSessions: number; hadPassword: boolean }> => (await apiClient.post<{ ok: true; revokedSessions: number; hadPassword: boolean }>("/auth/me/password", { newPassword }, { requireAuth: true })).data;
export const requestEmailChange = async (newEmail: string): Promise<{ pendingEmail: string; expiresInMinutes: number }> => (await apiClient.post<{ ok: true; pendingEmail: string; expiresInMinutes: number }>("/auth/me/email/request", { newEmail }, { requireAuth: true })).data;
/**
 * R30.2 (D287) — **`revokedSessions` ÉTAIT PERDU À LA FRAPPE.**
 *
 * Le serveur rend `{ ok, email, revokedSessions }` (`account.controller.ts`) ;
 * ce type n'en déclarait que `email`, donc **rien ne pouvait lire le compte** et
 * `Security.tsx` ne l'annonçait jamais — alors que le changement d'adresse
 * déconnecte bel et bien les autres appareils, et que `emailExplain` le promet
 * à l'écran d'avant.
 *
 * **Vingt lignes plus haut, `changePassword` le déclare ET l'affiche.** Deux
 * conséquences identiques dans le même fichier, une annoncée et l'autre tue :
 * *le défaut se trouve en COMPARANT deux appels voisins, jamais en relisant
 * l'un* (A224 lot 4 — « lis les lignes voisines ensemble, toute différence est
 * soit une décision, soit un bug »).
 *
 * Et il était **invisible** : D102 a mesuré sur le téléphone qu'un champ servi
 * que le client ne déclare pas est jeté à `JSON.parse` ; ici axios garde la
 * valeur dans l'objet, mais rien ne peut la lire sans la déclarer, donc le
 * résultat est le même. *Aucun typecheck ne rougit pour un champ qu'on a oublié
 * de VOULOIR.*
 *
 * ⚠️ **Dette voisine, nommée et non prise** : `requestEmailChange` ci-dessus
 * ignore `expiresAt`, servi lui aussi. Contrairement à `revokedSessions`, aucun
 * écran ne promet cette information, donc la déclarer sans l'afficher n'aurait
 * rien corrigé — c'est un lot de produit (montrer la durée du code), pas une
 * correction de vérité.
 */
export const confirmEmailChange = async (code: string): Promise<{ email: string; revokedSessions: number }> => (await apiClient.post<{ ok: true; email: string; revokedSessions: number }>("/auth/me/email/confirm", { code }, { requireAuth: true })).data;
