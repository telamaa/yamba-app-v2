import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";
import ts from "typescript";
import { heureDuJour, jourEtMois, jourMoisEtHeure } from "./heures-et-dates";

/**
 * heures-et-dates.spec.ts — UNE HEURE NE S'INVENTE PAS (R72 ⑦).
 * =============================================================
 * Deux choses sont gardées ici, et elles n'ont pas la même nature :
 * ① **le comportement** du module — ce que l'écran affiche ;
 * ② **le cliquet** — qu'aucun composant ne redéclare un formateur d'instant,
 *    parce que c'est la redéclaration qui a produit le défaut, pas le calcul.
 */

describe("① les minutes ne se jettent pas", () => {
  /**
   * ⛔ **LE DÉFAUT MESURÉ, ÉPINGLÉ EN NON-RÉGRESSION.** Deux copies de
   * `formatHour` rendaient `${h}h00` en lisant une vraie date : un vol à 14h35
   * s'affichait « 14h00 » sur la frise du Voyageur et « 14h35 » sur sa
   * bannière, pour le **même** `departureDate`.
   *
   * > *Un contrôle qui affiche une valeur qu'il n'applique pas est pire qu'un
   * > contrôle absent* (D100) — et ici c'est l'heure à laquelle quelqu'un doit
   * > être quelque part.
   */
  it("⛔ 14h35 reste 14h35, dans les deux langues", () => {
    const vol = new Date(2026, 11, 15, 14, 35);
    expect(heureDuJour(vol, "fr")).toBe("14h35");
    expect(heureDuJour(vol, "en")).toBe("14:35");
    expect(heureDuJour(vol, "fr")).not.toBe("14h00");
  });

  it("les minutes sont TOUJOURS sur deux chiffres, l'heure ne l'est jamais", () => {
    // « 9h05 », jamais « 9h5 » ni « 09h05 » : c'est ce que faisaient les copies
    // non fautives, et ce lot corrige un défaut — il ne redessine pas.
    expect(heureDuJour(new Date(2026, 11, 15, 9, 5), "fr")).toBe("9h05");
    expect(heureDuJour(new Date(2026, 11, 15, 9, 5), "en")).toBe("9:05");
  });

  it("une heure pile s'écrit avec ses deux zéros", () => {
    expect(heureDuJour(new Date(2026, 11, 15, 7, 0), "fr")).toBe("7h00");
    expect(heureDuJour(new Date(2026, 11, 15, 0, 0), "fr")).toBe("0h00");
  });

  /**
   * **Vingt-quatre heures des deux côtés, délibérément** (R72 ⑥) : seul le
   * séparateur change. Un `hour12` anglais rendrait « 11:45 PM » là où le
   * produit veut « 23:45 » — *un produit logistique se lit sans décodage.*
   */
  it("⛔ l'anglais reste en 24 h — seul le séparateur change", () => {
    const soir = new Date(2026, 11, 15, 23, 45);
    expect(heureDuJour(soir, "en")).toBe("23:45");
    expect(heureDuJour(soir, "en")).not.toMatch(/PM|AM/i);
  });
});

describe("② le jour et le mois suivent la langue", () => {
  const quinzeDecembre = new Date(2026, 11, 15, 10, 0);

  it("jour d'abord en français, mois d'abord sinon", () => {
    expect(jourEtMois(quinzeDecembre, "fr")).toMatch(/^15 /);
    expect(jourEtMois(quinzeDecembre, "en")).toMatch(/ 15$/);
  });

  /**
   * Le mois vient d'`Intl`, donc des données de la plateforme : *aucune table
   * de douze mots à tenir à jour*, et une troisième langue est servie sans
   * toucher au fichier. La fiche n'épingle donc pas l'abréviation exacte —
   * elle varie avec la version d'ICU — mais le fait qu'elle soit **courte** et
   * **pas un chiffre**.
   */
  it("le mois est abrégé, et ce n'est pas un numéro", () => {
    const mois = jourEtMois(quinzeDecembre, "fr").replace("15 ", "");
    expect(mois.length).toBeGreaterThanOrEqual(3);
    expect(mois.length).toBeLessThanOrEqual(10);
    expect(mois).not.toMatch(/^\d+$/);
  });

  it("l'année n'y est pas — c'est l'autre fonction qui la porte", () => {
    // `formatShortDate` de `public-trip.helpers.ts` rend « 15 décembre 2026 ».
    // *Deux fonctions qui rendent deux choses ne sont pas des copies, même
    // avec le même nom.*
    expect(jourEtMois(quinzeDecembre, "fr")).not.toContain("2026");
  });
});

