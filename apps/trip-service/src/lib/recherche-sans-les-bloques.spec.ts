/**
 * recherche-sans-les-bloques.spec.ts — la conséquence du blocage à l'écran (D244 2A)
 * ===================================================================================
 * *Un contrôle qui affiche une valeur qu'il n'applique pas est pire qu'un
 * contrôle vide* (D99 3C) : proposer un trajet dont la réservation répondra 409
 * est ce défaut exact. Les trajets d'un membre bloqué sortent donc des
 * résultats — et de leurs COMPTEURS, sans quoi la facette annoncerait plus que
 * la liste ne montre, ce qui est le défaut de D100 à l'envers.
 *
 * La fiche lit le contrôleur plutôt que de l'importer : il tire Prisma et le
 * contrat Zod, et *ce qui est gardé ici est un ENDROIT, pas une fonction*.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { aEcarterPour } from "@packages/libs/blocage";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SOURCE = readFileSync(join(__dirname, "../controllers/trip-search.controller.ts"), "utf8");
/** Le code SEUL : cinq commentaires de ce fichier citent la règle pour l'expliquer. */
const CODE_SEUL = sansCommentaires(SOURCE);

describe("D244 2A — TOUS les `where` de la recherche reçoivent la liste", () => {
  it("la liste des membres écartés est un paramètre REQUIS, pas une option", () => {
    /**
     * C'est le cœur de la fiche. Il y a **cinq** usages de `buildBaseWhere`
     * dans ce fichier : un pour la liste, trois pour les compteurs de facettes,
     * plus sa définition. Un filtre appliqué à la liste mais pas aux compteurs
     * ferait annoncer « 8 trajets » au-dessus de six.
     *
     * En rendant le paramètre obligatoire, en oublier un **ne compile plus** :
     * *ce qu'un contrôle requis peut attraper, il doit l'attraper* (D126). La
     * fiche garde donc la SIGNATURE, qui est ce qui rend l'oubli impossible —
     * et non chaque appel, qui serait la conséquence.
     */
    expect(CODE_SEUL).toMatch(/membresEcartes: readonly string\[\],\s*\n\s*opts:/);
  });

  it("et les quatre appels la passent", () => {
    const appels = CODE_SEUL.match(/buildBaseWhere\(/g) ?? [];
    // 4 appels + 1 définition
    expect(appels).toHaveLength(5);
    expect((CODE_SEUL.match(/membresEcartes\b/g) ?? []).length).toBeGreaterThanOrEqual(7);
  });

  it("une seule lecture par requête, partagée par la liste et par les facettes", () => {
    // Une lecture par `where` ferait trois requêtes Mongo pour une page de
    // facettes. *Une donnée que l'on possède déjà ne se redemande pas.*
    const lectures = CODE_SEUL.match(/await membresEcartesPour\(/g) ?? [];
    expect(lectures).toHaveLength(2); // une par point d'entrée : recherche, facettes
  });

  it("la clause n'est posée que si la liste n'est pas vide", () => {
    // `notIn: []` est un filtre qui ne filtre rien : une clause morte ajoutée à
    // CHAQUE recherche anonyme, c'est-à-dire au cas nominal.
    expect(CODE_SEUL).toMatch(/if \(membresEcartes\.length > 0\) where\.userId = \{ notIn:/);
  });

  it("et la fiche a bien lu le contrôleur", () => {
    expect(CODE_SEUL).toContain("function buildBaseWhere(");
    expect(CODE_SEUL.length).toBeGreaterThan(8000);
  });
});

describe("D244 2A — un visiteur anonyme n'est pas filtré", () => {
  it("le lecteur se lit de `req.user`, qui peut être absent", () => {
    // La recherche est `isOptionallyAuthenticated` : l'absence de `req.user`
    // est le cas NOMINAL. Un `req.user.id` nu jetterait sur chaque recherche
    // de visiteur.
    expect(CODE_SEUL).toContain("function idDuLecteur(");
    expect(CODE_SEUL).toMatch(/idDuLecteur\(req\)/);
    expect(CODE_SEUL).not.toMatch(/membresEcartesPour\([^)]*req\.user\.id/);
  });
});

describe("la règle pure, éprouvée ici parce que la recherche en dépend", () => {
  it("écarte les deux sens et dédoublonne", () => {
    const moi = "aaaaaaaaaaaaaaaaaaaaaaaa";
    const lui = "bbbbbbbbbbbbbbbbbbbbbbbb";
    const elle = "cccccccccccccccccccccccc";
    expect(
      aEcarterPour(moi, [
        { blockerUserId: moi, blockedUserId: lui },
        { blockerUserId: elle, blockedUserId: moi },
        { blockerUserId: lui, blockedUserId: moi },
      ]).sort()
    ).toEqual([lui, elle].sort());
  });

  it("et un lecteur étranger à tous les blocages n'écarte rien", () => {
    expect(aEcarterPour("zzzzzzzzzzzzzzzzzzzzzzzz", [{ blockerUserId: "a", blockedUserId: "b" }])).toEqual([]);
  });
});
