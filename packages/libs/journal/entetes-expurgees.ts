/**
 * entetes-expurgees.ts — UN JETON NE SORT JAMAIS DANS UN JOURNAL (R73.3, D263 bis)
 * ===================================================================================
 * **LE DÉFAUT, MESURÉ LE 18/12/2026 : les jetons de session partaient en clair
 * dans les journaux de trois services, à CHAQUE requête.**
 *
 * `deal-service`, `notification-service` et `message-service` montent
 * `pinoHttp({ logger })` sans `redact`. Éprouvé avec la configuration EXACTE du
 * dépôt (pino `{ name, level }` + `genReqId`, sortie capturée dans un flux) :
 *
 * ```
 * {"level":30,…,"req":{"id":"abc","method":"POST","url":"/bookings",
 *   "headers":{"cookie":"access_token=JETON_SECRET_123; refresh_token=AUTRE_SECRET",
 *              "authorization":"Bearer JETON_PORTEUR_456"},…
 * ```
 *
 * La cause n'est pas une négligence d'écriture : **c'est le comportement par
 * DÉFAUT**. `pino-http` sérialise la requête avec `pino.stdSerializers.req`,
 * qui rend `{ id, method, url, headers, remoteAddress, remotePort }` —
 * **`headers` en entier**. *Un défaut qui vient d'un défaut-par-défaut ne se
 * voit dans aucune revue de code : il n'y a rien à lire.*
 *
 * ── CE MODULE EST LA SECONDE MOITIÉ DE D263 ─────────────────────────────────
 * D263 (R16.4) a fermé le chemin de l'**URL** — une adresse tapée partait en
 * clair à chaque frappe — et a posé `url-sans-adresse.ts`, juste à côté. **Le
 * chemin des EN-TÊTES n'a jamais été fermé**, et c'est lui qui porte
 * `access_token` et `refresh_token`. *Une doctrine fermée sur un chemin reste
 * ouverte sur l'autre tant que personne ne regarde le second.*
 *
 * ── ET POURQUOI UNE FABRIQUE PARTAGÉE, ET PAS TROIS CORRECTIONS ─────────────
 * Les trois services configuraient pino **séparément**, et **ils divergeaient
 * déjà** : `deal` et `notification` passent l'identifiant de corrélation par
 * `genReqId` (champ `reqId`), `message` par `customProps` (champ
 * `correlationId`). **Tracer une requête à travers la plateforme demandait donc
 * de chercher DEUX noms de champs.** *Une même règle écrite trois fois diverge*
 * — corriger trois fois aurait reconduit la divergence.
 *
 * ── ⚠️ POURQUOI CE FICHIER NE S'APPELLE PAS « …-sans-secret » ───────────────
 * Il s'est appelé ainsi pendant une heure, et **le contrôle REQUIS `Anti-fuite
 * (fichiers sensibles)` l'a refusé** : son motif attrape **tout chemin contenant
 * `secret`** (`git ls-files | grep -iE '…|secret|…'`). Un fichier qui parle de
 * ne pas laisser fuiter des secrets était donc signalé **comme fichier de
 * secrets, par son nom.**
 *
 * **La garde n'a pas été assouplie pour accommoder un nom de fichier** — c'est
 * le nom qui a changé. *Élargir une garde de sécurité pour faire passer son
 * propre code est le plus court chemin vers une garde qui ne garde plus rien.*
 */

import { randomUUID } from "node:crypto";
import pino from "pino";

/** La marque laissée à la place d'un secret. La même que celle de D263. */
export const MARQUE_DE_REDACTION = "[rédigé]";

/**
 * Les chemins expurgés, sur la requête ET sur la réponse.
 *
 * ⚠️ **`set-cookie` compte autant que `cookie`**, et on l'oublie plus
 * facilement : c'est la RÉPONSE de `/auth/login` qui pose les jetons, donc la
 * ligne de journal d'une connexion réussie les contient tous les deux.
 *
 * Les clés d'en-tête sont **minuscules** — Node les normalise ainsi, et un
 * chemin en `Cookie` ne redacterait rien du tout, en silence.
 */
export const CHEMINS_REDIGES: readonly string[] = [
  "req.headers.cookie",
  "req.headers.authorization",
  "req.headers['proxy-authorization']",
  "req.headers['x-api-key']",
  "req.headers['stripe-signature']",
  "res.headers['set-cookie']",
];

/**
 * ⚠️ **CE QUI N'EST PAS EXPURGÉ, ET LA DÉCISION EST ÉCRITE.**
 *
 * `remoteAddress` — l'adresse IP — **reste**. C'est une donnée personnelle, et
 * c'est délibéré : ce dépôt la conserve déjà explicitement sur chaque session
 * de membre (`device` / `ip` / `userAgent`, consultables et révocables par le
 * membre), parce qu'elle sert à reconnaître un accès anormal. *Une donnée
 * conservée ailleurs avec sa raison ne devient pas un défaut dans un journal* —
 * mais elle doit être nommée, pas subie, d'où cette ligne.
 *
 * L'**URL** n'est pas expurgée ici : elle l'est déjà par `redigerLUrl`
 * (D263), côté gateway et côté Sentry. *On ne double pas une garde existante.*
 */
export const NON_REDIGE_ET_ASSUME: Readonly<Record<string, string>> = {
  "req.remoteAddress":
    "l'IP est déjà conservée avec sa raison sur chaque session de membre (device/ip/userAgent, révocables) : elle sert à reconnaître un accès anormal",
  "req.url":
    "déjà expurgée par redigerLUrl (D263) sur les deux chemins qui la sortaient — le morgan du gateway et Sentry ; on ne double pas une garde existante",
};

/**
 * La fabrique du journal d'un service : **un seul endroit où `redact` est posé**.
 *
 * *Une source de vérité que l'on n'importe pas est un commentaire* (D110) — ici
 * elle est importée par les services, donc la redaction ne peut plus être
 * oubliée par l'un d'eux.
 */
export function journalDeService(nom: string, destination?: pino.DestinationStream) {
  const options: pino.LoggerOptions = {
    name: nom,
    level: process.env.LOG_LEVEL || "info",
    redact: { paths: [...CHEMINS_REDIGES], censor: MARQUE_DE_REDACTION },
  };
  // ⚠️ La destination est injectable UNIQUEMENT pour que la fiche éprouve
  // cette configuration-ci, et non une copie : *quand un module est éprouvable
  // tel quel, on ne l'imite pas.* Les services n'en passent jamais.
  return destination ? pino(options, destination) : pino(options);
}

/**
 * L'identifiant de corrélation, **sous UN seul nom de champ**.
 *
 * Il réutilise l'en-tête entrant (le gateway le génère et le propage), sinon en
 * génère un, et le **renvoie au client** pour que le support puisse le citer.
 * Rendu comme `reqId` par `pino-http`, parce que c'est le champ que deux
 * services sur trois utilisaient déjà — *on aligne sur l'usage majoritaire, pas
 * sur le dernier écrit.*
 */
export function identifiantDeCorrelation(
  req: { headers: Record<string, unknown> },
  res: { setHeader: (nom: string, valeur: string) => void }
): string {
  const entrant = req.headers["x-correlation-id"];
  const id = typeof entrant === "string" && entrant !== "" ? entrant : randomUUID();
  req.headers["x-correlation-id"] = id;
  res.setHeader("x-correlation-id", id);
  return id;
}
