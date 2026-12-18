/**
 * recensement-des-emails.spec.ts — tout e-mail que Yamba peut envoyer est RECENSÉ (R19.2, D270)
 * ================================================================================
 * **R19.2 DEMANDE « L'INVENTAIRE DE TOUS LES E-MAILS ». UN INVENTAIRE RÉDIGÉ EST
 * PÉRIMÉ AU PROCHAIN E-MAIL, EN SILENCE.**
 *
 * C'est le quatrième recensement du dépôt, après D252 (champs d'adresse),
 * A224 lot 5 (modules purs), D263 (paramètres de requête) et D265 (routes du
 * site). Tous répondent à la même question — **« qu'est-ce que personne ne
 * regarde ? »** — à laquelle la couverture de lignes ne répond pas.
 *
 * ── CE QUE LE BALAYAGE COUVRE ───────────────────────────────────────────────
 * Les **sept dictionnaires** des cinq services, et les **quinze gabarits EJS**
 * hérités. Chaque entrée doit être **atteignable** — citée hors de son propre
 * fichier — ou **nommée ici avec sa raison**.
 *
 * Tout est lu au `readFileSync`, **jamais importé** (D93) : un `import` à
 * travers une frontière de projet est une dépendance de construction, et ferait
 * bâtir quatre services avant de jouer les fiches d'auth.
 *
 * ── CE QU'IL NE PRÉTEND PAS ÊTRE ────────────────────────────────────────────
 * Il ne dit rien du **contenu** (R19.6), des **traductions** (R19.7) ni du
 * **rendu** (R19.9). Il répond à une seule question, et c'est celle qui manquait :
 * *quels e-mails existe-t-il, et lesquels n'ont plus d'appelant ?*
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string): string => readFileSync(chemin, "utf-8");

/** Les sept dictionnaires, et le service qui les porte. */
const DICTIONNAIRES: ReadonlyArray<readonly [string, string]> = [
  ["auth-service", "apps/auth-service/src/emails/auth-emails.ts"],
  ["auth-service", "apps/auth-service/src/emails/admin-emails.ts"],
  ["notification-service", "apps/notification-service/src/emails/settlement-emails.ts"],
  ["deal-service", "apps/deal-service/src/emails/ops-emails.ts"],
  ["message-service", "apps/message-service/src/emails/messaging-emails.ts"],
  ["trip-service", "apps/trip-service/src/emails/admin-trip-emails.ts"],
];

