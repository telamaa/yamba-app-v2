import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PassThrough } from "node:stream";
import { EventEmitter } from "node:events";
import { pinoHttp } from "pino-http";
// R64 — le dépouilleur n'a qu'un DOMICILE, et c'est son alias dédié :
// `@packages/libs/source/...` est une seconde orthographe du même chemin, et la
// garde de R64 la refuse. *Un domicile unique ne l'est pas s'il a deux adresses.*
import { sansCommentaires } from "@packages/source/sans-commentaires";

/** La racine du dépôt, au niveau du MODULE : les `describe` ont leur propre portée. */
const RACINE_SERVICES = resolve(__dirname, "../../..");

import {
  CHEMINS_REDIGES,
  identifiantDeCorrelation,
  journalDeService,
  MARQUE_DE_REDACTION,
  NON_REDIGE_ET_ASSUME,
} from "@packages/libs/journal/entetes-expurgees";

/**
 * journal-expurge.spec.ts — UN JETON NE SORT JAMAIS DANS UN JOURNAL (R73.3).
 * ==============================================================================
 * **LE DÉFAUT MESURÉ LE 18/12/2026** : `deal-service`,
 * `notification-service` et `message-service` montaient `pinoHttp({ logger })`
 * sans `redact`, et écrivaient donc **à chaque requête** :
 *
 * ```
 * "headers":{"cookie":"access_token=…; refresh_token=…","authorization":"Bearer …"}
 * ```
 *
 * La cause est le comportement **par DÉFAUT** de `pino-http`, qui sérialise la
 * requête avec `pino.stdSerializers.req` — en-têtes compris. *Un défaut qui
 * vient d'un défaut-par-défaut ne se voit dans aucune revue : il n'y a rien à
 * lire.* D'où une fiche qui ne lit pas le code mais **le journal PRODUIT**.
 *
 * ── CES FICHES JOUENT LE VRAI `pino-http`, PAS UNE IMITATION ────────────────
 * *Quand un module est éprouvable tel quel, on ne l'imite pas* (leçon payée en
 * R74 sur un jeu d'essai). Le middleware réel est monté sur une fausse requête
 * et la sortie est capturée dans un flux : ce qui est vérifié est **la ligne
 * écrite**, pas l'intention du code.
 */

/** Monte le VRAI middleware sur la VRAIE fabrique, et rend la ligne produite. */
async function ligneDeJournal(
  entetes: Record<string, string>,
  entetesDeReponse: Record<string, string> = {}
): Promise<string> {
  let sortie = "";
  const flux = new PassThrough();
  flux.on("data", (c: Buffer) => (sortie += c.toString()));

  const mw = pinoHttp({
    logger: journalDeService("deal-service", flux),
    genReqId: identifiantDeCorrelation as never,
  });

  const req = Object.assign(new EventEmitter(), {
    method: "POST",
    url: "/bookings",
    httpVersion: "1.1",
    headers: { ...entetes },
    socket: { remoteAddress: "1.2.3.4", remotePort: 5 },
  });
  const res = Object.assign(new EventEmitter(), {
    statusCode: 200,
    setHeader() {},
    getHeader: (nom: string) => entetesDeReponse[nom],
    getHeaders: () => entetesDeReponse,
    writeHead() {},
  });

  (mw as unknown as (a: unknown, b: unknown) => void)(req, res);
  res.emit("finish");
  await new Promise((r) => setTimeout(r, 30));
  return sortie;
}

