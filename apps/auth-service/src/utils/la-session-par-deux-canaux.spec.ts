/**
 * la-session-par-deux-canaux.spec.ts — une lecture de session connaît les DEUX canaux (D200)
 * ============================================================================================
 * **LE TÉLÉPHONE NE POUVAIT OUVRIR SA FENÊTRE SUDO SUR AUCUN DES TROIS ÉCRANS.**
 *
 * Signalement de recette : « la page Versements, je saisis le code mais rien
 * ne se passe ». La cause n'est pas dans l'écran : `currentMemberJti` lisait le
 * `jti` de la session **uniquement dans le cookie `refresh_token`**, et le
 * téléphone n'envoie pas de cookie — il porte un **Bearer** (A201).
 *
 * Sans `jti`, `verifySudo` répond **401 `NO_SESSION`** *avant même de regarder
 * le code*. Reproduit contre le serveur, session vivante à l'appui :
 *
 *     avant : POST /api/auth/me/sudo/verify → 401 NO_SESSION
 *     après : POST /api/auth/me/sudo/verify → 400 OTP_EXPIRED
 *
 * Le second est le bon refus : le serveur trouve la session et va jusqu'au
 * code. *Une cause plausible n'est pas une cause* (D107) — celle-ci a été
 * jouée dans les deux sens.
 *
 * ── CE QUE LE DÉFAUT EST VRAIMENT ───────────────────────────────────────────
 * Un défaut de **symétrie**. `isAuthenticated` accepte cookie OU Bearer depuis
 * A201 ; `currentMemberJti`, écrit pour le site avant que le téléphone existe,
 * n'a jamais été relu. *Quand une plateforme gagne un second canal
 * d'authentification, ce ne sont pas les ROUTES qu'il faut recenser, ce sont
 * les LECTURES de session.* ④ les recense.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import jwt from "jsonwebtoken";
import type { Request } from "express";

import { currentMemberJti, sudoKey } from "./sudo";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), "utf8");

const ACCES = "secret-acces-de-fiche";
const REFRESH = "secret-refresh-de-fiche";

/** Une requête Express réduite à ce que la lecture de session regarde. */
function requete(parties: {
  cookies?: Record<string, string>;
  authorization?: string;
}): Request {
  return {
    cookies: parties.cookies ?? {},
    headers: parties.authorization ? { authorization: parties.authorization } : {},
  } as unknown as Request;
}

