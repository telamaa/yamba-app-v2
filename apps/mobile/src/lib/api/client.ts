/**
 * client.ts — le client API du mobile (A201, D36)
 * ================================================
 * Miroir des sémantiques de `apps/user-ui/src/lib/api-client.ts`, transposées
 * aux jetons : Bearer au lieu des cookies, refresh en vol UNIQUE partagé par
 * toutes les requêtes 401 concurrentes, et circuit breaker 30 s — sans lui,
 * une session morte ferait payer à CHAQUE requête authentifiée son propre
 * cycle « 401 → refresh → 401 ».
 *
 * Le serveur décide de tout (RG-MOB-1) : un refus métier arrive avec son
 * `details.code`, exposé tel quel dans `ApiError.code`.
 */
import { currentLocale } from '@/i18n/locale-state';
import { REFUS_DU_SERVEUR } from '@/lib/issue-de-la-session'; // R18
import {
  cEstUneEcriture,
  cEstUneMaintenance,
  etatDepuisLeRefus,
} from '@/lib/maintenance'; // R32.5 (D293)
import { leverLaMaintenance, signalerUneMaintenance } from '@/lib/maintenance-store';

import { apiBaseUrl } from './base-url';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  setRefreshToken,
} from './token-store';
import { laSessionEstPerdue } from './session-events'; // D142 1B

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  /** L'id de corrélation de la requête : le même que dans les logs serveur
   *  et Sentry (le gateway propage `x-correlation-id` tel quel). */
  readonly correlationId: string | null;
  /** Le `details` COMPLET du refus (A146 : destiné au client) — les parcours
   *  OTP y lisent `attemptsLeft`, `locked`, `lockUntilSeconds`. */
  readonly details: Record<string, unknown> | null;
  /**
   * **Le CORPS du refus, pour ce qu'un serveur met en dehors de `details`.**
   *
   * A146 veut que ce qui est destiné au client vive dans `details`, et c'est la
   * règle. Mais le refus de maintenance de la passerelle porte `messages`
   * (le texte de l'administrateur, dans les deux langues) et
   * `retryAfterSeconds` au **premier niveau** — dette nommée dans D293, non
   * corrigée ici parce qu'elle touche la forme d'un refus que le **site** lit
   * aussi.
   *
   * *Une projection jette ce qu'elle ne déclare pas* (D102) : sans ce champ, le
   * mobile recevait le refus et perdait le texte et le délai.
   */
  readonly corps: Record<string, unknown> | null;

  constructor(
    status: number,
    message: string,
    code: string | null,
    correlationId: string | null,
    details: Record<string, unknown> | null = null,
    corps: Record<string, unknown> | null = null
  ) {
    super(message);
    this.name = 'ApiError';
    this.corps = corps;
    this.status = status;
    this.code = code;
    this.correlationId = correlationId;
    this.details = details;
  }
}

/**
 * Id de corrélation généré CÔTÉ CLIENT : le gateway n'en fabrique un que si
 * la requête n'en porte pas — en l'envoyant, l'app connaît l'id même quand la
 * réponse ne revient jamais (panne réseau). Pas un besoin cryptographique :
 * horodatage + aléa suffisent à corréler.
 */
