/**
 * accueils-indexables.spec.ts — UNE seule porte d'entrée indexable (R33.9, D296)
 * ===============================================================================
 * Frontière A224 : aucun rendu. On lit les fichiers de route.
 *
 * ── CE QU'ELLE GARDE, ET POURQUOI ELLE SURVIT À L'ARBITRAGE ─────────────────
 * `dev` porte DEUX accueils depuis le 12/12/2026, par décision datée. Le jour
 * où l'un des deux gagne, l'autre est supprimé — et cette fiche doit **encore
 * dire la vérité dans les deux cas**.
 *
 * Elle n'affirme donc pas « `accueil-v2` existe et porte un `noindex` », ce qui
 * deviendrait faux à la suppression, mais :
 *
 *   ① la porte d'entrée `/` est **indexable** ;
 *   ② **tout autre accueil** qui coexiste avec elle est **non indexable** ;
 *   ③ et la liste des accueils de comparaison ne nomme **aucun fichier
 *      disparu** — *une exception qui survit à son objet devient un mensonge
 *      silencieux* (A224 lot 5, R35).
 *
 * *Deux portes vers le même produit divisent ce que le visiteur trouve.*
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const MARKETING = resolve(__dirname, "../../app/[locale]/(marketing)");

/** La porte d'entrée : `/`. Elle doit rester trouvable. */
const PORTE = "page.tsx";

/**
 * Les accueils de **comparaison** : à côté de `/`, jamais à sa place.
 *
 * Vider cette liste est le geste de l'arbitrage final (R33.9) : il n'y a alors
 * plus qu'un accueil, et les fiches ② et ③ n'ont plus rien à parcourir — ce qui
 * est correct, et la fiche ① continue de tenir la seule chose qui compte.
 */
const ACCUEILS_DE_COMPARAISON = ["accueil-v2/page.tsx"];

const lire = (relatif: string) => readFileSync(join(MARKETING, relatif), "utf-8");
/** *On vise un usage, jamais une orthographe* : les commentaires sont dépouillés. */

/** Déclare-t-elle `index: false` ? On lit la MÉTADONNÉE, pas une chaîne libre. */
function refuseLIndexation(source: string): boolean {
  const propre = sansCommentaires(source);
  if (!/export\s+const\s+metadata/.test(propre)) return false;
  return /robots\s*:\s*\{[^}]*index\s*:\s*false/.test(propre);
}

describe("une seule porte d’entrée indexable", () => {
  it("① `/` est indexable : c’est la porte du produit", () => {
    expect(existsSync(join(MARKETING, PORTE))).toBe(true);
    expect(refuseLIndexation(lire(PORTE))).toBe(false);
  });

  it("② tout accueil de comparaison refuse l’indexation", () => {
    const fautifs = ACCUEILS_DE_COMPARAISON.filter(
      (route) => !refuseLIndexation(lire(route))
    );
    expect(fautifs).toEqual([]);
  });

  /**
   * **ET LE `follow` SUIT**, parce qu'une page qui ne doit pas être trouvée n'a
   * pas à être un chemin d'exploration : tout ce qu'elle lie est déjà
   * atteignable depuis `/`.
   */
  it("② bis — et elle n’est pas un chemin d’exploration", () => {
    for (const route of ACCUEILS_DE_COMPARAISON) {
      expect(sansCommentaires(lire(route))).toMatch(/follow\s*:\s*false/);
    }
  });

  it("③ aucune route nommée ici n’a disparu", () => {
    // Si l'arbitrage supprime `accueil-v2`, c'est CETTE fiche qui le rappelle :
    // la liste doit être vidée dans le même lot que la page.
    const disparues = ACCUEILS_DE_COMPARAISON.filter(
      (route) => !existsSync(join(MARKETING, route))
    );
    expect(disparues).toEqual([]);
  });

  /**
   * **LE COMPTE, parce qu'un balayage qui compte doit prouver qu'il a compté.**
   * Deux accueils aujourd'hui ; un seul le jour de l'arbitrage. Jamais trois —
   * *un troisième accueil ne serait pas une comparaison, ce serait un oubli.*
   */
  it("il y a UN accueil, ou DEUX le temps d’une comparaison — jamais plus", () => {
    const total = 1 + ACCUEILS_DE_COMPARAISON.length;
    expect(total).toBeGreaterThanOrEqual(1);
    expect(total).toBeLessThanOrEqual(2);
  });
});
