/**
 * sections-datees.spec.ts — le remède de fond de R49.1 (R49.2).
 * ==============================================================
 * R49.1 a daté 21 en-têtes sur 31 et **a écrit lui-même que ce n'était pas la
 * correction** : *dater à la main ne protège pas du 32ᵉ*. Cette fiche est le
 * 32ᵉ-bloqueur.
 *
 * ── CE QU'ELLE GARDE ────────────────────────────────────────────────────────
 *   ① **au plus UN en-tête non daté** hors dette héritée — celui du lot en vol ;
 *   ② **la dette héritée ne grossit pas** et chaque entrée porte sa raison ;
 *   ③ **une exception qui a perdu son objet rougit** — un titre renommé ou
 *      supprimé ne doit pas laisser une dispense orpheline ;
 *   ④ **les contre-essais**, dont celui qui prouve que l'extraction VOIT les
 *      en-têtes : *une absence conclue sans contre-mesure est une absence de
 *      mesure* (R50.1).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  EN_VOL_TOLERE,
  NON_DATEES_HERITEES,
  nonDateesInattendues,
  sectionsDeLot,
  sectionsNonDatees,
} from "@/lib/gouvernance/sections-datees";

const DOC = resolve(__dirname, "../../../../..", "context/YAMBA-DOC-TECHNIQUE.md");
const markdown = readFileSync(DOC, "utf8");

describe("① au plus un en-tête non daté à la fois", () => {
  it("l'extraction voit les en-têtes — la contre-mesure du compte", () => {
    const sections = sectionsDeLot(markdown);
    expect(sections.length).toBeGreaterThan(30);
    expect(sections.filter((s) => s.pr !== null).length).toBeGreaterThan(20);
  });

  /**
   * ⚠️ Le premier jet comparait `{ nombre, titres }` à `{ any(Number),
   * any(Array) }` « pour nommer les coupables ». C'était une **tautologie** :
   * verte quoi qu'il arrive, donc un faux témoin au milieu d'une garde. *Une
   * assertion qui ne peut pas échouer n'est pas une assertion.*
   *
   * La forme ci-dessous échoue **en affichant les titres en trop** : `slice`
   * au-delà du quota doit être vide, et Jest imprime ce qu'il a reçu.
   */
  it("hors dette héritée, il n'y en a pas plus d'un", () => {
    expect(nonDateesInattendues(markdown).slice(EN_VOL_TOLERE)).toEqual([]);
  });
});

describe("② la dette héritée ne grossit pas, et se justifie", () => {
  it("elle compte exactement les quinze en-têtes que R49.1 n'a pas pu prouver", () => {
    expect(Object.keys(NON_DATEES_HERITEES)).toHaveLength(15);
  });

  it("chaque entrée porte une RAISON, pas un simple titre", () => {
    for (const [titre, raison] of Object.entries(NON_DATEES_HERITEES)) {
      expect(`${titre} → ${raison}`.length).toBeGreaterThan(20);
      expect(raison.length).toBeGreaterThan(20);
    }
  });

  it("et la raison dit POURQUOI on ne peut pas prouver, jamais ce que ça coûterait", () => {
    // D109 : une exception dont la raison est un COÛT est une dette déguisée.
    for (const raison of Object.values(NON_DATEES_HERITEES)) {
      expect(raison.toLowerCase()).not.toMatch(/\btrop (long|cher|risqué)\b/);
    }
  });
});

describe("③ une exception qui a perdu son objet rougit", () => {
  it("chaque titre dispensé existe encore dans le document", () => {
    const presents = new Set(sectionsNonDatees(markdown));
    const orphelines = Object.keys(NON_DATEES_HERITEES).filter((t) => !presents.has(t));
    expect(orphelines).toEqual([]);
  });
});

describe("④ les contre-essais : la fiche sait rougir", () => {
  const DATEE = "# R48.2 — La même tuile sur le site (#733)\n";
  const NON_DATEE = "# R51.1 — Un lot tout neuf (PR à venir)\n";

  it("une section datée n'est pas comptée", () => {
    expect(sectionsNonDatees(DATEE)).toEqual([]);
    expect(sectionsDeLot(DATEE)[0].pr).toBe(733);
  });

  it("une seule section non datée passe — c'est le lot en vol", () => {
    expect(nonDateesInattendues(NON_DATEE)).toHaveLength(1);
    expect(nonDateesInattendues(NON_DATEE).length).toBeLessThanOrEqual(EN_VOL_TOLERE);
  });

  it("deux sections non datées NE passent pas — c'est tout l'objet de la règle", () => {
    const deux = NON_DATEE + "# R52.1 — Un autre lot tout neuf (PR à venir)\n";
    expect(nonDateesInattendues(deux).length).toBeGreaterThan(EN_VOL_TOLERE);
  });

  it("un titre de niveau 2, ou sans parenthèse, n'est pas un en-tête de lot", () => {
    expect(sectionsDeLot("## R53 — un sous-titre (PR à venir)\n")).toEqual([]);
    expect(sectionsDeLot("# R54 — un lot sans parenthèse\n")).toEqual([]);
  });
});
