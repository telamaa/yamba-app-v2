import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { sansCommentaires } from "@packages/source/sans-commentaires";
import {
  dureeEnHeuresEtMinutes, montantMontre, nombreMontre, poidsAvecUnite, poidsMontre, tailleDeFichier,
} from "./quantites";

/**
 * quantites.spec.ts — UNE QUANTITÉ SE LIT DANS LA LANGUE DU LECTEUR (R72 ⑦).
 * ===========================================================================
 * Même découpage que `heures-et-dates.spec.ts` : ① le **comportement**, ②
 * le **cliquet** qui empêche la vingt-cinquième copie.
 */

describe("① un nombre s'écrit dans la langue de celui qui le lit", () => {
  /**
   * ⛔ **LE DÉFAUT MESURÉ, ÉPINGLÉ EN NON-RÉGRESSION.** `BookingParcelChecklist`
   * écrivait `new Intl.NumberFormat("fr-FR", …)` : un lecteur anglophone voyait
   * « 2,5 » — virgule française — dans un écran entièrement anglais. C'est
   * **D108 mot pour mot**, toujours vivant deux mois après.
   */
  it("⛔ 2,5 en français, 2.5 en anglais — le séparateur suit la langue", () => {
    expect(nombreMontre(2.5, "fr")).toBe("2,5");
    expect(nombreMontre(2.5, "en")).toBe("2.5");
    expect(poidsMontre(2.5, "en")).not.toContain(",");
  });

  it("un entier n'a pas de décimale, un fractionnaire en a une ou deux", () => {
    // *Un zéro décimal de trop se lit comme une précision qu'on n'a pas.*
    expect(nombreMontre(3, "fr")).toBe("3");
    expect(nombreMontre(2.25, "fr")).toBe("2,25");
    expect(nombreMontre(2.256, "fr")).toBe("2,26");
  });

  /**
   * ⚠️ **Mon premier attendu disait « 24,5 » — la fiche avait tort, pas le
   * code.** Un montant à centimes en porte **deux**, toujours : « 24,50 » et
   * non « 24,5 ». *Un prix à une décimale se lit comme un nombre, pas comme une
   * somme*, et c'est l'arbitrage que les quatre copies portaient déjà.
   */
  it("un montant rond n'a pas de centimes, un montant à centimes en a DEUX", () => {
    expect(montantMontre(24, "fr")).toBe("24");
    expect(montantMontre(24.5, "fr")).toBe("24,50");
    expect(montantMontre(24.47, "fr")).toBe("24,47");
  });
});

describe("② deux poids, deux noms — parce qu'ils rendent deux choses", () => {
  /**
   * ⛔ **SIX COPIES, QUATRE CORPS, DEUX SORTIES.** Trois rendaient le nombre
   * seul, deux le nombre **avec son unité**. *Même nom, deux sorties* : un
   * copier-coller entre les deux ajoutait ou retirait le « kg », et rien ne le
   * disait.
   */
  it("⛔ l'un porte l'unité, l'autre pas — et c'est leur nom qui le dit", () => {
    expect(poidsMontre(2.5, "fr")).toBe("2,5");
    expect(poidsAvecUnite(2.5, "fr")).toContain("kg");
    expect(poidsMontre(2.5, "fr")).not.toContain("kg");
  });

  it("l'unité vient d'`Intl`, donc de la plateforme", () => {
    // *On ne réécrit pas ce qu'ICU sait déjà* : l'espace et la place de l'unité
    // sont les siennes, et elles changent avec la langue.
    expect(poidsAvecUnite(2, "en")).toMatch(/^2\s?kg$/);
  });
});

describe("③ la durée rend des NOMBRES, parce que « h » est un mot", () => {
  /**
   * ⛔ **LES DEUX COPIES ÉCRIVAIENT « 2 h 05 » DANS LES DEUX LANGUES.** Un
   * anglophone ne lit pas le « h » détaché du français. *Une règle qui porte
   * son libellé force sa traduction à vivre avec elle* (D274) — donc elle n'en
   * porte pas.
   */
  /**
   * ⚠️ **Mon premier jet visait `JSON.stringify(d)`, qui contient les NOMS des
   * champs** — « heures », « minutes » — donc il rougissait sur des lettres qui
   * ne sortent jamais à l'écran. *On vise ce qui est rendu, pas ce qui le
   * transporte* : sixième fois ce mois-ci qu'une garde vise la forme au lieu de
   * l'usage.
   */
  it("⛔ elle ne rend aucune lettre", () => {
    const d = dureeEnHeuresEtMinutes(125);
    expect(d).toEqual({ heures: 2, minutes: "05" });
    expect(`${d.heures}${d.minutes}`).not.toMatch(/[a-z]/i);
  });

  it("une heure pleine rend `null` pour ses minutes, jamais « 00 »", () => {
    // *Une heure pleine ne s'écrit pas « 2 h 00 » dans une carte de résultat.*
    expect(dureeEnHeuresEtMinutes(120)).toEqual({ heures: 2, minutes: null });
    expect(dureeEnHeuresEtMinutes(0)).toEqual({ heures: 0, minutes: null });
  });

  it("les minutes sont toujours sur deux chiffres quand elles sont servies", () => {
    expect(dureeEnHeuresEtMinutes(65).minutes).toBe("05");
    expect(dureeEnHeuresEtMinutes(119).minutes).toBe("59");
  });
});

