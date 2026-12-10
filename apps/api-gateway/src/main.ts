import { verifierLaFraicheurDuClient } from "@packages/libs/prisma/verifier-la-fraicheur";
import { redigerLUrl } from "@packages/libs/journal/url-sans-adresse"; // D263
import express from 'express';
import cors from 'cors';
import proxy from "express-http-proxy";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { currentMaintenance, maintenanceCheckError, maintenanceMiddleware, publicMaintenanceHandler } from "./libs/maintenance";
import { origineAutorisee, REFUS_ORIGINE } from "./libs/origins";
import { aggregateStatus, probeService, serviceEntries, toPublicBody, type PublicStatusBody } from "@packages/libs/health"; // D70
import cookieParser from "cookie-parser";
import { randomUUID } from "crypto";
import jwt from "jsonwebtoken";
import { rateLimitMax, resolveRateLimits } from "@packages/middleware/rate-limit-tier"; // A147

// D234 — la passerelle lit elle aussi la base (les paramètres de maintenance,
// `libs/maintenance.ts`). Le client Prisma étant généré DANS node_modules, hors
// de git, un changement de branche ne le met pas à jour : périmé, il fait
// échouer la première lecture sans jamais nommer la cause. On refuse de
// démarrer, à la place. *Une garde qu'un service peut oublier d'appeler est une
// garde qui protège cinq services sur six* — d'où le balayage qui l'exige ici
// aussi, bien que ce service ne soit pas un service métier.
verifierLaFraicheurDuClient("api-gateway");

const app = express();

// Recette 01-WEB chapitre 7 : une origine refusée est un 403 `ORIGIN_NOT_ALLOWED`, plus un 500 (voir libs/origins.ts).
app.use((req, res, next) => {
  if (origineAutorisee(req.headers.origin)) return next();
  return res.status(403).json(REFUS_ORIGINE);
});

app.use(
  cors({
    // Le refus a déjà eu lieu ci-dessus : ici, toute origine qui arrive est autorisée.
    origin: (origin, callback) => callback(null, origineAutorisee(origin)),
    credentials: true,
    // ANO-WEB-82 (recette 5.25) : sans cette ligne, le navigateur CACHE `Content-Disposition` au client
    // (CORS n'expose que six en-têtes par défaut) — l'export de données se téléchargeait sous le nom de
    // repli « yamba-mes-donnees.json », sans la date que le serveur avait mise.
    exposedHeaders: ["Content-Disposition", "x-correlation-id"],
  })
);

// ─── Correlation ID (B1 — template service) ──
// Posé à l'ENTRÉE du système : si le client n'en fournit pas, on en
// génère un. express-http-proxy transmet les headers → tous les
// services en aval (auth, trip, deal) reçoivent le même ID.
// deal-service (pino-http) le reprend et le renvoie dans sa réponse.
app.use((req, _res, next) => {
  if (!req.headers["x-correlation-id"]) {
    req.headers["x-correlation-id"] = randomUUID();
  }
  next();
});

/**
 * **D263 — LE JOURNAL NE PORTE AUCUNE ADRESSE.**
 *
 * Le format `dev` de morgan est `:method :url :status …`, et son jeton `:url`
 * rend `req.originalUrl` — **query string comprise** (lu dans le paquet
 * installé, `morgan/index.js:252`). L'autocomplétion de lieux étant un GET dont
 * le texte tapé est un paramètre d'URL, **chaque frappe d'une adresse était
 * écrite en clair** dans le journal du gateway.
 *
 * On ne retire pas le journal : on rédige la VALEUR des paramètres qui
 * désignent un lieu, et on garde le nom. Le chemin, le verbe, le statut et le
 * temps de réponse sont intacts — *rédiger n'est pas effacer*, et un journal
 * illisible remplace un défaut de confidentialité par un défaut de diagnostic.
 */
morgan.token("url", (req) => redigerLUrl((req as { originalUrl?: string; url?: string }).originalUrl ?? (req as { url?: string }).url ?? ""));
app.use(morgan("dev"));
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ limit: "100mb", extended: true }));
app.use(cookieParser());
app.set("trust proxy", 1);

// D70 1A — sonde publique du moniteur externe : AVANT le limiteur (cache 10 s à la place).
// 200 = ok / maintenance planifiée ; 503 = degraded (un service sans Mongo ou Redis) / down (un service muet).
const STATUS_CACHE_MS = 10_000;
let statusCache: { at: number; body: PublicStatusBody; httpStatus: 200 | 503 } | null = null;
app.get("/api/status", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (statusCache && Date.now() - statusCache.at < STATUS_CACHE_MS) return res.status(statusCache.httpStatus).json(statusCache.body);
  const [probes, maintenance] = await Promise.all([Promise.all(serviceEntries().map((e) => probeService(e))), currentMaintenance()]);
  const verdict = aggregateStatus(probes, maintenance.enabled);
  statusCache = { at: Date.now(), body: toPublicBody(verdict.status, probes), httpStatus: verdict.httpStatus };
  return res.status(statusCache.httpStatus).json(statusCache.body);
});

