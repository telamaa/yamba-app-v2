import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { formatSetting, inputBounds, inputStep, toInput, toStored } from "@/lib/settings-format";

/**
 * settings-format.spec.ts — L'ALLER-RETOUR EUROS ↔ CENTIMES (R73.2).
 * ==================================================================
 * Ce module convertit ce qu'un administrateur SAISIT en ce que la base
 * STOCKE. La règle non négociable du dépôt est « des centimes en `Int`, jamais
 * de `Float` » : une conversion qui perd un centime écrit une valeur fausse
 * dans `PlatformSettings`, et **un réglage n'est jamais rétroactif** (D62) —
 * donc l'erreur reste.
 *
 * ── ⛔ CE QUE CETTE FICHE NE GARDE PAS, ET POURQUOI C'EST ÉCRIT ──────────────
 * `SETTING_GROUP_ORDER` est **déjà gardé** par
 * `apps/user-ui/src/lib/parametres-tous-visibles.spec.ts`, qui lit ce fichier
 * avec `readFileSync` et confronte l'ordre au catalogue — *un groupe absent de
 * la liste rend toute une section invisible dans la page d'administration.*
 *
 * **On ne le double pas** : *une garde plus faible qui double une garde
 * existante ne protège rien, elle rassure* (D352, payé le matin même avec
 * `cles-servies.spec.ts`). C'est écrit ici pour que personne ne l'ajoute.
 */

const CATALOGUE = resolve(
  __dirname,
  "../../../../packages/libs/api-contracts/src/admin/platform-settings.schema.ts"
);

const def = (unit: string) => ({ unit }) as Parameters<typeof toStored>[0];

describe("⛔ l'aller-retour euros ↔ centimes ne perd JAMAIS un centime", () => {
  it("un montant du catalogue revient à l'identique", () => {
    for (const cents of [0, 1, 99, 100, 299, 2_485, 100_000, 999_999]) {
      expect(toStored(def("cents"), toInput(def("cents"), cents))).toBe(cents);
    }
  });

  it("⛔ et le résultat stocké est un ENTIER — jamais un flottant", () => {
    // `0.1 * 100` vaut 10.000000000000002 : sans `Math.round`, la base
    // recevrait un Float, ce que la règle non négociable interdit.
    for (const euros of [0.1, 0.07, 2.99, 24.85, 1_234.56]) {
      const stocke = toStored(def("cents"), euros);
      expect(Number.isInteger(stocke)).toBe(true);
    }
    expect(toStored(def("cents"), 0.1)).toBe(10);
    expect(toStored(def("cents"), 24.85)).toBe(2_485);
  });

  it("les autres unités passent SANS conversion — une seule unité est en centimes", () => {
    for (const u of ["percent", "kg", "coef", "hours", "days", "months", "minutes", "rating", "mb"]) {
      expect(toStored(def(u), 42)).toBe(42);
      expect(toInput(def(u), 42)).toBe(42);
    }
  });

  it("le pas et les bornes suivent la MÊME unité que la valeur", () => {
    // Un pas en centimes sur un champ en euros ferait avancer de 100 € au clic.
    const d = { unit: "cents", step: 50, min: 100, max: 100_000 } as Parameters<typeof inputBounds>[0] &
      Parameters<typeof inputStep>[0];
    expect(inputStep(d)).toBe(0.5);
    expect(inputBounds(d)).toEqual({ min: 1, max: 1_000 });
    const j = { unit: "days", step: 1, min: 1, max: 30 } as typeof d;
    expect(inputStep(j)).toBe(1);
    expect(inputBounds(j)).toEqual({ min: 1, max: 30 });
  });
});

describe("⛔ `formatSetting` couvre TOUTES les unités du catalogue", () => {
  /**
   * Une unité absente du `switch` tombe dans le `default`, qui rend **le nombre
   * NU**. *Un nombre sans son unité est un nombre qui ment* : « 15 » ne dit pas
   * s'il s'agit de 15 %, 15 jours ou 15 €, et c'est une page où l'on règle la
   * commission de la plateforme.
   */
  const unitesDuCatalogue = (): string[] => {
    const source = readFileSync(CATALOGUE, "utf8");
    return [...new Set([...source.matchAll(/unit:\s*"([a-z]+)"/g)].map((m) => m[1]))].sort();
  };

  it("la lecture du catalogue fonctionne — sinon la fiche est verte pour rien", () => {
    expect(unitesDuCatalogue().length).toBeGreaterThanOrEqual(5);
    expect(unitesDuCatalogue()).toContain("cents");
  });

  /**
   * ⚠️ **PREMIER JET : CETTE FICHE A RENDU UN FAUX POSITIF, ET ELLE A CHANGÉ DE
   * NATURE PLUTÔT QUE DE SEUIL.** Elle exigeait un suffixe pour CHAQUE unité et
   * rougissait sur `count` — or **un comptage n'a légitimement aucun suffixe**
   * (« 15 » est la bonne réponse pour « nombre de tentatives »). *Un faux
   * positif dans un balayage coûte autant qu'un trou, parce qu'on finit par le
   * désactiver.*
   *
   * Elle demande donc l'autre chose, et c'est la bonne : chaque unité du
   * catalogue est **traitée par un `case`** ou **nommée ici avec sa raison** —
   * le patron d'A224 lot 5, où la raison est obligatoire.
   */
  const SANS_SUFFIXE: Record<string, string> = {
    count: "un comptage n'a pas d'unité : « 15 tentatives » s'écrit 15, et le libellé de la clé porte le mot",
  };

  const casDuSwitch = (): Set<string> => {
    const source = readFileSync(resolve(__dirname, "settings-format.ts"), "utf8");
    return new Set([...source.matchAll(/case\s+"([a-z]+)":/g)].map((m) => m[1]));
  };

  it("⛔ chaque unité du catalogue est TRAITÉE par un `case`, ou nommée sans suffixe", () => {
    const cas = casDuSwitch();
    expect(cas.size).toBeGreaterThanOrEqual(5); // la lecture a bien lu
    const oubliees = unitesDuCatalogue().filter((u) => !cas.has(u) && !(u in SANS_SUFFIXE));
    expect(oubliees).toEqual([]);
  });

  it("une unité nommée sans suffixe porte une RAISON, et elle existe vraiment", () => {
    // *Une exception sans raison est une omission déguisée* (A224 lot 5), et
    // *une exception qui survit à son objet est un mensonge archivé.*
    for (const [unite, raison] of Object.entries(SANS_SUFFIXE)) {
      expect(raison.length).toBeGreaterThan(20);
      expect(unitesDuCatalogue()).toContain(unite);
    }
  });

  it("⛔ et elle ne doit PAS avoir de `case` — sinon l'exception est périmée", () => {
    expect(Object.keys(SANS_SUFFIXE).filter((u) => casDuSwitch().has(u))).toEqual([]);
  });

  it("une somme s'affiche en euros avec DEUX décimales, à la française", () => {
    expect(formatSetting(def("cents"), 2_485)).toContain("24,85");
    expect(formatSetting(def("cents"), 300)).toContain("3,00"); // recette § 5.20 : « 3.00 € » était un défaut
    expect(formatSetting(def("cents"), 2_485)).toContain("€");
  });

  it("une unité inconnue rend le nombre plutôt que de jeter — mais elle ne doit pas exister", () => {
    // Le repli est un filet, pas une permission : la fiche ci-dessus interdit
    // qu'une unité du catalogue y tombe.
    expect(() => formatSetting(def("inconnue"), 7)).not.toThrow();
  });
});
