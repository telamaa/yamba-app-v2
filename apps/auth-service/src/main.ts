import { initSentry } from "@packages/error-handler";
// C-PR3 (D56 7A) — Sentry : inerte sans SENTRY_DSN ; 5xx tagués du service et de l'identifiant de corrélation.
import { verifierLaFraicheurDuClient } from "@packages/libs/prisma/verifier-la-fraicheur";
initSentry("auth-service");
// D234 — le client Prisma est généré DANS node_modules, hors de git : un
// changement de branche ne le met pas à jour. Périmé, il fait échouer la
// PREMIÈRE écriture avec un message qui ne nomme jamais la cause (mesuré le
// 06/12 : dix-huit 500 sur POST /api/trips). On refuse de démarrer, à la place.
verifierLaFraicheurDuClient("auth-service");
import express from 'express';
import { pinoHttp } from "pino-http";
import { identifiantDeCorrelation, journalDeService } from "@packages/libs/journal/entetes-expurgees";
import cors from "cors";
import cookieParser from "cookie-parser";
import { errorMiddleware, notFoundHandler } from "@packages/error-handler/error-middleware";
import router from "./routes/auth.router";
import carrierRouter from "./routes/carrier.router";
import userPublicRouter from "./routes/user-public.router";
import savedRouteRouter from "./routes/saved-route.router";
import adminRouter from "./routes/admin.router";
import { healthHandler, mongoCheck, redisCheck } from "@packages/libs/health";
import { buildOpenApiDocument } from "./openapi/build-openapi"; // A145
import { startOnboardingReminderCron } from "./cron/onboarding-reminder.cron"; // A148
import { startRetentionCron } from "./cron/retention.cron"; // D158 1G
import prisma from "@packages/libs/prisma";
import redis from "@packages/libs/redis";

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
const logger = journalDeService("auth-service");
app.use(pinoHttp({ logger, genReqId: identifiantDeCorrelation }));
app.use(
  cors({
    origin: ["http://localhost:3000", "http://192.168.1.155:3000"],
    allowedHeaders: ["Authorization", "Content-Type"],
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());

app.get('/', (req, res) => {
  res.send({ 'message': 'Hello Auth API'});
});
app.get("/health", healthHandler("auth-service", { mongo: mongoCheck(prisma), redis: redisCheck(redis) })); // D64 3A

// A145 — OpenAPI 3.1 GÉNÉRÉ depuis les schémas Zod (D3), construit une fois au boot ;
// un test exige que chaque route montée soit documentée. Visionneuse Scalar (CDN).
const openApiDocument = buildOpenApiDocument();
app.get("/openapi.json", (_req, res) => {
  res.json(openApiDocument);
});
app.get("/docs", (_req, res) => {
  res.type("html").send(`<!doctype html>
<html>
<head><title>Yamba — Auth Service API</title><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body><script id="api-reference" data-url="/openapi.json"></script><script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script></body>
</html>`);
});

// Routes
app.use("/api", router);
app.use("/api", carrierRouter);
app.use("/api", userPublicRouter);
app.use("/api", savedRouteRouter);
app.use("/api", adminRouter); // chantier C (D54) — /auth/admin/*, /admin/*

app.use(notFoundHandler); // ANO-ADM-27 — route inconnue : 404 JSON ROUTE_NOT_FOUND, jamais la page HTML d'Express
app.use(errorMiddleware);

const port = process.env.PORT || 6001;
const server = app.listen(port, () => {
  console.log(`Auth service is running at http://localhost:${port}/api`);

// A148 — rappels d'onboarding Voyageur (24 h / 72 h / 7 j) : le cron existait mais
// n'était démarré nulle part. Battement D64 4A, coupable par variable d'environnement.
const onboardingReminderEnabled = process.env.ONBOARDING_REMINDER_CRON_ENABLED !== "false";
if (onboardingReminderEnabled) {
  startOnboardingReminderCron();
  console.log("[auth-service] Onboarding reminder cron started (hourly)");
} else {
  console.log("Onboarding reminder cron disabled (ONBOARDING_REMINDER_CRON_ENABLED=false)");
}

// D158 1G — purge nocturne du journal d'authentification des membres. Coupable par
// variable d'environnement, comme les deux autres purges du dépôt : un poste de recette
// qui veut garder ses traces doit pouvoir l'arrêter sans toucher au code.
if (process.env.RETENTION_CRON_ENABLED !== "false") {
  startRetentionCron();
} else {
  console.log("Retention cron disabled (RETENTION_CRON_ENABLED=false)");
}
});

server.on("error", (err) => {
  console.log("Server Error:", err);
});