describe("D200 — le `jti` de la session se lit par les deux canaux", () => {
  const secretsDOrigine = {
    acces: process.env.ACCESS_TOKEN_SECRET,
    refresh: process.env.REFRESH_TOKEN_SECRET,
  };

  beforeEach(() => {
    process.env.ACCESS_TOKEN_SECRET = ACCES;
    process.env.REFRESH_TOKEN_SECRET = REFRESH;
  });

  afterAll(() => {
    process.env.ACCESS_TOKEN_SECRET = secretsDOrigine.acces;
    process.env.REFRESH_TOKEN_SECRET = secretsDOrigine.refresh;
  });

  const acces = (jti: string) => jwt.sign({ id: "u1", jti }, ACCES, { expiresIn: "5m" });
  const refresh = (jti: string) => jwt.sign({ id: "u1", jti }, REFRESH, { expiresIn: "7d" });

  /* ───────────────── ① les deux canaux, et le repli ─────────────────────── */

  it("① le téléphone — un Bearer seul suffit", () => {
    // LE cas du signalement : aucun cookie, un jeton d'accès porteur du `jti`.
    expect(currentMemberJti(requete({ authorization: `Bearer ${acces("mob-1")}` }))).toBe("mob-1");
  });

  it("① le site — le cookie d’accès suffit", () => {
    expect(currentMemberJti(requete({ cookies: { access_token: acces("web-1") } }))).toBe("web-1");
  });

  it("① le repli — le cookie refresh, comme avant D200", () => {
    /**
     * Il ne coûte rien et garantit que le site ne change pas de comportement :
     * *une correction qui modifie le chemin de ses appelants d'origine n'est
     * pas une correction, c'est une migration.*
     */
    expect(currentMemberJti(requete({ cookies: { refresh_token: refresh("web-2") } }))).toBe("web-2");
  });

  it("① sans rien, c’est `null` — et ce n’est pas une erreur", () => {
    expect(currentMemberJti(requete({}))).toBeNull();
  });

  /* ──────────────── ② un candidat qui échoue n'arrête pas ───────────────── */

  it("② un jeton illisible laisse sa chance au suivant", () => {
    /**
     * **Première version possible et fausse** : essayer le premier candidat
     * présent et rendre `null` s'il ne se vérifie pas. Un cookie d'accès
     * périmé aurait alors masqué un Bearer valide — *un candidat qui échoue
     * n'est pas une absence de session.*
     */
    const r = requete({
      cookies: { access_token: "pas-un-jeton" },
      authorization: `Bearer ${acces("mob-2")}`,
    });
    expect(currentMemberJti(r)).toBe("mob-2");
  });

  it("② un jeton signé d’un AUTRE secret ne passe pas", () => {
    // Le refresh est signé d'un autre secret : présenté comme un accès, il
    // doit être refusé — sinon la vérification ne vérifie rien.
    const r = requete({ cookies: { access_token: refresh("x") } });
    expect(currentMemberJti(r)).toBeNull();
  });

  it("② un jeton SANS `jti` ne rend pas une chaîne vide", () => {
    /**
     * `jwt.sign({ id })` produit un jeton valide sans `jti` — ceux d'avant
     * ANO-API-07. Rendre `""` donnerait la clé Redis `sudo:<user>:` : une
     * fenêtre partagée par tous les membres sans session identifiée.
     */
    const sansJti = jwt.sign({ id: "u1" }, ACCES, { expiresIn: "5m" });
    expect(currentMemberJti(requete({ authorization: `Bearer ${sansJti}` }))).toBeNull();
  });

  it("② un en-tête qui n’est pas `Bearer ` est ignoré", () => {
    expect(currentMemberJti(requete({ authorization: `Basic ${acces("z")}` }))).toBeNull();
  });

  /* ─────────────── ③ la clé de la fenêtre est celle de la session ───────── */

  it("③ les deux canaux ouvrent la MÊME fenêtre", () => {
    /**
     * `sudo:<userId>:<jti>` — si les deux canaux rendaient deux `jti`
     * différents pour une seule session, ouvrir la fenêtre depuis le site ne
     * la rendrait pas ouverte depuis le téléphone, et réciproquement.
     */
    const parBearer = currentMemberJti(requete({ authorization: `Bearer ${acces("s-1")}` }));
    const parCookie = currentMemberJti(requete({ cookies: { access_token: acces("s-1") } }));
    expect(parBearer).toBe(parCookie);
    expect(sudoKey("u1", parBearer as string)).toBe("sudo:u1:s-1");
  });

  /* ────────── ④ le recensement : aucune lecture ne connaît qu'un canal ──── */

  it("④ l’extraction est celle du middleware, pas une seconde version", () => {
    const sudo = sansCommentaires(lire("apps/auth-service/src/utils/sudo.ts"));
    const middleware = sansCommentaires(lire("packages/middleware/isAuthenticated.ts"));
    for (const source of [sudo, middleware]) {
      expect(source).toContain('authorization');
      expect(source).toContain('Bearer ');
      expect(source).toContain('access_token');
    }
  });

  it("④ aucune lecture de jeton ne regarde SEULEMENT un cookie", () => {
    /**
     * **Le recensement qui manquait.** `isAuthenticated` acceptait les deux
     * canaux depuis A201 ; `currentMemberJti`, écrit avant le téléphone, n'a
     * jamais été relu — et rien ne disait combien d'autres lectures
     * existaient. Celle-ci les compte : tout fichier qui lit un jeton dans
     * `req.cookies` doit AUSSI savoir lire l'en-tête `authorization`.
     *
     * Les exceptions sont nommées, avec leur raison : *une exception sans
     * raison est une omission déguisée* (A224 lot 5).
     */
    const EXCEPTIONS: ReadonlyArray<{ fichier: string; pourquoi: string }> = [
      {
        fichier: "packages/middleware/isAdminAuthenticated.ts",
        pourquoi:
          "Les sessions admin sont des COOKIES par construction (D54) : le back-office est un site, il n'a pas de client mobile, et accepter un Bearer y ouvrirait un canal que rien ne demande.",
      },
    ];

    const { readdirSync, statSync } = require("node:fs") as typeof import("node:fs");
    const fichiers: string[] = [];
    const pile = [join(RACINE, "apps"), join(RACINE, "packages")];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        if (["node_modules", "dist", "out-tsc", ".next", "messages"].includes(entree)) continue;
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (/\.tsx?$/.test(complet) && !complet.includes(".spec.")) fichiers.push(complet);
      }
    }
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(fichiers.length).toBeGreaterThan(200);

    const nommees = new Set(EXCEPTIONS.map((e) => e.fichier));
    for (const e of EXCEPTIONS) expect(e.pourquoi.length).toBeGreaterThan(40);

    const borgnes: string[] = [];
    for (const chemin of fichiers) {
      const relatif = chemin.slice(RACINE.length + 1);
      if (nommees.has(relatif)) continue;
      const source = sansCommentaires(readFileSync(chemin, "utf8"));
      // Lit-il un JETON dans un cookie ? (pas n'importe quel cookie)
      if (!/req\.cookies[^\n]*(access_token|refresh_token)/.test(source)) continue;
      // …et sait-il lire l'autre canal ?
      if (/authorization/i.test(source)) continue;
      borgnes.push(relatif);
    }
    expect(borgnes).toEqual([]);
  });

  it("④ l’exception nommée désigne un fichier qui existe", () => {
    // Une exception qui survit à son objet devient un mensonge silencieux.
    expect(() => lire("packages/middleware/isAdminAuthenticated.ts")).not.toThrow();
  });
});