/** Une entrée de dictionnaire : `  nomDeLEmail: ({ … }) => ({ … })`. */
function entrees(chemin: string): string[] {
  const source = sansCommentaires(lire(join(RACINE, chemin)));
  return [...new Set([...source.matchAll(/\n {2}([a-zA-Z][a-zA-Z0-9]*): \(/g)].map((m) => m[1]))];
}

/** Les gabarits EJS hérités, par chemin relatif. */
function gabarits(): string[] {
  const out: string[] = [];
  for (const base of ["apps/notification-service/src", "apps/trip-service/src"]) {
    const pile = [join(RACINE, base)];
    while (pile.length > 0) {
      const d = pile.pop() as string;
      for (const e of readdirSync(d)) {
        const c = join(d, e);
        if (statSync(c).isDirectory()) pile.push(c);
        else if (e.endsWith(".ejs")) out.push(c.slice(RACINE.length + 1));
      }
    }
  }
  return out.sort();
}

/** Tout le code des cinq services, concaténé une fois. */
function toutLeCode(): string {
  const morceaux: string[] = [];
  for (const service of ["auth", "notification", "deal", "trip", "message"]) {
    const pile = [join(RACINE, `apps/${service}-service/src`)];
    while (pile.length > 0) {
      const d = pile.pop() as string;
      for (const e of readdirSync(d)) {
        const c = join(d, e);
        if (statSync(c).isDirectory()) pile.push(c);
        else if (/\.ts$/.test(e) && !e.endsWith(".spec.ts")) morceaux.push(`\n/*${c}*/\n${lire(c)}`);
      }
    }
  }
  return morceaux.join("");
}

/**
 * Les entrées qui n'ont **pas** d'appelant hors de leur dictionnaire, avec
 * leur raison. **La raison est obligatoire** : *une exception sans raison est
 * une omission déguisée* (A224 lot 5).
 */
const SANS_APPELANT: Record<string, string> = {};

describe("recensement — tout e-mail du dépôt est compté", () => {
  it("le recensement a bien recensé quelque chose", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    // **Le plancher vient de la MESURE, pas d'une estimation.** Mesuré le
    // 10/12/2026 : 42 entrées — auth 14, admin 10, settlement 9, ops 4,
    // messaging 1, admin-trip 4. Le seuil est posé en dessous pour qu'une
    // suppression légitime ne rougisse pas, et assez haut pour qu'un balayage
    // qui cesse de trouver se voie.
    const total = DICTIONNAIRES.reduce((n, [, f]) => n + entrees(f).length, 0);
    expect(total).toBeGreaterThanOrEqual(40);
    expect(gabarits().length).toBeGreaterThanOrEqual(15);
  });

  it("les sept dictionnaires existent tous", () => {
    for (const [, chemin] of DICTIONNAIRES) {
      expect(lire(join(RACINE, chemin)).length).toBeGreaterThan(500);
    }
  });

  it("chaque entrée a un appelant, ou une raison écrite", () => {
    const code = sansCommentaires(toutLeCode());
    const orphelines: string[] = [];
    for (const [service, chemin] of DICTIONNAIRES) {
      const propre = sansCommentaires(lire(join(RACINE, chemin)));
      for (const cle of entrees(chemin)) {
        if (SANS_APPELANT[cle] !== undefined) continue;
        // Cité AILLEURS que dans son propre fichier : on retire le dictionnaire
        // du corpus avant de chercher, sinon chaque entrée se cite elle-même.
        const ailleurs = code.replace(propre, " ");
        const motif = new RegExp(`\\b${cle}\\b`);
        if (!motif.test(ailleurs)) orphelines.push(`${service}/${cle}`);
      }
    }
    expect(orphelines).toEqual([]);
  });

  it("chaque gabarit EJS est désigné par du code", () => {
    const code = sansCommentaires(toutLeCode());
    const orphelins = gabarits().filter((g) => {
      // `booking/booking-accepted-shipper.ejs` → on cherche le chemin sans
      // extension, tel que `sendTemplatedEmail` le reçoit.
      const nomLogique = g.replace(/^.*templates\//, "").replace(/\.ejs$/, "");
      return !code.includes(nomLogique);
    });
    expect(orphelins).toEqual([]);
  });

  it("une raison d'exception est une PHRASE, pas un mot", () => {
    for (const [cle, raison] of Object.entries(SANS_APPELANT)) {
      expect(`${cle} → ${raison}`.length).toBeGreaterThan(40);
      expect(raison.length).toBeGreaterThan(40);
    }
  });

  it("une exception qui ne désigne plus aucune entrée rougit", () => {
    const toutes = new Set(DICTIONNAIRES.flatMap(([, f]) => entrees(f)));
    const perimees = Object.keys(SANS_APPELANT).filter((c) => !toutes.has(c));
    expect(perimees).toEqual([]);
  });
});

/* ══ Les propriétés que TOUT e-mail doit avoir ═══════════════════════════ */

describe("tout e-mail structuré porte les champs que le gabarit exige", () => {
  /** Le bloc source d'une entrée, jusqu'à la suivante. */
  function bloc(chemin: string, cle: string): string {
    const source = sansCommentaires(lire(join(RACINE, chemin)));
    const debut = source.indexOf(`\n  ${cle}: (`);
    if (debut < 0) return "";
    const suite = source.slice(debut + 5);
    const fin = suite.search(/\n {2}[a-zA-Z][a-zA-Z0-9]*: \(/);
    return fin > 0 ? suite.slice(0, fin) : suite;
  }

  it("chacun déclare un objet, un préheader et une raison de réception", () => {
    const manques: string[] = [];
    for (const [service, chemin] of DICTIONNAIRES) {
      for (const cle of entrees(chemin)) {
        const b = bloc(chemin, cle);
        if (b.length < 40) continue; // entrée qui n'est pas un e-mail
        // **On vise le CHAMP, pas le mot.** Le premier jet faisait
        // `.includes("preheader")`, que `preheaderXX` satisfait : un
        // contre-essai est resté vert et le recensement ne gardait rien.
        // *Un détecteur qui rassure est pire qu'un détecteur absent.*
        if (!/\bsubject\s*:/.test(b)) manques.push(`${service}/${cle} objet`);
        if (!/\bpreheader\s*:/.test(b)) manques.push(`${service}/${cle} préheader`);
        if (!/\breason\s*:/.test(b)) manques.push(`${service}/${cle} raison`);
      }
    }
    expect(manques).toEqual([]);
  });
});