// Apply rate limiting
// A147 — `req.user` n'existe JAMAIS au gateway (aucune authentification n'y tourne) :
// la branche « connecté » était morte et tout le monde subissait le plafond anonyme.
// On vérifie la signature du jeton de session : une empreinte HMAC, non falsifiable.
const verifySessionToken = (token: string): boolean => {
  const secret = process.env.ACCESS_TOKEN_SECRET;
  if (!secret) return false;
  try {
    jwt.verify(token, secret);
    return true;
  } catch {
    return false;
  }
};

const rateLimits = resolveRateLimits(process.env); // défauts 100 / 1 000, surchargeables (poste de recette)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: (req: any) => rateLimitMax(req, verifySessionToken, rateLimits),
  message: { error: "Too many requests, please try again later!" },
  standardHeaders: true,
  skipFailedRequests: true,
  validate: false,
});

app.use(limiter);

// C-PR8c (D64) — santé du gateway (même forme que les services) et mode maintenance
app.get('/gateway-health', async (_req, res) => {
  const state = await currentMaintenance();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ status: 'ok', service: 'api-gateway', version: process.env.APP_VERSION ?? process.env.GIT_SHA ?? 'dev', uptimeSeconds: Math.floor(process.uptime()), checks: { maintenance: { ok: !state.enabled, ms: 0, error: maintenanceCheckError(state) } }, at: new Date().toISOString() });
});
app.get('/api/maintenance', publicMaintenanceHandler());
app.use(maintenanceMiddleware());

// ─── Trip Service (port 6002) ────────────────
// /api/trips/* → trip-service reçoit /trips/*
app.use(
  "/api/trips",
  proxy("http://localhost:6002", {
    proxyReqPathResolver: (req) => `/trips${req.url}`,
    // D80 — express-http-proxy n'ajoute PAS l'IP du client aux requêtes proxifiées : le
    // gateway la pose (et ÉCRASE ce qu'un client aurait mis — l'en-tête est infalsifiable
    // à travers nous). `req.ip` honore le `trust proxy` posé plus haut (proxy Next D48).
    // trip-service s'en sert UNIQUEMENT pour l'ancrage hors-ligne du flux (jamais journalisée).
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers = { ...proxyReqOpts.headers, "x-client-ip": srcReq.ip ?? "" };
      return proxyReqOpts;
    },
  })
);

// ─── Places (port 6002) ──────────────────────
// A211 — /api/places/* → trip-service reçoit /places/*
// Le relais d'autocomplétion : la clé Google vit côté serveur, jamais dans
// un bundle (une clé embarquée est extractible, donc facturable par
// n'importe qui ; et une clé restreinte par referer est de toute façon
// refusée à un `fetch` natif, qui n'en envoie pas).
app.use(
  "/api/places",
  proxy("http://localhost:6002", {
    proxyReqPathResolver: (req) => `/places${req.url}`,
  })
);

// ─── Upload Service (port 6002) ──────────────
// /api/uploads/* → trip-service reçoit /uploads/*
app.use(
  "/api/uploads",
  proxy("http://localhost:6002", {
    proxyReqPathResolver: (req) => `/uploads${req.url}`,
  })
);

// ─── Deal Service (port 6003) ────────────────
// ⚠️ Déclarés AVANT le catch-all auth ("/") — sinon /api/deals
// partirait vers auth-service.
// /api/deals/* → deal-service reçoit /deals/*
app.use(
  "/api/deals",
  proxy("http://localhost:6003", {
    proxyReqPathResolver: (req) => `/deals${req.url}`,
  })
);

// /api/me/bookings/* → deal-service reçoit /me/bookings/*
// (liste "Mes envois" côté Expéditeur — PR3)
app.use(
  "/api/me/bookings",
  proxy("http://localhost:6003", {
    proxyReqPathResolver: (req) => `/me/bookings${req.url}`,
  })
);

// /api/me/deals/* → deal-service reçoit /me/deals/*
// (deals reçus côté Voyageur, tous trajets — A44)
app.use(
  "/api/me/deals",
  proxy("http://localhost:6003", {
    proxyReqPathResolver: (req) => `/me/deals${req.url}`,
  })
);

// /api/track/:token → deal-service reçoit /track/:token (D69 — page destinataire, SANS session, limiteur anonyme)
app.use(
  "/api/track",
  proxy("http://localhost:6003", {
    proxyReqPathResolver: (req) => `/track${req.url}`,
  })
);

// /api/admin/disputes/* → deal-service reçoit /admin/disputes/* (chantier C, D54)
// Le reste de /api/admin/* (me, audit) et /api/auth/admin/* → auth-service (catch-all).
app.use(
  "/api/admin/disputes",
  proxy("http://localhost:6003", {
    proxyReqPathResolver: (req) => `/admin/disputes${req.url}`,
  })
);

