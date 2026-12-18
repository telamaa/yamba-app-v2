/**
 * sauvegarde.test.mjs — LES REFUS VALENT PLUS QUE LA COPIE (R73.4).
 * =================================================================
 * `node --test scripts/*.test.mjs`, ou `npm run test:scripts`. **Zéro dépendance.**
 *
 * ── CE QU'ON ÉPROUVE, ET POURQUOI PAS LE RESTE ──────────────────────────────
 * On n'éprouve **aucun** `mongodump` ni `mongorestore` : ils sont absents de ce
 * poste, et surtout *on ne joue pas un geste destructeur pour vérifier qu'il
 * refuse de l'être.* Ce qui est éprouvé, ce sont les **RÈGLES** — exportées
 * pures exprès, même forme que `@packages/outbox/retention` (R67, D158 1G) : la
 * décision est pure, l'effet est injecté.
 *
 * Les trois refus comptent plus que la copie elle-même :
 *   ① on ne restaure JAMAIS sur la base d'origine — le geste le plus
 *      destructeur du dépôt doit être le plus difficile à faire par accident ;
 *   ② une rétention ne doit JAMAIS pouvoir vider le placard ;
 *   ③ une archive dans un dossier suivi par git serait commitée — et le
 *      contrôle REQUIS `Anti-fuite (fichiers sensibles)` **ne la verrait pas**,
 *      son motif ne visant que `.env`, `secret`, `.pem` et `.key`.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

import {
  archivesAPurger,
  baseDeLUri,
  dossierEstSur,
  nomDeLArchive,
  outilsManquants,
  restaurationEstPermise,
} from "./sauvegarde.mjs";

const RACINE = resolve(import.meta.dirname, "..");

describe("⛔ ① on ne restaure JAMAIS sur la base d'origine", () => {
  const URI = "mongodb+srv://u:p@grappe.exemple.mongodb.net/yamba?retryWrites=true";

  it("refuse quand la cible EST la base de source", () => {
    const v = restaurationEstPermise(URI, "yamba");
    assert.equal(v.permise, false);
    assert.match(v.raison, /EST la base de source/);
  });

  it("refuse même avec une casse différente — un opérateur pressé ne la distingue pas", () => {
    assert.equal(restaurationEstPermise(URI, "Yamba").permise, false);
    assert.equal(restaurationEstPermise(URI, "YAMBA").permise, false);
  });

  it("refuse les espaces autour du nom, qui masqueraient l'égalité", () => {
    assert.equal(restaurationEstPermise(URI, "  yamba  ").permise, false);
  });

  it("refuse quand AUCUNE cible n'est nommée — jamais de cible par défaut", () => {
    // Une cible implicite finirait par être la source.
    for (const vide of ["", "   ", undefined, null, 42]) {
      assert.equal(restaurationEstPermise(URI, vide).permise, false);
    }
  });

  it("refuse quand l'URI de source ne nomme aucune base — par prudence", () => {
    assert.equal(restaurationEstPermise("mongodb+srv://u:p@grappe.exemple.mongodb.net", "copie").permise, false);
    assert.equal(restaurationEstPermise("", "copie").permise, false);
  });

  it("✅ accepte une cible DIFFÉRENTE, et c'est le seul cas accepté", () => {
    const v = restaurationEstPermise(URI, "yamba-restauration-du-18-12");
    assert.equal(v.permise, true);
    assert.equal(v.raison, "");
  });
});

describe("la base nommée dans une URI", () => {
  it("se lit après l'hôte et avant les options", () => {
    assert.equal(baseDeLUri("mongodb+srv://u:p@h.mongodb.net/yamba?retryWrites=true"), "yamba");
    assert.equal(baseDeLUri("mongodb://localhost:27017/yamba"), "yamba");
  });

  it("rend null quand il n'y en a pas, plutôt qu'une chaîne vide trompeuse", () => {
    assert.equal(baseDeLUri("mongodb+srv://u:p@h.mongodb.net"), null);
    assert.equal(baseDeLUri("mongodb+srv://u:p@h.mongodb.net/"), null);
    assert.equal(baseDeLUri("mongodb+srv://u:p@h.mongodb.net/?retryWrites=true"), null);
  });

  it("ne jette sur aucune entrée douteuse", () => {
    for (const x of ["", null, undefined, 7, "pas-une-uri"]) {
      assert.doesNotThrow(() => baseDeLUri(x));
    }
  });
});

describe("⛔ ② une rétention ne doit JAMAIS vider le placard", () => {
  const J = 86_400_000;
  const maintenant = Date.UTC(2026, 11, 18);
  const archives = [
    { nom: "a.archive.gz", modifieeLe: maintenant - 1 * J },
    { nom: "b.archive.gz", modifieeLe: maintenant - 20 * J },
    { nom: "c.archive.gz", modifieeLe: maintenant - 90 * J },
  ];

  it("purge ce qui dépasse la fenêtre", () => {
    assert.deepEqual(archivesAPurger(archives, maintenant, 30), ["c.archive.gz"]);
  });

  it("⛔ GARDE LA PLUS RÉCENTE, même périmée — sinon un dépôt abandonné perd sa dernière copie", () => {
    const vieilles = [
      { nom: "vieille.archive.gz", modifieeLe: maintenant - 400 * J },
      { nom: "encore-plus-vieille.archive.gz", modifieeLe: maintenant - 500 * J },
    ];
    assert.deepEqual(archivesAPurger(vieilles, maintenant, 30), ["encore-plus-vieille.archive.gz"]);
  });

  it("ne purge rien d'une liste vide ou d'une seule archive", () => {
    assert.deepEqual(archivesAPurger([], maintenant, 30), []);
    assert.deepEqual(archivesAPurger([archives[2]], maintenant, 30), []);
  });

  it("ne purge RIEN si la fenêtre est absurde — un zéro ne doit pas tout effacer", () => {
    for (const j of [0, -5, Number.NaN, undefined]) {
      assert.deepEqual(archivesAPurger(archives, maintenant, j), []);
    }
  });
});

describe("⛔ ③ une archive ne doit JAMAIS atterrir dans un dossier suivi par git", () => {
  it("accepte un dossier hors du dépôt", () => {
    assert.equal(dossierEstSur("/tmp/sauvegardes-yamba", RACINE, []).sur, true);
  });

  it("⛔ REFUSE un dossier du dépôt qui n'est pas ignoré", () => {
    const v = dossierEstSur(resolve(RACINE, "sauvegardes"), RACINE, ["node_modules", "dist"]);
    assert.equal(v.sur, false);
    assert.match(v.raison, /NON ignoré/);
    // Et la raison NOMME le trou du contrôle requis : le défaut est inattrapable
    // par la CI, donc il doit être dit à l'endroit où il se produit.
    assert.match(v.raison, /Anti-fuite/);
  });

  it("accepte un dossier du dépôt qui EST ignoré", () => {
    const v = dossierEstSur(resolve(RACINE, "sauvegardes"), RACINE, ["node_modules", "sauvegardes/"]);
    assert.equal(v.sur, true);
    assert.match(v.raison, /ignoré par git/);
  });

  it("ignore les commentaires et les lignes vides du .gitignore", () => {
    const v = dossierEstSur(resolve(RACINE, "sauvegardes"), RACINE, ["", "# sauvegardes", "  ", "sauvegardes"]);
    assert.equal(v.sur, true);
  });

  it("refuse l'absence de dossier plutôt que d'en inventer un", () => {
    assert.equal(dossierEstSur("", RACINE, []).sur, false);
    assert.equal(dossierEstSur(undefined, RACINE, []).sur, false);
  });

  it("⛔ et le dossier par défaut est RÉELLEMENT ignoré par le .gitignore du dépôt", () => {
    // La fiche ne se contente pas de la règle : elle demande au DÉPÔT. *Une
    // règle vaut par son résultat* — un `.gitignore` qui oublierait la ligne
    // rendrait la garde juste et le dépôt vulnérable.
    const gitignore = readFileSync(resolve(RACINE, ".gitignore"), "utf8").split("\n");
    const v = dossierEstSur(resolve(RACINE, "sauvegardes"), RACINE, gitignore);
    assert.equal(v.sur, true, `le dossier « sauvegardes » n'est pas ignoré : ${v.raison}`);
  });
});

describe("le nom d'une archive", () => {
  it("porte la base et un horodatage UTC sans caractère interdit", () => {
    const n = nomDeLArchive("yamba", new Date("2026-12-18T22:05:00.000Z"));
    assert.equal(n, "yamba-yamba-2026-12-18T22-05-00Z.archive.gz");
    assert.ok(!n.includes(":"), "deux-points interdits dans un nom de fichier portable");
  });

  it("trie correctement par ordre alphabétique, donc chronologique", () => {
    const tot = nomDeLArchive("y", new Date("2026-01-02T03:04:05.000Z"));
    const tard = nomDeLArchive("y", new Date("2026-11-02T03:04:05.000Z"));
    assert.ok(tot < tard, "l'horodatage ISO rend l'ordre alphabétique chronologique");
  });
});

describe("les outils MongoDB sont annoncés, pas supposés", () => {
  it("nomme ceux qui manquent plutôt que d'échouer plus tard", () => {
    assert.deepEqual(outilsManquants(() => false), ["mongodump", "mongorestore"]);
    assert.deepEqual(outilsManquants(() => true), []);
    assert.deepEqual(outilsManquants((o) => o === "mongodump"), ["mongorestore"]);
  });
});

describe("⚠️ ce que ce script NE dit PAS, et qui doit rester écrit", () => {
  it("il nomme le palier Atlas comme une question du propriétaire", () => {
    // *On ne conclut pas à une absence de sauvegarde à partir d'une absence de
    // code* : la mesure du 18/12 disait « zéro occurrence dans 2 612 fichiers
    // suivis », ce qui parle du DÉPÔT, pas d'Atlas.
    const source = readFileSync(resolve(RACINE, "scripts/sauvegarde.mjs"), "utf8");
    assert.match(source, /palier/i);
    assert.match(source, /console Atlas/);
    assert.match(source, /private preview/);
  });

  it("il dit que les outils ne viennent PAS avec le serveur", () => {
    const source = readFileSync(resolve(RACINE, "scripts/sauvegarde.mjs"), "utf8");
    assert.match(source, /MongoDB Database Tools/);
  });
});
