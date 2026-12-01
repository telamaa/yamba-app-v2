/**
 * theme-preference.spec.ts — le thème est une liste unique, et son défaut ne dérive pas (D147)
 * =============================================================================================
 * Trois choses à tenir, et une seule est évidente.
 *
 * ① **La liste et le défaut** — évident, et cela ne coûte rien.
 *
 * ② **LE DÉFAUT EXISTE EN DEUX ENDROITS QUI NE SE PARLENT PAS** : `DEFAULT_THEME_PREFERENCE`
 *    en TypeScript et `@default("system")` dans `schema.prisma`. Prisma écrit le second à la
 *    création d'un compte, le premier sert de repli à la lecture. S'ils divergent, un compte
 *    neuf naît avec une valeur et le code en lit une autre — et **rien ne le signale**, parce
 *    que les deux sont valides prises séparément. C'est exactement le défaut de D100 (« un
 *    défaut écrit des DEUX côtés d'un contrat dérive ») transposé au couple code/base. Le
 *    schéma est lu avec `readFileSync`, jamais importé : un `import` à travers une frontière
 *    de projet est une dépendance de BUILD (leçon D93), et Prisma n'expose pas ses défauts.
 *
 * ③ **LE SCRIPT DE RÉPARATION NE DOIT PAS MENTIR.** Sur Mongo, un scalaire REQUIS à défaut
 *    ajouté après coup est **absent** des documents existants — mesuré ici : **252 comptes**
 *    au moment de D147. `repair-absent-scalars.ts` les comble. Mais le script porte une
 *    valeur RECOPIÉE du schéma : si le schéma change son défaut et pas lui, il écrira la
 *    mauvaise valeur sur des documents sains — *une réparation qui se trompe est pire qu'une
 *    absence, parce qu'on la croit faite*. Et une entrée dont le champ a disparu du schéma
 *    survit à son objet (le défaut qu'A224 lot 5 a trouvé dans son propre détecteur).
 *
 *    **CE QUE CETTE FICHE NE FAIT PAS, ET POURQUOI.** Elle n'exige PAS que les 30 scalaires
 *    requis à défaut du schéma figurent au script — ils n'y sont que 8. Un champ présent
 *    depuis la création de son modèle est toujours écrit par son créateur ; seuls les champs
 *    AJOUTÉS sont dangereux, et cela ne se lit pas dans le schéma. Un balayage qui rougirait
 *    sur 22 champs sains serait désactivé dans la semaine : *un faux positif coûte autant
 *    qu'un trou, parce qu'on finit par l'éteindre* (D110).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  DEFAULT_THEME_PREFERENCE,
  THEME_PREFERENCES,
  isThemePreference,
  resolveThemePreference,
} from "@packages/api-contracts";

const RACINE = resolve(__dirname, "../../../..");
const lire = (f: string) => readFileSync(resolve(RACINE, f), "utf8");

describe("① la liste des thèmes (D147)", () => {
  it("vaut exactement system, light, dark — et system est le défaut", () => {
    expect(THEME_PREFERENCES).toEqual(["system", "light", "dark"]);
    expect(DEFAULT_THEME_PREFERENCE).toBe("system");
  });

  it("l'ordre de la liste n'est PAS un ordre d'affichage : le défaut vient en tête", () => {
    // Si un jour quelqu'un réordonne pour une maquette, il doit lire ceci : l'écran
    // décide de son ordre, le contrat décide de l'ensemble.
    expect(THEME_PREFERENCES[0]).toBe(DEFAULT_THEME_PREFERENCE);
  });

  it("isThemePreference est un garde STRICT — il ne normalise pas", () => {
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("Light")).toBe(false); // la casse n'est pas corrigée
    expect(isThemePreference(" dark ")).toBe(false); // les espaces non plus
    expect(isThemePreference("auto")).toBe(false); // le mot d'Appearance, pas le nôtre
    expect(isThemePreference(undefined)).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });

  /**
   * `undefined` est le cas RÉEL, pas un cas limite : c'est ce qu'un `select` Prisma rend
   * pour un champ absent du document. Les 252 comptes réparés le prouvent.
   */
  it.each([
    ["system", "system"],
    ["light", "light"],
    ["dark", "dark"],
    [undefined, "system"],
    [null, "system"],
    ["", "system"],
    ["Light", "system"],
    ["auto", "system"],
    ["sombre", "system"],
    [42, "system"],
    [{}, "system"],
  ])("resolveThemePreference(%p) → %s", (brut, attendu) => {
    expect(resolveThemePreference(brut)).toBe(attendu);
  });
});