describe("⛔ les secrets ne sortent PAS dans le journal", () => {
  it("le cookie de session est RÉDIGÉ, pas absent", async () => {
    // Deux assertions, et la seconde compte autant : vérifier seulement
    // l'absence du jeton passerait si l'en-tête n'avait jamais été envoyé.
    const ligne = await ligneDeJournal({
      cookie: "access_token=JETON_SECRET_123; refresh_token=AUTRE_SECRET",
    });
    expect(ligne).not.toContain("JETON_SECRET_123");
    expect(ligne).not.toContain("AUTRE_SECRET");
    expect(ligne).toContain(MARQUE_DE_REDACTION);
  });

  it("l'en-tête `authorization` est RÉDIGÉ", async () => {
    const ligne = await ligneDeJournal({ authorization: "Bearer JETON_PORTEUR_456" });
    expect(ligne).not.toContain("JETON_PORTEUR_456");
    expect(ligne).toContain(MARQUE_DE_REDACTION);
  });

  it("⛔ et la signature Stripe aussi — c'est un secret partagé", async () => {
    const ligne = await ligneDeJournal({ "stripe-signature": "t=1,v1=SIGNATURE_SECRETE" });
    expect(ligne).not.toContain("SIGNATURE_SECRETE");
  });

  it("ce qui n'est PAS un secret reste lisible — un journal muet ne sert à rien", async () => {
    const ligne = await ligneDeJournal({ cookie: "access_token=SECRET", "user-agent": "Yamba/1.0" });
    expect(ligne).toContain("Yamba/1.0");
    expect(ligne).toContain("/bookings");
    expect(ligne).toContain("POST");
  });
});

describe("la liste des chemins expurgés se garde elle-même", () => {
  it("elle n'est pas vide, et couvre les quatre porteurs de jeton", () => {
    expect(CHEMINS_REDIGES.length).toBeGreaterThanOrEqual(5);
    expect(CHEMINS_REDIGES).toContain("req.headers.cookie");
    expect(CHEMINS_REDIGES).toContain("req.headers.authorization");
    // ⚠️ `set-cookie` s'oublie plus facilement que `cookie`, et c'est la
    // RÉPONSE de /auth/login qui pose les jetons.
    expect(CHEMINS_REDIGES.some((c) => c.includes("set-cookie"))).toBe(true);
  });

  it("⛔ tous les noms d'en-tête sont en MINUSCULES", () => {
    // Node normalise les clés en minuscules : un chemin en `Cookie` ne
    // redacterait RIEN, et sans la moindre erreur.
    const fautifs = CHEMINS_REDIGES.filter((c) => /[A-Z]/.test(c));
    expect(fautifs).toEqual([]);
  });

  it("ce qui n'est pas expurgé porte sa RAISON", () => {
    // *Une exception sans raison est une omission déguisée* — et ici l'omission
    // serait une donnée personnelle laissée sans décision.
    expect(Object.keys(NON_REDIGE_ET_ASSUME).length).toBeGreaterThan(0);
    for (const [, raison] of Object.entries(NON_REDIGE_ET_ASSUME)) {
      expect(raison.length).toBeGreaterThan(30);
    }
  });
});

