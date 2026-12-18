import { initSentry } from "@packages/error-handler";
import adminRouter from "./routes/admin.router";
// C-PR3 (D56 7A) — Sentry : inerte sans SENTRY_DSN ; 5xx tagués du service et de l'identifiant de corrélation.
import { verifierLaFraicheurDuClient } from "@packages/libs/prisma/verifier-la-fraicheur";
initSentry("trip-service");
// D234 — le client Prisma est généré DANS node_modules, hors de git : un
// changement de branche ne le met pas à jour. Périmé, il fait échouer la
// PREMIÈRE écriture avec un message qui ne nomme jamais la cause (mesuré le
// 06/12 : dix-huit 500 sur POST /api/trips). On refuse de démarrer, à la place.
verifierLaFraicheurDuClient("trip-service");
import express from 'express';
import { pinoHttp } from "pino-http";
import { identifiantDeCorrelation, journalDeService } from "@packages/libs/journal/entetes-expurgees";
// Cron quotidien : PUBLISHED/PAUSED → COMPLETED (arrivée + 24h)
import { startCompleteTripsCron } from "./cron/complete-trips.cron";
// D198 — Cron quotidien : prévient une alerte à J-7, l'éteint à l'échéance.
import { startSavedRouteExpiryCron } from "./cron/saved-route-expiry.cron";
import cors from "cors";
import cookieParser = require("cookie-parser");
import { errorMiddleware, notFoundHandler } from "@packages/error-handler/error-middleware";
import tripRouter from "./routes/trip.router";
import uploadRouter from "./routes/upload.routes";
import placesRouter from "./routes/places.router"; // A211 — autocomplétion de villes (clé Google côté serveur)
import { healthHandler, mongoCheck, redisCheck } from "@packages/libs/health";
import prisma from "@packages/libs/prisma";
import redis from "@packages/libs/redis";
// Chantier 0 (D3) — OAS 3.1 généré depuis @packages/api-contracts
import { buildOpenApiDocument } from "./openapi/build-openapi";

const app = express();

// R73.3 ② (D363) — LE JOURNAL STRUCTURÉ ARRIVE ENFIN ICI, ET IL ARRIVE EXPURGÉ.
//
// Ce service n'avait AUCUN journal structuré. Mesuré le 18/12/2026 : il
// s'exprimait par `console.*` — et c'est celui qui porte l'authentification,
// les sessions d'administration, le journal d'audit et le RGPD. Une requête
// qui le traversait était donc **intraçable** : le gateway génère pourtant un
// `x-correlation-id` et trois autres services le propagent déjà.
//
// ⛔ **L'ordre de ce lot n'est pas un détail** : brancher `pinoHttp` AVANT
// R73.3 ① aurait écrit les identifiants de connexion de chaque membre dans les
// journaux du service qui les délivre — `pino-http` sérialise les en-têtes EN
// ENTIER par défaut. La fabrique partagée pose `redact` en un seul endroit.
//
// Monté EN PREMIER, avant CORS : une requête que CORS refuse doit se voir elle
// aussi, sinon le journal ne montre que ce qui a réussi.
const logger = journalDeService("trip-service");
app.use(pinoHttp({ logger, genReqId: identifiantDeCorrelation }));
app.use(
  cors({
    origin: ["http://localhost:3000"],
    allowedHeaders: ["Authorization", "Content-Type"],
    credentials: true,
  })
);
app.use(express.json({ limit: "100mb" }));
app.use(cookieParser());

app.get("/", (req, res) => {
  res.send({ message: "Hello Trip API" });
});
app.get("/health", healthHandler("trip-service", { mongo: mongoCheck(prisma), redis: redisCheck(redis) })); // D64 3A

// OpenAPI 3.1 (source de vérité : Zod) — construit une fois au démarrage.
const openApiDocument = buildOpenApiDocument();
app.get("/openapi.json", (req, res) => {
  res.json(openApiDocument);
});

// Visionneuse de doc (Scalar via CDN, zéro dépendance npm) : lit le
// document vivant ci-dessus, donc toujours à jour par construction —
// contrairement au Swagger legacy retiré au Lot C, qui mentait.
app.get("/docs", (req, res) => {
  res.type("html").send(`<!doctype html>
<html>
<head>
  <title>Yamba — Trip Service API</title>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body>
  <script id="api-reference" data-url="/openapi.json"></script>
  <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
</body>
</html>`);
});

// Routes
app.use("/trips", tripRouter);
app.use("/uploads", uploadRouter);
app.use("/places", placesRouter); // A211 — relais Places : la clé ne quitte jamais le serveur
app.use("/admin", adminRouter); // C-PR4 (D57) — trajets, masquage, billets

app.use(notFoundHandler); // ANO-ADM-27 — route inconnue : 404 JSON ROUTE_NOT_FOUND, jamais la page HTML d'Express
app.use(errorMiddleware);

const port = process.env.PORT || 6002;
const server = app.listen(port, () => {
  console.log(`Trip service running at http://localhost:${port}`);
  console.log(`OpenAPI 3.1 at http://localhost:${port}/openapi.json`);
  console.log(`API docs at http://localhost:${port}/docs`);
  startCompleteTripsCron();
  startSavedRouteExpiryCron();
});

server.on("error", (err) => {
  console.log("Server Error:", err);
});