function newCorrelationId(): string {
  return `mob-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export type SessionTokens = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresInSeconds: number;
};

/** Mémorise la paire reçue (login ou refresh) et réarme le circuit breaker. */
export async function storeSessionTokens(tokens: SessionTokens): Promise<void> {
  setAccessToken(tokens.accessToken);
  await setRefreshToken(tokens.refreshToken);
  lastRefreshFailureAt = null;
}

/* ── Refresh : vol unique + circuit breaker (même contrat que le web) ────── */

const REFRESH_FAILURE_COOLDOWN_MS = 30_000;
let lastRefreshFailureAt: number | null = null;
let refreshInFlight: Promise<boolean> | null = null;

function breakerOpen(): boolean {
  return (
    lastRefreshFailureAt !== null &&
    Date.now() - lastRefreshFailureAt < REFRESH_FAILURE_COOLDOWN_MS
  );
}

/**
 * **R18 — TROIS ISSUES, PARCE QU'IL Y EN A TROIS.** Ce rafraîchissement rendait
 * un booléen, et `refreshSession` jetait les jetons sur chaque `false`. Or son
 * `catch` réseau portait ce commentaire : *« Panne réseau : on n'invalide PAS la
 * session »* — **et le code faisait l'inverse**, parce qu'il rendait le même
 * `false` qu'un refus.
 *
 * > *Une intention n'est pas une garde* (D246).
 *
 *   · `refuse`      — le serveur a répondu « non » (401, 403). Une réponse.
 *   · `injoignable` — réseau coupé, 5xx, corps illisible. Un silence.
 *   · `ok`          — de nouveaux jetons sont en place.
 *
 * Un **200 sans jetons** est `injoignable` et non `refuse` : le serveur n'a pas
 * dit que le jeton était invalide, il a mal répondu. *On ne détruit une session
 * que sur une phrase, jamais sur un bredouillement.*
 */
type IssueDuRafraichissement = 'ok' | 'refuse' | 'injoignable';

async function doRefresh(): Promise<IssueDuRafraichissement> {
  const refreshToken = await getRefreshToken();
  // Rien à rafraîchir : il n'y a pas de session à perdre.
  if (refreshToken === null) return 'refuse';

  try {
    const response = await fetch(`${apiBaseUrl()}/auth/refresh`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${refreshToken}`,
        'x-token-delivery': 'body',
        'x-locale': currentLocale(),
      },
    });
    if (!response.ok) {
      return (REFUS_DU_SERVEUR as readonly number[]).includes(response.status)
        ? 'refuse'
        : 'injoignable';
    }

    const body = (await response.json()) as { tokens?: SessionTokens };
    if (!body.tokens) return 'injoignable';

    await storeSessionTokens(body.tokens);
    return 'ok';
  } catch {
    // Panne réseau : on n'invalide PAS la session — et depuis R18, c'est VRAI.
    return 'injoignable';
  }
}

/** Rafraîchit la session — un seul vol à la fois, les appels concurrents
 *  partagent la même promesse. Échec → jetons purgés + breaker armé. */