describe("④ une taille absente rend « », jamais « null B »", () => {
  /**
   * ⛔ **LE GARDE EXISTAIT D'UN CÔTÉ ET PAS DE L'AUTRE.** Deux fichiers du
   * même dossier, l'un rendait `""`, l'autre `"null B"`. *Deux lignes
   * voisines, l'une gardée et l'autre non : toute différence est une décision
   * ou un bug* (A224 lot 4) — ici un bug.
   */
  it.each([["null", null], ["undefined", undefined], ["zéro", 0], ["négatif", -5], ["NaN", NaN]])(
    "⛔ %s → \"\"",
    (_cas, v) => {
      expect(tailleDeFichier(v as never)).toBe("");
    }
  );

  it("les trois paliers", () => {
    expect(tailleDeFichier(512)).toBe("512 B");
    expect(tailleDeFichier(1536)).toBe("1.5 KB");
    expect(tailleDeFichier(2 * 1024 * 1024 + 300 * 1024)).toBe("2.3 MB");
  });
});

/**
 * ══ ⑤ LE CLIQUET ═══════════════════════════════════════════════════════════
 *
 * Même forme que celui de `heures-et-dates.spec.ts`, et même raison : *après
 * avoir corrigé une ligne, on compte ses jumelles* (D97). Vingt-quatre copies
 * ont disparu ; c'est la vingt-cinquième qu'il faut empêcher.
 */
const COMPOSANTS = resolve(__dirname, "../../components");
const NOMS = /^format(Number|Amount|Weight|Size|Duration)$/;

function sousFichiers(dossier: string): string[] {
  const trouves: string[] = [];
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = resolve(dossier, e.name);
    if (e.isDirectory()) trouves.push(...sousFichiers(chemin));
    else if (e.name.endsWith(".tsx") && !e.name.includes(".spec.")) trouves.push(chemin);
  }
  return trouves;
}

/** Les formateurs de quantité déclarés localement dans un fichier. */
function formateursLocaux(chemin: string): string[] {
  const source = ts.createSourceFile(
    chemin, readFileSync(chemin, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX
  );
  const trouves: string[] = [];
  const visiter = (n: ts.Node): void => {
    if (ts.isFunctionDeclaration(n) && n.name && NOMS.test(n.name.text)) trouves.push(n.name.text);
    if (
      ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer &&
      (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)) &&
      NOMS.test(n.name.text)
    ) trouves.push(n.name.text);
    ts.forEachChild(n, visiter);
  };
  visiter(source);
  return trouves;
}

describe("⑤ aucun composant ne redéclare un formateur de quantité", () => {
  it("le balayage a bien balayé", () => {
    expect(sousFichiers(COMPOSANTS).length).toBeGreaterThan(200);
  });

  it("⛔ zéro déclaration locale dans src/components", () => {
    const porteurs = sousFichiers(COMPOSANTS)
      .map((f) => [f.slice(COMPOSANTS.length + 1), formateursLocaux(f)] as const)
      .filter(([, noms]) => noms.length > 0)
      .map(([nom, noms]) => `${nom} → ${noms.join(", ")}`);
    expect(porteurs).toEqual([]);
  });

  /**
   * ⛔ **ET AUCUNE ÉTIQUETTE DE LOCALE ÉCRITE EN DUR.** `"fr-FR"` dans un
   * composant est le défaut exact que ce lot a trouvé : *une locale se lit,
   * elle ne se reconstruit pas* (R72 ⑤).
   */
  it("⛔ aucun composant n'écrit une étiquette de locale en dur", () => {
    /**
     * ⚠️ **ET IL FAUT DÉPOUILLER LES COMMENTAIRES, SINON LE DÉTECTEUR SE MORD.**
     * Mon premier jet rougissait sur `BookingParcelChecklist.tsx` — à cause du
     * commentaire que j'y avais écrit pour **dénoncer** le `"fr-FR"` qu'il
     * portait. *Un faux positif dans un balayage coûte autant qu'un trou, parce
     * qu'on finit par le désactiver* — et celui-ci était dans le détecteur, pour
     * la cinquième fois en un mois.
     */
    const fautifs = sousFichiers(COMPOSANTS).filter((f) =>
      /new Intl\.[A-Za-z]+\(\s*["'](fr|en)(-[A-Z]{2})?["']/.test(
        sansCommentaires(readFileSync(f, "utf8"))
      )
    );
    expect(fautifs.map((f) => f.slice(COMPOSANTS.length + 1))).toEqual([]);
  });

  it("le module ne dépend que de `number-format`", () => {
    const source = readFileSync(resolve(__dirname, "quantites.ts"), "utf8");
    expect([...source.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1])).toEqual([
      "@/lib/number-format",
    ]);
  });
});