// /api/admin/alerts → deal-service (C-PR6b, D59)
app.use(
  "/api/admin/alerts",
  proxy("http://localhost:6003", {
    proxyReqPathResolver: (req) => `/admin/alerts${req.url}`,
  })
);

// /api/admin/finances/*, /api/admin/deals/* → deal-service reçoit /admin/… (C-PR5, D58)
app.use(
  "/api/admin/finances",
  proxy("http://localhost:6003", {
    proxyReqPathResolver: (req) => `/admin/finances${req.url}`,
  })
);
app.use(
  "/api/admin/deals",
  proxy("http://localhost:6003", {
    proxyReqPathResolver: (req) => `/admin/deals${req.url}`,
  })
);

// /api/admin/trips/*, /api/admin/tickets/* → trip-service reçoit /admin/… (C-PR4, D57)
app.use(
  "/api/admin/trips",
  proxy("http://localhost:6002", {
    proxyReqPathResolver: (req) => `/admin/trips${req.url}`,
  })
);
app.use(
  "/api/admin/tickets",
  proxy("http://localhost:6002", {
    proxyReqPathResolver: (req) => `/admin/tickets${req.url}`,
  })
);

// /api/admin/conversations/* → message-service reçoit /admin/conversations/* (F-PR3, D61 7A)
app.use(
  "/api/admin/conversations",
  proxy("http://localhost:6005", {
    proxyReqPathResolver: (req) => `/admin/conversations${req.url}`,
  })
);

// /api/messages/* → message-service :6005 (chantier F, D61). Frontière stable : le jour où
// ce service change de forme, seule cette ligne bouge, jamais les clients.
app.use(
  "/api/messages",
  proxy("http://localhost:6005", {
    proxyReqPathResolver: (req) => `/messages${req.url}`,
  })
);

// /api/me/wallet → deal-service reçoit /me/wallet
// (Finances : portefeuille Voyageur + paiements Expéditeur — A83)
app.use(
  "/api/me/wallet",
  proxy("http://localhost:6003", {
    proxyReqPathResolver: (req) => `/me/wallet${req.url}`,
  })
);

// ─── Notification Service (port 6004) ───────
// ⚠️ Déclaré AVANT le catch-all auth ("/") — sinon /api/me/notifications
// partirait vers auth-service (leçon squelette deal, PR1).
app.use(
  "/api/me/notifications",
  proxy("http://localhost:6004", {
    proxyReqPathResolver: (req) => `/me/notifications${req.url}`,
  })
);

// D35 3A — webhooks du fournisseur d'email → notification-service (reçoit /webhooks/email/*)
app.use(
  "/api/webhooks/email",
  proxy("http://localhost:6004", {
    proxyReqPathResolver: (req) => `/webhooks/email${req.url}`,
  })
);

// ─── Auth Service (port 6001) — catch-all ────
// /api/auth/*, /api/carrier/* → auth-service
//
// D158 1F — L'IP DU CLIENT TRAVERSE, ELLE AUSSI. `express-http-proxy` ne la transmet
// pas : sans cette ligne, auth-service voit l'IP du GATEWAY (127.0.0.1) pour tout le
// monde, et un limiteur « par IP » monté là-bas serait en réalité un limiteur GLOBAL —
// le vingtième visiteur de l'heure refusé à cause des dix-neuf précédents. Un garde-fou
// qui confond tous ses sujets ne protège pas : il punit au hasard.
//
// Même forme qu'en D80 pour trip-service, et même propriété : la valeur ÉCRASE ce qu'un
// client aurait mis, donc l'en-tête est infalsifiable à travers nous.
app.use(
  "/",
  proxy("http://localhost:6001", {
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers = { ...proxyReqOpts.headers, "x-client-ip": srcReq.ip ?? "" };
      return proxyReqOpts;
    },
  })
);

// Recette 02-ADMIN § 5.23 (lot c) — un service arrêté donnait « 500 Internal Server Error » en HTML : le back-office ne
// pouvait pas distinguer « le service est tombé » d'« il a répondu une erreur ». Connexion refusée / coupée / expirée → 502
// `UPSTREAM_UNREACHABLE` (JSON, jamais l'adresse interne) ; toute autre erreur suit son cours.
const UPSTREAM_DOWN = new Set(["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH", "ENOTFOUND"]);
app.use((err: { code?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!err || !UPSTREAM_DOWN.has(err.code ?? "") || res.headersSent) return next(err);
  return res.status(502).json({ message: "The upstream service is unreachable.", details: { code: "UPSTREAM_UNREACHABLE" } });
});

const port = process.env.PORT || 8080;
const server = app.listen(port, () => {
  console.log(`API Gateway listening at http://localhost:${port}`);
});
server.on('error', console.error);