describe("⛔ TOUS les services qui journalisent passent par la fabrique", () => {
  /**
   * La garde structurelle : sans elle, le quatrième service à monter `pinoHttp`
   * rouvrirait la fuite — *ce qui empêche la répétition est la structure, pas
   * la mémoire.*
   */
  const RACINE = resolve(__dirname, "../../..");
  const SERVICES = ["api-gateway", "auth-service", "trip-service", "deal-service", "notification-service", "message-service"];

  /**
   * ⚠️ **ON DÉPOUILLE LES COMMENTAIRES, ET C'EST LA FICHE QUI L'A APPRIS.**
   * Le premier jet cherchait `customProps` dans le texte brut et rougissait sur
   * **son propre commentaire**, celui qui explique que `customProps` a été
   * retiré. *On vise un USAGE, jamais une orthographe* — le dépôt a payé ce
   * défaut sept fois ce mois-ci, et R64 a créé le dépouilleur unique pour ça.
   */
  const source = (s: string) =>
    sansCommentaires(readFileSync(resolve(RACINE, `apps/${s}/src/main.ts`), "utf8"));

  it("la lecture fonctionne — sinon le balayage est vert pour rien", () => {
    expect(source("deal-service")).toContain("pinoHttp");
  });

  it("⛔ aucun service ne configure `pino(` directement", () => {
    // Un `pino({ name, level })` local est exactement la forme qui n'avait pas
    // de `redact` : on interdit la forme, pas seulement l'oubli.
    const fautifs = SERVICES.filter((s) => /\bpino\(/.test(source(s)));
    expect(fautifs).toEqual([]);
  });

  it("⛔ tout service qui monte `pinoHttp` importe la fabrique", async () => {
    const fautifs = SERVICES.filter(
      (s) => source(s).includes("pinoHttp") && !source(s).includes("journalDeService")
    );
    expect(fautifs).toEqual([]);
  });

  it("et le champ de corrélation est le MÊME partout — il y en avait deux", () => {
    // `message-service` passait par `customProps` (champ `correlationId`) là où
    // deux autres passaient par `genReqId` (champ `reqId`) : tracer une requête
    // demandait de chercher deux noms de champs.
    const avecCustomProps = SERVICES.filter((s) => source(s).includes("customProps"));
    expect(avecCustomProps).toEqual([]);
    const avecFabrique = SERVICES.filter((s) => source(s).includes("identifiantDeCorrelation"));
    // R73.3 ② — CINQ services désormais, pas trois : `auth` et `trip` ont rejoint
    // la fabrique. Le compte est resserré sur la mesure, pour qu'un retrait rougisse.
    expect(avecFabrique.length).toBeGreaterThanOrEqual(5);
    // Et les deux nouveaux sont nommés : c'est l'objet même de ce lot.
    expect(avecFabrique).toContain("auth-service");
    expect(avecFabrique).toContain("trip-service");
  });
});

describe("l'identifiant de corrélation", () => {
  const faireReq = (entetes: Record<string, unknown> = {}) => ({ headers: { ...entetes } });
  const faireRes = () => {
    const poses: Record<string, string> = {};
    return { poses, setHeader: (n: string, v: string) => void (poses[n] = v) };
  };

  it("réutilise l'en-tête entrant — c'est le gateway qui le génère", () => {
    const req = faireReq({ "x-correlation-id": "venu-du-gateway" });
    const res = faireRes();
    expect(identifiantDeCorrelation(req, res)).toBe("venu-du-gateway");
    expect(res.poses["x-correlation-id"]).toBe("venu-du-gateway");
  });

  it("en génère un quand il manque, et le RENVOIE au client pour le support", () => {
    const res = faireRes();
    const id = identifiantDeCorrelation(faireReq(), res);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.poses["x-correlation-id"]).toBe(id);
  });

  it("⛔ ignore un en-tête VIDE plutôt que de propager une chaîne vide", () => {
    // Une chaîne vide propagée rend toutes les requêtes « corrélées » entre elles.
    for (const vide of ["", undefined, null, 42]) {
      const id = identifiantDeCorrelation(faireReq({ "x-correlation-id": vide }), faireRes());
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
    }
  });

  it("écrit l'identifiant DANS la requête, pour que la suite du traitement le voie", () => {
    const req = faireReq();
    const id = identifiantDeCorrelation(req, faireRes());
    expect(req.headers["x-correlation-id"]).toBe(id);
  });
});

/* ══ R73.3 ② — ET LE `console.*` COMPTE AUTANT QUE LE JOURNAL STRUCTURÉ ═════ */

