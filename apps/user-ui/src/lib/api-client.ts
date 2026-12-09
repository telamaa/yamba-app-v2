"use client";

import axios, { AxiosError } from "axios";
import { faudraAnnoncerLExpiration } from "@/lib/issue-de-la-session"; // R18.4
import { getCurrentLocale } from "@/lib/current-locale";
import { aEuUneSession, marquerSessionActive, oublierSession } from "@/lib/session-marker";

// D48 — absolu (http://…:8080/api) OU relatif (/api, proxy Next → gateway,
// cookies first-party). Les deux formes sont acceptées telles quelles.
/** Le signal émis quand la passerelle refuse une écriture pour cause de maintenance (ANO-WEB-91). */
export const MAINTENANCE_REFUSED_EVENT = "yamba:maintenance-refused";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
  "http://localhost:6001/api";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

// D44 — chaque requête porte la langue de l'interface : les services en
// font la langue des emails sans compte (OTP, mot de passe oublié) et la
// langue initiale de `User.preferredLocale` à l'inscription.
apiClient.interceptors.request.use((config) => {
  const locale = getCurrentLocale();
  if (locale) config.headers.set("x-locale", locale);
  return config;
});

let isRefreshing = false;

let refreshQueue: Array<{
  resolve: () => void;
  reject: (error: unknown) => void;
}> = [];

const flushRefreshQueue = (error?: unknown) => {
  refreshQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve();
  });

  refreshQueue = [];
};

// ─────────────────────────────────────────────────────────────────────
// Circuit breaker pour les tentatives de refresh
//
// Sans ce mécanisme, quand l'utilisateur n'est pas connecté (ou que son
// refresh token est expiré), chaque requête vers une route `requireAuth`
// déclenche son propre cycle "401 → tentative de refresh → 401". Sur une
// page qui mount plusieurs composants utilisant `useUser` ou faisant des
// appels API authentifiés, cela peut générer des dizaines d'appels en
// quelques secondes.
//
// Le circuit breaker fonctionne ainsi :
//   - Quand un refresh échoue, on enregistre le timestamp de l'échec
//   - Pendant les 30 secondes suivantes, on rejette directement les 401
//     sur les requêtes `requireAuth` sans tenter de nouveau refresh
//   - Si un refresh réussit (utilisateur se reconnecte), on reset le breaker
//
// Cela permet à l'app de gérer proprement l'état "déconnecté" sans
// bombarder le serveur ni boucler dans les composants.
// ─────────────────────────────────────────────────────────────────────
let refreshFailedAt = 0;
const REFRESH_COOLDOWN_MS = 30_000;

const isInRefreshCooldown = () => {
  return Date.now() - refreshFailedAt < REFRESH_COOLDOWN_MS;
};

/**
 * Reset manuel du circuit breaker.
 * À appeler après un login réussi pour que les requêtes ultérieures
 * puissent à nouveau tenter un refresh si besoin.
 */
export const resetAuthRefreshCircuitBreaker = () => {
  refreshFailedAt = 0;
};

apiClient.interceptors.response.use(
  (response) => {
    // ANO-WEB-01 — une requête authentifiée qui RÉUSSIT prouve qu'une session existe. C'est la
    // seule information qui distingue plus tard « ta session a expiré » de « tu n'as jamais
    // été connecté » : sans elle, un visiteur recevait la fenêtre d'expiration, posée sur
    // l'écran de connexion, dont le fond bloquait le formulaire.
    if (response.config?.requireAuth === true && typeof window !== "undefined") {
      marquerSessionActive();
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    const is401 = error.response?.status === 401;
    const isRetry = originalRequest._retry === true;
    const requireAuth = originalRequest.requireAuth === true;
    const skipAuthRefresh = originalRequest.skipAuthRefresh === true;

    const shouldTryRefresh =
      is401 && requireAuth && !isRetry && !skipAuthRefresh;

    // ANO-WEB-91 (recette 5.28) — la passerelle refuse toute ÉCRITURE pendant une maintenance
    // (503 `MAINTENANCE`, D64 2A). Chaque écran affichait alors SON erreur générique (« Le message
    // n'a pas pu être envoyé. »), et la phrase prévue pour ce cas — `maintenance.writeRefused` —
    // n'était rendue nulle part. Un seul signal global, comme pour la session expirée (A89) : le
    // bandeau de maintenance l'écoute, dit la vraie raison et rafraîchit son état.
    const donnees = error.response?.data as { code?: string; details?: { code?: string } } | undefined;
    if (
      typeof window !== "undefined" &&
      error.response?.status === 503 &&
      (donnees?.code === "MAINTENANCE" || donnees?.details?.code === "MAINTENANCE")
    ) {
      window.dispatchEvent(new CustomEvent(MAINTENANCE_REFUSED_EVENT));
    }

    if (!shouldTryRefresh) {
      return Promise.reject(error);
    }

    // Circuit breaker : si un refresh a échoué récemment, ne tente pas
    // un nouveau refresh. L'utilisateur est probablement déconnecté.
    if (isInRefreshCooldown()) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        refreshQueue.push({
          resolve: () => resolve(apiClient(originalRequest)),
          reject,
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      await axios.post(
        "/auth/refresh",
        {},
        {
          baseURL: API_BASE_URL,
          withCredentials: true,
          skipAuthRefresh: true,
        }
      );

      // Refresh réussi : reset du circuit breaker
      refreshFailedAt = 0;
      flushRefreshQueue();
      return apiClient(originalRequest);
    } catch (refreshError) {
      // Refresh échoué : enclenchement du circuit breaker
      refreshFailedAt = Date.now();
      flushRefreshQueue(refreshError);
      /**
       * **R18.4 — ON N'ANNONCE PAS UNE EXPIRATION QU'ON N'A PAS CONSTATÉE.**
       *
       * Ce `catch` attrapait **n'importe quel** échec du rafraîchissement —
       * panne réseau, 500, requête abandonnée — et ouvrait la fenêtre « ta
       * session a expiré ». Or les jetons du site vivent dans des **cookies** :
       * ils survivaient à cette fenêtre. Un membre parfaitement connecté lisait
       * donc qu'il ne l'était plus.
       *
       * C'est le jumeau exact du défaut du téléphone (R18, D256), et la
       * troisième occurrence de la même maladie dans ce dépôt après D246 et
       * D247 : *« je n'ai pas pu demander » n'est pas « il n'y a personne ».*
       *
       * Un **silence** ne conclut rien : on rejette la requête, le disjoncteur
       * est armé, et le prochain rafraîchissement tranchera. La marque de
       * session est **conservée** — l'effacer ferait perdre, au prochain vrai
       * refus, l'information qui distingue un membre déconnecté d'un visiteur
       * qui n'a jamais eu de compte (ANO-WEB-01).
       *
       * Pas de redirection ici — mais UN signal global (A89) : la fenêtre
       * s'ouvre par-dessus la page (`SessionExpiredGate`), à la place d'un toast
       * « Erreur » par écran. `useUser` retourne `user: undefined`, le header
       * affiche « Connexion ».
       */
      if (
        typeof window !== "undefined" &&
        faudraAnnoncerLExpiration(refreshError) &&
        aEuUneSession()
      ) {
        oublierSession();
        window.dispatchEvent(new CustomEvent("yamba:session-expired"));
      }
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default apiClient;