describe("③ ce qui n'est pas un instant rend une chaîne VIDE, jamais « NaN »", () => {
  /**
   * ⛔ **LE GARDE QUE TROIS COPIES SUR QUATRE N'AVAIENT PAS.** `new Date(iso)`
   * sur une chaîne fautive rend `Invalid Date`, `getDate()` vaut `NaN`, et
   * l'écran affiche « NaN déc. ». Ce dépôt a payé cette famille **trois fois
   * en une journée** (A224 lots 3 et 4).
   *
   * *Toute comparaison avec `NaN` est fausse*, donc aucune condition ne
   * l'arrête : il faut le refuser à l'entrée.
   */
  it.each([
    ["chaîne vide", ""],
    ["texte", "pas une date"],
    ["ISO tronqué", "2026-13-45T99:99"],
    ["null", null],
    ["undefined", undefined],
    ["Date invalide", new Date("x")],
  ])("⛔ %s → \"\"", (_cas, valeur) => {
    expect(jourEtMois(valeur as never, "fr")).toBe("");
    expect(heureDuJour(valeur as never, "fr")).toBe("");
    expect(jourEtMois(valeur as never, "fr")).not.toContain("NaN");
    expect(heureDuJour(valeur as never, "fr")).not.toContain("NaN");
  });

  it("une chaîne ISO valide et un Date donnent le MÊME résultat", () => {
    // Les copies divergeaient jusque dans leur signature : les unes prenaient
    // un `Date`, les autres une chaîne. *Une même question ne doit pas avoir
    // deux portes.*
    const d = new Date(2026, 11, 15, 14, 35);
    expect(heureDuJour(d.toISOString(), "fr")).toBe(heureDuJour(d, "fr"));
    expect(jourEtMois(d.toISOString(), "fr")).toBe(jourEtMois(d, "fr"));
  });

  it("le couple rend les deux morceaux, assemblés par l'appelant", () => {
    expect(jourMoisEtHeure(new Date(2026, 11, 15, 14, 35), "fr")).toEqual({
      date: jourEtMois(new Date(2026, 11, 15, 14, 35), "fr"),
      heure: "14h35",
    });
    expect(jourMoisEtHeure("pas une date", "fr")).toEqual({ date: "", heure: "" });
  });
});

/**
 * ══ ④ LE CLIQUET ═══════════════════════════════════════════════════════════
 *
 * ⛔ **CORRIGER LES DEUX FAUTIFS AURAIT LAISSÉ VINGT COPIES VIVANTES**, et la
 * prochaine divergence serait arrivée sans bruit — c'est l'histoire des quatre
 * `getInitials` du dépôt (D88, A224 lots 3 et 4), où la bonne version existait
 * déjà trois lignes plus loin à chaque fois.
 *
 * *Après avoir corrigé une ligne, on compte ses jumelles* (D97) — et le
 * comptage dit que la correction n'est pas une ligne, c'est un domicile.
 *
 * ⚠️ **Et on demande à l'ANALYSEUR, jamais à une expression régulière** (D362) :
 * une déclaration peut s'écrire `function`, `const … = (…) =>`, sur une ligne
 * ou sur six. On cherche **ce qui est déclaré**, pas comment c'est écrit.
 */
const COMPOSANTS = resolve(__dirname, "../../components");

/**
 * Les fichiers d'une arborescence, par extension, sans les fiches.
 *
 * ⚠️ **`readdirSync` récursif, et non `globSync`** : `node:fs` ne l'exporte pas
 * dans les types de ce dépôt, et `TypeScript (fiches de test)` l'a dit alors que
 * Jest était vert — *une fiche verte n'est pas une fiche correcte* (A224 lot 2).
 * C'est aussi la forme des six autres balayages du site.
 */