/**
 * ⛔ **QUATRE ADRESSES E-MAIL PARTAIENT EN CLAIR DANS DES `console.*`, ET DEUX
 * ONT ÉTÉ TROUVÉES PAR CE BALAYAGE — PAS PAR UNE RELECTURE.**
 *
 * R73.3 ① avait fermé le journal **structuré** (`pino-http` + `redact`). Mais
 * `auth-service` et `trip-service` s'expriment aussi par **94 `console.*`**, que
 * `redact` ne voit pas : ce sont des chaînes déjà formées quand elles arrivent
 * au journal.
 *
 * Mesuré le 18/12/2026 :
 *   · `send-auth-email.ts` ×2 — `${to}`, dans le service qui envoie les codes ;
 *   · `onboarding-email.service.ts` — `${user.email}`, **à chaque envoi RÉUSSI** ;
 *   · `trip-notifications.service.ts` — `${recipient.email}`, pour **chaque**
 *     destinataire d'une alerte de trajet.
 *
 * Les deux premières se lisaient dans le fichier que ce lot ouvrait ; **les deux
 * autres ne se voyaient pas** — elles vivent dans des services différents, sous
 * des noms différents. *Un balayage trouve ce qu'une relecture ne voit pas,
 * parce qu'il ne se fatigue pas et qu'il ne suppose rien.*
 *
 * Le remède existait déjà : **`redactContacts`** (§ 5.12, écrit pour les
 * lectures admin). *La première question n'est pas « comment » mais « où est-ce
 * déjà fait ».*
 */
describe('⛔ aucun `console.*` n’interpole une donnée de contact sans l’expurger', () => {
  const SERVICES = ['api-gateway', 'auth-service', 'trip-service', 'deal-service', 'notification-service', 'message-service'];

  /** Les noms de variables qui désignent une coordonnée ou un secret. */
  // ⚠️ `\bto\b` est dans le motif parce que `send-auth-email.ts` nomme sa
  // variable exactement `to` — et c'est elle qui portait l'adresse. Borné, il
  // n'attrape ni `total` ni `token` par accident.
  const SENSIBLE = /email|phone|\btel\b|\bto\b|token|secret|password|cookie|hash|recipient|adresse|address/i;

  function fichiersDeService(service: string): string[] {
    const base = resolve(RACINE_SERVICES, `apps/${service}/src`);
    const out: string[] = [];
    const parcourir = (dossier: string) => {
      for (const entree of readdirSync(dossier, { withFileTypes: true })) {
        const chemin = resolve(dossier, entree.name);
        if (entree.isDirectory()) parcourir(chemin);
        else if (entree.name.endsWith('.ts') && !entree.name.endsWith('.spec.ts')) out.push(chemin);
      }
    };
    parcourir(base);
    return out;
  }

  it('le balayage lit bien les six services', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    const total = SERVICES.reduce((n, s) => n + fichiersDeService(s).length, 0);
    expect(total).toBeGreaterThanOrEqual(200);
  });

  it('⛔ et il ne trouve AUCUNE interpolation sensible non expurgée', () => {
    const fautifs: string[] = [];
    for (const service of SERVICES) {
      for (const fichier of fichiersDeService(service)) {
        const source = readFileSync(fichier, 'utf8');
        source.split('\n').forEach((ligne, i) => {
          if (!ligne.includes('console.') || ligne.includes('redactContacts')) return;
          for (const m of ligne.matchAll(/\$\{([^}]+)\}/g)) {
            if (SENSIBLE.test(m[1])) {
              fautifs.push(`${fichier.split('/apps/')[1]}:${i + 1} \${${m[1].trim()}}`);
            }
          }
        });
      }
    }
    expect(fautifs).toEqual([]);
  });

  it('le motif ATTRAPE — contre-essai sur des noms réels du dépôt', () => {
    for (const nom of ['to', 'user.email', 'recipient.email', 'phoneE164', 'deliveryCodeHash', 'passwordHash']) {
      expect(SENSIBLE.test(nom)).toBe(true);
    }
  });

  it('et il ne sur-attrape pas — les diagnostics ordinaires restent libres', () => {
    // *Un faux positif coûte autant qu'un trou, parce qu'on finit par le désactiver.*
    for (const nom of ['bookingId', 'count', 'status', 'tripId', 'ms', 'name']) {
      expect(SENSIBLE.test(nom)).toBe(false);
    }
  });
});
