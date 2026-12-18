import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  ACTION_LABEL,
  dateTime,
  daysSince,
  exportPeriodProblem,
  hoursUntil,
  money,
  parseEurosToCents,
  TRUST_LEVEL_LABEL,
} from "@/lib/format";

/**
 * format.spec.ts — LA FAMILLE `NaN`, TROUVÉE UNE CINQUIÈME FOIS (R73.2).
 * ======================================================================
 * A224 a trouvé ce défaut **quatre fois** côté site — `formatExpiresIn`,
 * `formatMemberSince`, `formatRelativeDate`, `getInitials`. `admin-ui` n'avait
 * aucune fiche, donc personne n'avait regardé. **Mesuré le 18/12/2026, avant
 * d'écrire une ligne de correction :**
 *
 *   · `money(NaN)` rendait **« NaN € »**, `money(Infinity)` **« ∞ € »** — sur
 *     le dossier d'ARGENT d'un deal ;
 *   · ⛔ `dateTime("pas-une-date")` **JETAIT** `RangeError: Invalid time value`
 *     — `Intl.DateTimeFormat` refuse une `Invalid Date`. Ce n'est pas un
 *     affichage de travers, **c'est un rendu React qui casse** ;
 *   · `daysSince` et `hoursUntil` rendaient `NaN`, et **toute comparaison avec
 *     `NaN` est fausse** : la file des litiges affichait **« J+NaN »** et
 *     **« attend le Voyageur · NaN h »**, sans même signaler la ligne comme
 *     ancienne. *Le dernier cas d'une cascade n'est pas un cas, c'est un
 *     fourre-tout.*
 *
 * `== null` ne suffit pas : **`NaN` n'est pas `null`.**
 */

const RACINE = resolve(__dirname, "../../../..");

describe("⛔ `money` — l'argent ne s'affiche jamais « NaN »", () => {
  it("met en forme une somme en centimes", () => {
    expect(money(2_485)).toContain("24,85");
    expect(money(0)).toContain("0,00");
  });

  it("rend « — » pour une valeur absente", () => {
    expect(money(null)).toBe("—");
    expect(money(undefined)).toBe("—");
  });

  it("⛔ rend « — » pour NaN et pour l'infini — non-régression mesurée", () => {
    expect(money(Number.NaN)).toBe("—");
    expect(money(Number.POSITIVE_INFINITY)).toBe("—");
    expect(money(Number.NEGATIVE_INFINITY)).toBe("—");
  });

  it("ne rend JAMAIS la chaîne « NaN », quelle que soit l'entrée", () => {
    for (const x of [Number.NaN, Infinity, -Infinity, null, undefined, 0, -1, 1e21]) {
      expect(money(x as number)).not.toContain("NaN");
    }
  });

  it("respecte la devise demandée — un montant sans sa devise est un montant faux", () => {
    expect(money(1_000, "USD")).not.toEqual(money(1_000, "EUR"));
  });
});

describe("⛔ `dateTime` — une date illisible ne doit pas FAIRE JETER", () => {
  it("met en forme une date valide", () => {
    expect(dateTime("2026-12-18T22:05:00.000Z")).toMatch(/2026/);
  });

  it("rend « — » pour une valeur absente", () => {
    expect(dateTime(null)).toBe("—");
    expect(dateTime(undefined)).toBe("—");
    expect(dateTime("")).toBe("—");
  });

  it("⛔ NE JETTE PAS sur une date illisible — non-régression mesurée", () => {
    // Avant R73.2 : RangeError: Invalid time value, donc un rendu React cassé.
    for (const x of ["pas-une-date", "2026-13-45", "null", "{}"]) {
      expect(() => dateTime(x)).not.toThrow();
      expect(dateTime(x)).toBe("—");
    }
  });
});

describe("⛔ `daysSince` et `hoursUntil` rendent `null`, jamais `NaN`", () => {
  it("comptent correctement une durée connue", () => {
    const hier = new Date(Date.now() - 36 * 3_600_000).toISOString();
    expect(daysSince(hier)).toBe(1);
    const dans3h = new Date(Date.now() + 2.5 * 3_600_000).toISOString();
    expect(hoursUntil(dans3h)).toBe(3); // arrondi au plafond
  });

  it("⛔ rendent null — et jamais NaN — sur une entrée illisible", () => {
    // `NaN` rendait toute comparaison fausse : la branche finale d'une cascade
    // s'exécutait SANS qu'aucune condition l'ait choisie.
    for (const x of ["pas-une-date", "", null, undefined]) {
      expect(daysSince(x)).toBeNull();
      expect(hoursUntil(x)).toBeNull();
      expect(Number.isNaN(daysSince(x) as number)).toBe(false);
      expect(Number.isNaN(hoursUntil(x) as number)).toBe(false);
    }
  });

  it("une échéance passée rend bien un nombre ≤ 0, qui est un CAS et non une absence", () => {
    // Il faut distinguer « échéance dépassée » de « échéance inconnue » : les
    // deux menaient au même affichage avant la correction.
    const passe = new Date(Date.now() - 5 * 3_600_000).toISOString();
    expect(hoursUntil(passe)).toBeLessThanOrEqual(0);
    expect(hoursUntil(passe)).not.toBeNull();
  });
});