describe("② le défaut du code et celui de la base disent la même chose", () => {
  const schema = lire("prisma/schema.prisma");

  it("`User.themePreference` existe, REQUIS (pas optionnel) et à défaut", () => {
    const ligne = schema.split("\n").find((l) => /^\s*themePreference\s/.test(l));
    expect(ligne).toBeDefined();
    // Requis : un `String?` rendrait `null` indiscernable de « jamais réglé », et ce dépôt
    // a payé six fois la confusion null / absent sur Mongo.
    expect(ligne).toMatch(/themePreference\s+String\s/);
    expect(ligne).not.toMatch(/String\?/);
  });

  it("le défaut Prisma est MOT POUR MOT DEFAULT_THEME_PREFERENCE", () => {
    const m = /themePreference\s+String\s+@default\("([^"]+)"\)/.exec(schema);
    expect(m).not.toBeNull();
    expect(m?.[1]).toBe(DEFAULT_THEME_PREFERENCE);
  });

  it("le thème et la langue n'ont PAS le même défaut, et c'est délibéré (D147 1A)", () => {
    // La langue par défaut est le français — une valeur de produit. Le thème par défaut est
    // « suivre l'appareil » — une absence de valeur. Les deux réglages ne se ressemblent pas,
    // et la règle de conflit de D147 est asymétrique pour cette raison.
    expect(/preferredLocale\s+String\s+@default\("fr"\)/.test(schema)).toBe(true);
    expect(DEFAULT_THEME_PREFERENCE).not.toBe("fr");
  });
});

describe("③ le script de réparation ne ment pas sur le schéma", () => {
  const script = lire("packages/libs/prisma/scripts/repair-absent-scalars.ts");
  const schema = lire("prisma/schema.prisma");

  /** Les entrées `champ: valeur,` du tableau DEFAUTS, commentaires retirés. */
  const entrees = (() => {
    const bloc = script.slice(script.indexOf("const DEFAUTS"), script.indexOf("async function main"));
    return bloc
      .split("\n")
      .map((l) => l.split("//")[0])
      .map((l) => /^\s*(\w+):\s*(".*?"|true|false|\d+),/.exec(l))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => ({ champ: m[1], valeur: m[2].replace(/"/g, "") }));
  })();

  it("il y a bien des entrées à vérifier — un balayage qui ne balaie rien est vert pour la pire raison", () => {
    expect(entrees.length).toBeGreaterThanOrEqual(8);
  });

  it("`themePreference` y figure — sinon les comptes antérieurs restent sans le champ", () => {
    expect(entrees.map((e) => e.champ)).toContain("themePreference");
  });

  it.each(entrees.map((e) => [e.champ, e.valeur]))(
    "« %s » existe encore au schéma et son défaut y vaut toujours %s",
    (champ, valeur) => {
      // `isDeleted` vit sur trois modèles : on cherche la DÉCLARATION, pas une occurrence.
      const declarations = schema
        .split("\n")
        .map((l) => l.split("//")[0])
        .filter((l) => new RegExp(`^\\s*${champ}\\s`).test(l));
      expect(declarations.length).toBeGreaterThan(0);
      for (const d of declarations) {
        const m = /@default\((?:"([^"]+)"|(\w+))\)/.exec(d);
        expect(m).not.toBeNull();
        expect(m?.[1] ?? m?.[2]).toBe(String(valeur));
      }
    }
  );
});