function sousFichiers(dossier: string, extensions: string[]): string[] {
  const trouves: string[] = [];
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = resolve(dossier, e.name);
    if (e.isDirectory()) trouves.push(...sousFichiers(chemin, extensions));
    else if (extensions.some((x) => e.name.endsWith(x)) && !e.name.includes(".spec."))
      trouves.push(chemin);
  }
  return trouves;
}

/** Les fichiers de composants, sans les fiches. */
function fichiers(): string[] {
  return sousFichiers(COMPOSANTS, [".tsx"]);
}

/**
 * Les formateurs d'instant déclarés localement dans un fichier.
 *
 * ⛔ **La signature décide, pas le nom.** `DealExpiryBanner.tsx` déclare un
 * `formatTime(hours, minutes, t)` qui est un **compte à rebours** — il ne met
 * pas en forme un instant, il assemble un texte de dictionnaire. *Un homonyme
 * n'est pas une copie*, et le confondre avec les autres aurait fabriqué un
 * faux positif qu'on finit par désactiver.
 */
function formateursLocaux(chemin: string): string[] {
  const source = ts.createSourceFile(
    chemin,
    readFileSync(chemin, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const trouves: string[] = [];
  const parametreDeLocale = (params: ts.NodeArray<ts.ParameterDeclaration>) =>
    params.some((p) => /locale/i.test(p.name.getText(source)));

  const visiter = (n: ts.Node): void => {
    if (ts.isFunctionDeclaration(n) && n.name && parametreDeLocale(n.parameters)) {
      if (/^format(Time|Hour|ShortDate|DateShort|TimeShort)$/.test(n.name.text)) {
        trouves.push(n.name.text);
      }
    }
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      const init = n.initializer;
      if (
        (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) &&
        parametreDeLocale(init.parameters) &&
        /^format(Time|Hour|ShortDate|DateShort|TimeShort)$/.test(n.name.text)
      ) {
        trouves.push(n.name.text);
      }
    }
    ts.forEachChild(n, visiter);
  };
  visiter(source);
  return trouves;
}

describe("④ aucun composant ne redéclare un formateur d'instant", () => {
  /** *Un balayage qui ne balaie rien est vert pour la pire des raisons.* */
  it("le balayage a bien balayé", () => {
    expect(fichiers().length).toBeGreaterThan(200);
  });

  it("⛔ zéro déclaration locale de formateur d'instant dans src/components", () => {
    const porteurs = fichiers()
      .map((f) => [f.slice(COMPOSANTS.length + 1), formateursLocaux(f)] as const)
      .filter(([, noms]) => noms.length > 0)
      .map(([nom, noms]) => `${nom} → ${noms.join(", ")}`);
    expect(porteurs).toEqual([]);
  });

  /**
   * Le module est **pur** : il ne doit tirer ni React, ni next-intl, ni axios.
   * *Une règle qu'on ne peut pas charger dans le harnais sort de l'écran*
   * (A223/A224) — et c'est exactement pourquoi elle est testable ici.
   */
  it("le module ne dépend que de `number-format`", () => {
    const source = readFileSync(resolve(__dirname, "heures-et-dates.ts"), "utf8");
    const imports = [...source.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]);
    expect(imports).toEqual(["@/lib/number-format"]);
  });
});