describe("⛔ `parseEurosToCents` — une saisie d'argent, et ses bornes", () => {
  it("accepte les deux séparateurs décimaux", () => {
    expect(parseEurosToCents("12,50")).toBe(1_250);
    expect(parseEurosToCents("12.50")).toBe(1_250);
    expect(parseEurosToCents("7")).toBe(700);
  });

  it("tolère les espaces de groupement, y compris insécables", () => {
    // Un copier-coller depuis un tableur ramène des U+00A0 et U+202F.
    expect(parseEurosToCents("1 234,56")).toBe(123_456);
    expect(parseEurosToCents("1 234,56")).toBe(123_456);
    expect(parseEurosToCents("1 234,56")).toBe(123_456);
  });

  it("⛔ REFUSE ce qui n'est pas une somme — un remboursement se saisit, il ne se devine pas", () => {
    for (const x of ["", " ", "abc", "-5", "12,345", "1,2,3", "12€", "1e3", "."]) {
      expect(Number.isNaN(parseEurosToCents(x))).toBe(true);
    }
  });

  it("n'accepte jamais plus de DEUX décimales — un centime ne se divise pas", () => {
    expect(Number.isNaN(parseEurosToCents("1,999"))).toBe(true);
    expect(parseEurosToCents("1,99")).toBe(199);
  });

  it("rend un ENTIER de centimes — jamais un flottant (règle non négociable du dépôt)", () => {
    for (const x of ["0,01", "12,34", "999,99"]) {
      expect(Number.isInteger(parseEurosToCents(x))).toBe(true);
    }
  });
});

describe("la borne d'un export de période", () => {
  it("refuse une fenêtre plus large que la limite", () => {
    expect(exportPeriodProblem("2024-01-01", "2026-01-01")).not.toBeNull();
  });

  it("accepte une fenêtre normale", () => {
    expect(exportPeriodProblem("2026-01-01", "2026-03-01")).toBeNull();
  });

  it("refuse une période à l'envers plutôt que d'exporter zéro ligne en silence", () => {
    expect(exportPeriodProblem("2026-03-01", "2026-01-01")).not.toBeNull();
  });
});

describe("⛔ LES LIBELLÉS SONT UN MIROIR TENU À LA MAIN — et il est confronté", () => {
  /**
   * `format.ts` fait **533 lignes**, en grande partie des dictionnaires qui
   * MIROITENT des énumérations du serveur. Mesuré le 18/12/2026 :
   * **47 contre 47** pour les actions d'audit — *juste ce jour-là, maintenu à
   * la main, gardé par personne* (D356).
   *
   * Un libellé manquant ne casse rien : il fait **lire un identifiant technique**
   * à l'opérateur dans le journal d'audit — famille du défaut D83.
   *
   * On LIT la source (`readFileSync`), on ne l'importe pas : *un `import` au
   * travers d'une frontière de projet est une dépendance de BUILD* (D93).
   */
  const valeursDe = (chemin: string, debut: string, fin: string): string[] => {
    const source = readFileSync(resolve(RACINE, chemin), "utf8");
    const i = source.indexOf(debut);
    expect(i).toBeGreaterThanOrEqual(0);
    const bloc = source.slice(i, source.indexOf(fin, i));
    return [...new Set([...bloc.matchAll(/"([A-Z][A-Z0-9_]*)"/g)].map((m) => m[1]))].sort();
  };

  it("la lecture du contrat fonctionne — sinon la fiche est verte pour rien", () => {
    const actions = valeursDe("packages/libs/admin-audit/src/index.ts", "export const ADMIN_ACTIONS", "] as const;");
    expect(actions.length).toBeGreaterThanOrEqual(40);
    expect(actions).toContain("EXPORTED");
  });

  it("⛔ CHAQUE action d'audit du serveur porte un libellé dans le back-office", () => {
    const actions = valeursDe("packages/libs/admin-audit/src/index.ts", "export const ADMIN_ACTIONS", "] as const;");
    const sansLibelle = actions.filter((a) => !(a in ACTION_LABEL));
    expect(sansLibelle).toEqual([]);
  });

  it("et aucun libellé ne survit à une action SUPPRIMÉE du serveur", () => {
    // *Une exception qui survit à son objet devient un mensonge archivé*
    // (A224 lot 5) — ici : un libellé orphelin fait croire qu'une action existe.
    const actions = new Set(valeursDe("packages/libs/admin-audit/src/index.ts", "export const ADMIN_ACTIONS", "] as const;"));
    const orphelins = Object.keys(ACTION_LABEL).filter((k) => !actions.has(k));
    expect(orphelins).toEqual([]);
  });

  it("aucun libellé n'est vide ni égal à son code technique", () => {
    for (const [code, libelle] of Object.entries(ACTION_LABEL)) {
      expect(libelle.trim().length).toBeGreaterThan(2);
      expect(libelle).not.toBe(code);
    }
  });

  it("⛔ les niveaux de confiance du serveur ont TOUS leur libellé (D71)", () => {
    // Le type `TrustLevel` est une UNION, pas un tableau : on le lit tel qu'il
    // est déclaré, plutôt que de recopier ses quatre valeurs ici — *une fiche
    // qui recopie la chose qu'elle garde ne garde rien.*
    const source = readFileSync(resolve(RACINE, "packages/libs/trust/index.ts"), "utf8");
    const ligne = /export type TrustLevel\s*=\s*([^;]+);/.exec(source)?.[1];
    expect(ligne).toBeTruthy();
    const niveaux = [...(ligne as string).matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]);
    expect(niveaux.length).toBeGreaterThanOrEqual(4);
    const sansLibelle = niveaux.filter((n) => !TRUST_LEVEL_LABEL[n]);
    expect(sansLibelle).toEqual([]);
  });
});
