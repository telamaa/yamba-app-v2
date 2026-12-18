/**
 * batisseurs-de-libelles.spec.ts — un bâtisseur remplacé se SUPPRIME (R72 ①).
 * ===========================================================================
 * ── LE DÉFAUT QUI A FAIT NAÎTRE CETTE FICHE ─────────────────────────────────
 * `components/booking/booking.copy.ts` portait **313 lignes** et **104 ternaires
 * `isFr ? … : …`**. Il n'avait **aucun consommateur** : `git grep 'BookingCopy|
 * booking.copy'` rendait **zéro** hors du fichier lui-même.
 *
 * **Et son remplaçant était déjà en service** : `messages/{fr,en}/booking.json`,
 * **228 clés**, avec les mêmes racines (`back`, `backToTrip`, `pay`, `cancel`…).
 * La migration du tunnel avait déjà eu lieu ; **seul l'ancien fichier est
 * resté**.
 *
 * > *Un fichier remplacé mais non supprimé n'est pas une dette de traduction,
 * > c'est un PIÈGE : il se lit comme la source de vérité.* Et il pèse dans
 * > chaque mesure — à lui seul, **un quart** des 423 ternaires que R68 avait
 * > comptés.
 *
 * ── CE QU'ELLE GARDE, ET SON PÉRIMÈTRE ──────────────────────────────────────
 * Les **bâtisseurs** du site — `*.copy.ts` et `*.config.ts` — ont chacun **au
 * moins un consommateur**. Ce sont les fichiers qui concentrent les libellés et
 * les réglages d'un domaine : quand l'un est remplacé par un dictionnaire, c'est
 * lui qu'on oublie de retirer.
 *
 * Le périmètre est **étroit à dessein**. Un recensement du code mort de tout
 * `src/` a été écrit puis **écarté** : sur 723 fichiers il rendait **8
 * candidats**, dont `app/global-error.tsx` (monté par le ROUTEUR de Next, jamais
 * importé) — c'est-à-dire un faux positif sur un fichier qu'il ne faut surtout
 * pas supprimer. *Un détecteur qui propose de supprimer un fichier doit être
 * sûr, pas suggestif.*
 *
 * ⚠️ **Et les sept autres candidats restent des CANDIDATS, pas des verdicts**,
 * nommés au backlog R72 ① : deux sans aucune mention (`formatTripTimes.ts`,
 * `useStickyOnScroll.ts`), cinq cités quelque part sans qu'on ait vérifié si
 * c'est un import ou un commentaire. *Un nom cité n'est pas un module importé* —
 * et l'inverse de la leçon d'A224 lot 5 vaut aussi : **mieux vaut une liste de
 * candidats honnête qu'un verdict rapide.**
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, basename } from "node:path";

import { sansCommentaires } from "@packages/source/sans-commentaires";

const SRC = resolve(__dirname, "../..");

/** Tous les `.ts` / `.tsx` du site, fiches comprises (une fiche est un consommateur légitime). */
function fichiers(dossier: string = SRC): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return /\.tsx?$/.test(chemin) ? [chemin] : [];
  });
}

/** Les bâtisseurs : les fichiers qui concentrent les libellés ou les réglages d'un domaine. */
function batisseurs(tous: string[]): string[] {
  return tous.filter((f) => /\.(copy|config)\.tsx?$/.test(f) && !/\.spec\./.test(f));
}

describe("① tout bâtisseur de libellés a au moins un consommateur", () => {
  const tous = fichiers();
  const cibles = batisseurs(tous);

  it("le balayage a bien balayé — une fiche qui compte prouve qu'elle a compté", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire raison.* Le site en
    // portait SIX au 18/12/2026, après la suppression de `booking.copy.ts`.
    expect(tous.length).toBeGreaterThan(500);
    expect(cibles.length).toBeGreaterThanOrEqual(5);
  });

  it("aucun n'est orphelin — un bâtisseur remplacé se SUPPRIME, il ne se garde pas", () => {
    const orphelins = cibles.filter((cible) => {
      const nom = basename(cible).replace(/\.tsx?$/, "");
      // On vise l'IMPORT, et on dépouille les commentaires : plusieurs fichiers
      // CITENT un bâtisseur dans une explication sans l'importer (R64).
      const motif = new RegExp(`from\\s+["'][^"']*${nom.replace(/\./g, "\\.")}["']`);
      return !tous.some(
        (autre) => autre !== cible && motif.test(sansCommentaires(readFileSync(autre, "utf-8")))
      );
    });
    expect(orphelins.map((o) => relative(SRC, o))).toEqual([]);
  });
});

describe("② le contre-essai : la fiche sait rougir", () => {
  it("un bâtisseur fabriqué, que personne n'importe, serait vu", () => {
    // *Un détecteur qui ne peut pas rougir est indiscernable d'un détecteur
    // absent.* On rejoue la mécanique sur une liste fabriquée.
    const faux = "/tmp/domaine-fantome/fantome.copy.ts";
    expect(/\.(copy|config)\.tsx?$/.test(faux)).toBe(true);
    const nom = basename(faux).replace(/\.tsx?$/, "");
    const motif = new RegExp(`from\\s+["'][^"']*${nom.replace(/\./g, "\\.")}["']`);
    expect(motif.test('import { x } from "./autre.copy";')).toBe(false);
    expect(motif.test('import { x } from "@/domaine/fantome.copy";')).toBe(true);
  });

  it("…et un bâtisseur cité seulement dans un COMMENTAIRE reste orphelin", () => {
    // Le piège inverse : `booking.copy.ts` aurait pu survivre pour avoir été
    // mentionné dans un commentaire d'architecture.
    const code = sansCommentaires('// jadis : import { c } from "./mort.copy";\nconst a = 1;');
    const motif = new RegExp(`from\\s+["'][^"']*mort\\.copy["']`);
    expect(motif.test(code)).toBe(false);
  });
});
