/**
 * sections-datees.spec.ts — le remède de fond de R49.1, et sa correction (R49.2, R49.3).
 * =======================================================================================
 * R49.1 a daté 21 en-têtes sur 31 et **a écrit lui-même que ce n'était pas la
 * correction** : *dater à la main ne protège pas du 32ᵉ*. R49.2 a posé le
 * quota. **R49.3 a soldé la dette et corrigé le détecteur.**
 *
 * ── CE QU'ELLE GARDE ────────────────────────────────────────────────────────
 *   ① **plus un seul en-tête non daté** au-delà du lot en vol ;
 *   ② **le détecteur voit le marqueur où qu'il soit** — c'est le défaut de
 *      R49.2, qui ne lisait que la parenthèse de FIN et laissait passer six
 *      en-têtes écrits `(PR à venir, D82)` ou `(D321, PR à venir)` ;
 *   ③ **il ne confond pas une parenthèse quelconque avec un marqueur** : le
 *      document en porte 57 qui sont des DATES, et un faux positif dans un
 *      balayage coûte autant qu'un trou ;
 *   ④ **les contre-essais**, dont la contre-mesure du compte : *une absence
 *      conclue sans contre-mesure est une absence de mesure* (R50.1).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  EN_VOL_TOLERE,
  enTetesDeNiveau1,
  nonDateesEnTrop,
  sectionsDatees,
  sectionsNonDatees,
} from "@/lib/gouvernance/sections-datees";

const DOC = resolve(__dirname, "../../../../..", "context/YAMBA-DOC-TECHNIQUE.md");
const markdown = readFileSync(DOC, "utf8");

describe("① au plus un en-tête non daté à la fois", () => {
  it("le détecteur VOIT les en-têtes — la contre-mesure du compte", () => {
    expect(enTetesDeNiveau1(markdown).length).toBeGreaterThan(100);
    expect(sectionsDatees(markdown).length).toBeGreaterThan(30);
  });

  /**
   * `slice` au-delà du quota, et non `length <= 1` : les deux gardent la même
   * règle, **seule la première dit QUI**, parce que Jest imprime le tableau reçu.
   * *Un message d'échec qui oblige à refaire la mesure à la main coûte la moitié
   * de la fiche.*
   *
   * ⚠️ Le tout premier jet comparait `{ nombre, titres }` à `{ any(Number),
   * any(Array) }` : **vert quoi qu'il arrive**. *Une assertion qui ne peut pas
   * échouer n'est pas une assertion, c'est un faux témoin au milieu d'une garde.*
   */
  it("et le message d'échec nomme les sections en trop", () => {
    expect(nonDateesEnTrop(markdown)).toEqual([]);
  });
});

describe("② le marqueur est vu OÙ QU'IL SOIT — le défaut de R49.2", () => {
  it.each([
    ["# R51 — un lot (PR à venir)", "le marqueur seul, en fin de titre"],
    ["# Le build de développement (PR à venir, D82)", "le marqueur AVANT la décision"],
    ["# R41.11 — Le palier est retiré (D321, PR à venir)", "le marqueur APRÈS la décision"],
  ])("%s", (ligne) => {
    expect(sectionsNonDatees(ligne)).toHaveLength(1);
  });

  it("les deux dernières formes échappaient au détecteur de la veille", () => {
    // Le motif de R49.2, reproduit tel quel : il exigeait la parenthèse de FIN
    // contenant EXACTEMENT le marqueur. C'est par là que six sont passées.
    const motifDeLaVeille = /^# (.*?) \((#\d+|PR à venir)\)\s*$/;
    expect(motifDeLaVeille.test("# Un lot (PR à venir, D82)")).toBe(false);
    expect(motifDeLaVeille.test("# Un lot (D321, PR à venir)")).toBe(false);
    expect(motifDeLaVeille.test("# Un lot (PR à venir)")).toBe(true);
  });
});

describe("③ une parenthèse n'est pas un marqueur", () => {
  it.each([
    "# Un chapitre de recette (29/11/2026)",
    "# Une étape de la feuille de route (Jalon 2)",
    "# Un lot ancien (solde D27)",
    "# Un lot sans parenthèse du tout",
  ])("%s n'est ni daté ni non daté", (ligne) => {
    expect(sectionsNonDatees(ligne)).toEqual([]);
    expect(sectionsDatees(ligne)).toEqual([]);
  });

  it("les trois formes de numéro comptent toutes comme datées", () => {
    expect(sectionsDatees("# Un lot (#733)")).toHaveLength(1);
    expect(sectionsDatees("# Un lot (D321, #682)")).toHaveLength(1);
    expect(sectionsDatees("# Un lot (PR #391)")).toHaveLength(1);
  });
});

describe("④ les contre-essais : la fiche sait rougir", () => {
  const UN = "# R51.1 — Un lot tout neuf (PR à venir)\n";

  it("une seule section non datée passe — c'est le lot en vol", () => {
    expect(nonDateesEnTrop(UN)).toEqual([]);
    expect(EN_VOL_TOLERE).toBe(1);
  });

  it("deux sections non datées NE passent pas — c'est tout l'objet de la règle", () => {
    const deux = UN + "# R52.1 — Un autre lot tout neuf (PR à venir)\n";
    expect(nonDateesEnTrop(deux)).toEqual(["R52.1 — Un autre lot tout neuf (PR à venir)"]);
  });

  it("un titre de niveau 2 n'est pas un en-tête de lot", () => {
    expect(sectionsNonDatees("## R53 — un sous-titre (PR à venir)\n")).toEqual([]);
  });
});