/**
 * ══ ⑤ UNE HEURE NE SE MET PAS EN FORME SANS DOMICILE ═══════════════════════
 *
 * ⛔ **R72 ⑥ a décidé le 24 h, et la décision était contournée ONZE FOIS.** Un
 * appel qui ne passe pas par `intlTagFor` reçoit la locale brute — `"en"` —
 * dont ICU déduit le format **américain** :
 *
 *     new Intl.DateTimeFormat("en",    {hour:"2-digit"})  →  « 02:35 PM »
 *     new Intl.DateTimeFormat("en-GB", {hour:"2-digit"})  →  « 14:35 »
 *
 * Et `format.dateTime(x, { … })` de next-intl formate avec la locale ACTIVE.
 * Huit écrans de litige et de clôture affichaient donc « 02:35 PM » là où le
 * reste du site dit « 14:35 ».
 *
 * > *Une décision de produit qui ne vaut que là où quelqu'un a pensé à
 * > l'appliquer n'est pas une décision.*
 *
 * Trois domiciles sont donc admis, et **aucun quatrième** :
 *   ① ce module (`heureDuJour`) ;
 *   ② `intlTagFor(locale)`, qui rend `en-GB` ;
 *   ③ un **format nommé** de `i18n/formats.ts`, qui porte `hour12: false`.
 *
 * ⚠️ **Cette garde vise un USAGE, pas une orthographe** : elle ne cherche pas
 * `"en-US"` ni `hour12`, elle cherche **une demande d'heure** et regarde à qui
 * l'étiquette a été confiée. *Viser le mot raterait la prochaine façon de
 * l'écrire* — ce dépôt l'a payé cinq fois en un mois.
 */
const DEMANDE_UNE_HEURE = /hour:\s*["'](?:2-digit|numeric)["']/;

/** Les fichiers du site qui mettent en forme quelque chose, hors fiches. */
function sources(): string[] {
  const racine = resolve(__dirname, "../..");
  return ["app", "components", "lib"].flatMap((d) =>
    sousFichiers(resolve(racine, d), [".ts", ".tsx"])
  );
}

describe("⑤ une heure ne se met pas en forme sans domicile", () => {
  it("le balayage a bien balayé", () => {
    expect(sources().length).toBeGreaterThan(300);
  });

  it("⛔ aucune demande d'heure ne reçoit la locale BRUTE", () => {
    const fautifs: string[] = [];
    for (const chemin of sources()) {
      const source = sansCommentaires(readFileSync(chemin, "utf8"));
      for (const appel of [
        /new Intl\.DateTimeFormat\(\s*locale\b/g,
        /\.toLocaleString\(\s*locale\b/g,
        /\.toLocaleTimeString\(\s*locale\b/g,
      ]) {
        for (const m of source.matchAll(appel)) {
          // L'objet d'options suit l'appel : on regarde les 400 caractères qui
          // viennent, ce qui couvre une écriture sur plusieurs lignes.
          if (DEMANDE_UNE_HEURE.test(source.slice(m.index ?? 0, (m.index ?? 0) + 400))) {
            fautifs.push(chemin.split("/src/")[1]);
          }
        }
      }
    }
    expect([...new Set(fautifs)]).toEqual([]);
  });

  /**
   * ⛔ **ET AUCUN APPEL `format.dateTime` NE PORTE SES OPTIONS EN VRAC.** Un
   * objet écrit sur place échappe aux formats nommés, donc à `hour12: false`,
   * donc à la décision. *Corriger les onze et laisser le douzième arriver en
   * silence serait la forme même du défaut que ce lot répare.*
   */
  it("⛔ `format.dateTime` cite un format NOMMÉ dès qu'il demande une heure", () => {
    const fautifs: string[] = [];
    for (const chemin of sources()) {
      const source = sansCommentaires(readFileSync(chemin, "utf8"));
      for (const m of source.matchAll(/\bformat\.dateTime\(/g)) {
        const suite = source.slice(m.index ?? 0, (m.index ?? 0) + 400);
        if (DEMANDE_UNE_HEURE.test(suite)) fautifs.push(chemin.split("/src/")[1]);
      }
    }
    expect([...new Set(fautifs)]).toEqual([]);
  });

  /**
   * Les formats nommés portent la décision, et une fiche la relit : *un
   * commentaire qui dit « 24 h » ne fait pas 24 heures.*
   */
  it("chaque format nommé qui porte une heure porte `hour12: false`", () => {
    const source = readFileSync(resolve(__dirname, "../../i18n/formats.ts"), "utf8");
    const avecHeure = [...source.matchAll(/^\s{4}(\w+): \{([^}]*)\},$/gm)].filter(
      (m) => /hour:/.test(m[2] ?? "") || /\.\.\.HEURE/.test(m[2] ?? "")
    );
    expect(avecHeure.length).toBeGreaterThanOrEqual(3);
    expect(source).toContain("hour12: false");
  });
});
