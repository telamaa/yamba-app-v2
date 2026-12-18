import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * alias.spec.ts — LE HARNAIS SE GARDE LUI-MÊME (R75.1).
 * =====================================================
 * La résolution des modules est déclarée DEUX fois — dans `jest.config.ts`
 * (`moduleNameMapper`, pour l'exécution) et dans `tsconfig.spec.json` (`paths`,
 * pour la vérification de types). *Deux endroits pour une même résolution
 * divergent* : A223 l'a posé pour le mobile, D172 l'a payé **cinq fois** pour
 * un seul alias (`tsconfig.base`, deux webpack de services, les deux
 * programmes du site, et le harnais).
 *
 * Quand ils divergent, l'échec est **asymétrique et trompeur** : un alias
 * présent côté jest mais absent côté tsconfig donne une fiche qui PASSE et un
 * typecheck qui échoue ; l'inverse donne un typecheck vert et un
 * `Cannot find module` à l'exécution. Aucun des deux ne dit « vos deux
 * fichiers ne sont pas d'accord ».
 *
 * ⚠️ Aujourd'hui `admin-ui` n'a qu'un alias, parce qu'il n'importe **aucun**
 * `@packages` (constat d'`email-recipient.spec.ts`). Cette fiche vaut pour le
 * jour où il en aura un — c'est-à-dire R73.2, qui doit confronter
 * `ACTION_LABEL` à `ADMIN_ACTIONS` et aura donc besoin de `@packages/admin-audit`.
 * *Une garde posée avant son premier cas est une garde qui n'arrive pas trop tard.*
 */

const PROJET = resolve(__dirname, "../..");
const lire = (f: string) => readFileSync(resolve(PROJET, f), "utf8");

/** Les clés de `moduleNameMapper`, dépouillées de leur syntaxe d'expression régulière. */
function aliasDeJest(): string[] {
  const source = lire("jest.config.ts");
  const bloc = source.slice(source.indexOf("moduleNameMapper"));
  const fin = bloc.indexOf("coverageDirectory");
  return [...(fin > 0 ? bloc.slice(0, fin) : bloc).matchAll(/'\^([^']+)\$?'\s*:/g)].map((m) =>
    m[1].replace(/\(\.\*\)\$?$/, "*").replace(/\\/g, "").replace(/\$$/, "")
  );
}

/**
 * Les clés de `paths`, telles que TypeScript les lit.
 *
 * ⚠️ **Le bloc est BORNÉ à l'accolade fermante, et c'est la fiche qui l'a
 * appris.** Un premier jet découpait de `"paths"` jusqu'à la fin du fichier et
 * ramassait `"include"` comme un alias — la fiche a donc rougi sur son propre
 * lecteur, avant d'avoir servi une seule fois. *Un détecteur à faux positifs
 * coûte autant qu'un trou, parce qu'on finit par le désactiver.*
 */
function aliasDeTsconfig(): string[] {
  const source = lire("tsconfig.spec.json");
  const debut = source.indexOf('"paths"');
  const ouvrante = source.indexOf("{", debut);
  const fermante = source.indexOf("}", ouvrante);
  const bloc = source.slice(ouvrante, fermante);
  return [...bloc.matchAll(/"([^"]+)"\s*:\s*\[/g)].map((m) => m[1]);
}

describe("le harnais du back-office résout la même chose des deux côtés", () => {
  it("déclare au moins un alias de chaque côté — une liste vide passerait tout", () => {
    // Une comparaison de deux listes VIDES est verte pour la pire des raisons.
    expect(aliasDeJest().length).toBeGreaterThan(0);
    expect(aliasDeTsconfig().length).toBeGreaterThan(0);
  });

  it("⛔ les deux déclarations portent EXACTEMENT les mêmes alias", () => {
    // On compare deux LISTES, jamais deux totaux (D164).
    expect([...aliasDeJest()].sort()).toEqual([...aliasDeTsconfig()].sort());
  });

  it("`@/*` pointe vers `src` des deux côtés", () => {
    expect(lire("jest.config.ts")).toContain("<rootDir>/src/$1");
    expect(lire("tsconfig.spec.json")).toContain('"./src/*"');
  });
});

describe("la frontière du harnais est tenue, pas seulement écrite", () => {
  it("l'environnement reste `node` — aucun rendu de composant", () => {
    expect(lire("jest.config.ts")).toContain("testEnvironment: 'node'");
  });

  it("⛔ n'introduit NI jsdom NI @testing-library — c'est la frontière d'A223/A224", () => {
    // On vise le manifeste RACINE, pas le mot dans un commentaire : ce dépôt a
    // payé sept fois une fiche qui visait un MOT au lieu d'un USAGE.
    const manifeste = JSON.parse(readFileSync(resolve(PROJET, "../../package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const tout = { ...manifeste.dependencies, ...manifeste.devDependencies };
    expect(Object.keys(tout).filter((d) => d.includes("testing-library") || d === "jsdom")).toEqual([]);
  });

  it("⛔ n'introduit AUCUNE bibliothèque de graphiques — la géométrie est éprouvée, pas déléguée", () => {
    // R75.1 : une bibliothèque dessine dans un COMPOSANT, que ce harnais ne
    // peut pas exécuter ; elle aurait ajouté du code non gardé là où il en
    // manque. Si ce choix est un jour renversé, qu'il le soit SCIEMMENT.
    const manifeste = JSON.parse(readFileSync(resolve(PROJET, "../../package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const tout = Object.keys({ ...manifeste.dependencies, ...manifeste.devDependencies });
    const graphiques = ["recharts", "chart.js", "react-chartjs-2", "nivo", "victory", "echarts", "apexcharts"];
    expect(tout.filter((d) => graphiques.some((g) => d === g || d.startsWith(`@${g}/`) || d.startsWith(`${g}-`)))).toEqual([]);
  });
});