export async function refreshSession(): Promise<boolean> {
  if (breakerOpen()) return false;

  if (refreshInFlight === null) {
    refreshInFlight = doRefresh()
      .then(async (issue) => {
        if (issue === 'injoignable') {
          // **R18 — on arme le disjoncteur et on NE TOUCHE PAS aux jetons.**
          // Le serveur n'a pas dit non : il n'a rien dit. Jeter la session ici
          // déconnectait un membre parce que son réseau avait hésité une
          // seconde — et c'est ce que le commentaire de `doRefresh` prétendait
          // déjà ne pas faire.
          lastRefreshFailureAt = Date.now();
          return false;
        }
        if (issue === 'refuse') {
          lastRefreshFailureAt = Date.now();
          await clearTokens();
          // D142 1B — les jetons sont jetés ; il faut que l'APP l'apprenne.
          // Sans cette ligne, `SessionProvider` garde son `status` du montage
          // et l'app se croit connectée jusqu'au prochain démarrage.
          laSessionEstPerdue();
          return false;
        }
        return true;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

/* ── Le fetch de toutes les requêtes ─────────────────────────────────────── */

type ApiFetchOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  /** false = route publique : pas de Bearer, pas de cycle refresh. */
  requireAuth?: boolean;
};

async function rawFetch(
  path: string,
  options: ApiFetchOptions,
  correlationId: string
): Promise<Response> {
  const headers: Record<string, string> = {
    'x-locale': currentLocale(),
    'x-correlation-id': correlationId,
    ...options.headers,
  };
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (options.requireAuth !== false) {
    const access = getAccessToken();
    if (access) headers.authorization = `Bearer ${access}`;
  }
  return fetch(`${apiBaseUrl()}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function toApiError(response: Response, correlationId: string): Promise<ApiError> {
  let message = `HTTP ${response.status}`;
  let code: string | null = null;
  let details: Record<string, unknown> | null = null;
  let corps: Record<string, unknown> | null = null;
  try {
    const body = (await response.json()) as {
      message?: string;
      details?: Record<string, unknown>;
    };
    corps = body as Record<string, unknown>;
    if (typeof body.message === 'string') message = body.message;
    if (body.details !== null && typeof body.details === 'object') {
      details = body.details;
      if (typeof body.details.code === 'string') code = body.details.code;
    }
  } catch {
    // Corps non-JSON (504 du gateway…) : on garde le statut.
  }
  return new ApiError(response.status, message, code, correlationId, details, corps);
}

/**
 * Appel API. Sur un 401 d'une route authentifiée : UN refresh partagé, puis
 * une (seule) relance de la requête — jamais de boucle. La relance porte le
 * MÊME id de corrélation : les deux lignes serveur racontent un seul geste.
 */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const correlationId = newCorrelationId();
  let response = await rawFetch(path, options, correlationId);

  if (response.status === 401 && options.requireAuth !== false) {
    const refreshed = await refreshSession();
    if (!refreshed) throw await toApiError(response, correlationId);
    response = await rawFetch(path, options, correlationId);
  }

  if (!response.ok) {
    const erreur = await toApiError(response, correlationId);
    /**
     * **R32.5 (D293) — LA MAINTENANCE SE RÉAGIT, ELLE NE SE SONDE PAS.**
     *
     * La passerelle refuse toute écriture avec 503 `MAINTENANCE` ; ce refus
     * arrive ici, et c'était le seul endroit de l'app qui le voyait sans le
     * lire. *Copier le sondage du site (60 s, 15 s en maintenance) serait de
     * la batterie dépensée pour une information qu'on reçoit déjà.*
     *
     * Le texte vient du serveur, dans la langue du lecteur — *un texte servi
     * par le serveur se lit, il ne se remplace pas.*
     */
    if (cEstUneMaintenance(erreur)) {
      signalerUneMaintenance(etatDepuisLeRefus(erreur.corps, currentLocale()));
    }
    throw erreur;
  }

  /**
   * **ET LA LEVÉE S'OBSERVE PAR LE MÊME CANAL.** Une ÉCRITURE qui réussit
   * prouve que la maintenance est finie. Les lectures ne comptent pas : elles
   * passaient déjà pendant la maintenance, donc leur succès ne prouve rien —
   * *un signal qui vaut dans les deux états n'est pas un signal.*
   */
  if (cEstUneEcriture(options.method)) leverLaMaintenance();

  return (await response.json()) as T;
}

/**
 * **Le CORPS TEL QUEL, et un en-tête choisi.** (R24.5, D279)
 *
 * `apiFetch` rend du JSON analysé, ce qui convient à tout l'app sauf à une
 * chose : un **document que le membre emporte**. L'export RGPD est servi avec
 * `Content-Disposition: attachment` et un JSON mis en forme par le serveur ;
 * l'analyser puis le réécrire en `JSON.stringify(…, null, 2)` donnerait un
 * fichier *presque* identique et ferait du client une **seconde autorité sur le
 * format** d'une pièce que le membre garde et pourra opposer.
 *
 * > *Un export est une pièce : on la transmet, on ne la recompose pas.*
 *
 * ── POURQUOI ICI ET PAS DANS UN SECOND CLIENT ───────────────────────────────
 * Parce que tout ce qui précède doit s'appliquer à l'identique : le vol de
 * refresh UNIQUE partagé, le circuit breaker, l'id de corrélation, et surtout
 * `toApiError` — un refus arrive en JSON même sur cette route, et c'est lui qui
 * porte `details.code`. **Un second client aurait réimplémenté les quatre, et
 * deux clients dérivent** (D110, transposée au réseau).
 *
 * *Et le site a déjà payé ce piège dans l'autre sens* : avec
 * `responseType: "blob"`, un 403 `SUDO_REQUIRED` arrivait lui aussi en Blob, le
 * code n'était jamais lu, la porte ne s'ouvrait pas et l'export était
 * inutilisable (ANO-WEB-09). Ici le refus passe par le chemin normal, donc le
 * piège n'existe pas — *une forme qui rend un cas impossible vaut mieux qu'une
 * garde qui le rattrape.*
 */
export async function apiFetchTexte(
  path: string,
  options: ApiFetchOptions = {},
  enTeteVoulu = 'content-disposition'
): Promise<{ texte: string; enTete: string | null }> {
  const correlationId = newCorrelationId();
  let response = await rawFetch(path, options, correlationId);

  if (response.status === 401 && options.requireAuth !== false) {
    const refreshed = await refreshSession();
    if (!refreshed) throw await toApiError(response, correlationId);
    response = await rawFetch(path, options, correlationId);
  }

  if (!response.ok) throw await toApiError(response, correlationId);
  return { texte: await response.text(), enTete: response.headers.get(enTeteVoulu) };
}
