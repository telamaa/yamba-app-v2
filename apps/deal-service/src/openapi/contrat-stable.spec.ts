import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * contrat-stable.spec.ts — le contrat généré ne bouge que quand il CHANGE (D327)
 * ===============================================================================
 * Les cinq `openapi.json` sont **versionnés** et la CI les régénère puis les
 * compare (`Contrats OpenAPI (generate + diff)`). Leur ordre de clés venait de
 * l'ordre d'ENREGISTREMENT dans le registre Zod, donc de l'ordre d'ÉVALUATION
 * des modules : **ajouter un `import` entre deux fichiers de contrats
 * réordonnait les 414 schémas des cinq documents.**
 *
 * Mesuré le 14/12/2026, pour **un champ ajouté** à `BookingCounterpart` :
 * **15 211 lignes ajoutées, 15 199 retirées**, et les **413 autres schémas
 * identiques au caractère près** (comparés un à un avant de conclure).
 *
 * *Du bruit dans un diff n'est pas inoffensif : c'est là qu'un vrai changement
 * va se cacher* — ce dépôt a perdu une ligne modifiée pendant une session
 * entière derrière 70 dossiers non suivis (29/11). L'ordre des clés d'un objet
 * JSON n'ayant aucun sens pour un lecteur d'API, le générateur le **trie**.
 *
 * Cette fiche garde le tri. Elle vit ici parce que `scripts/` n'est dans les
 * `roots` d'aucun projet Nx (dette A228 1G) : une fiche posée à côté du
 * générateur ne serait jouée par **aucun** contrôle de la CI.
 */

const RACINE = resolve(__dirname, "../../../..");

const DOCUMENTS = [
  "apps/trip-service/openapi.json",
  "apps/deal-service/openapi.json",
  "apps/notification-service/openapi.json",
  "apps/message-service/openapi.json",
  "apps/auth-service/openapi.json",
];

describe("les cinq contrats générés sont stables", () => {
  it.each(DOCUMENTS)("%s porte ses schémas TRIÉS", (relatif) => {
    const doc = JSON.parse(readFileSync(resolve(RACINE, relatif), "utf8")) as {
      components?: { schemas?: Record<string, unknown> };
    };
    const cles = Object.keys(doc.components?.schemas ?? {});
    // Le balayage prouve qu'il a balayé : un document vide serait vert pour la
    // pire raison.
    expect(cles.length).toBeGreaterThan(300);
    expect(cles).toEqual([...cles].sort());
  });

  /**
   * Et le tri vient du GÉNÉRATEUR, pas d'une main : un fichier trié une fois
   * repartirait en désordre à la régénération suivante, et la CI rougirait sur
   * un diff que personne n'a demandé.
   */
  it("le générateur trie, il ne se contente pas d'écrire", () => {
    const src = readFileSync(resolve(RACINE, "scripts/generate-openapi.ts"), "utf8");
    expect(src).toContain("schemasTries");
    expect(src).toMatch(/Object\.keys\(schemas\)\.sort\(\)/);
  });
});
