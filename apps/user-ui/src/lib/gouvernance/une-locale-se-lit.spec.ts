import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { sansCommentaires } from "@packages/source/sans-commentaires";

/**
 * une-locale-se-lit.spec.ts — ON LIT UNE LOCALE, ON NE LA RECONSTRUIT PAS (R72 ⑤).
 * ================================================================================
 * **Née d'un comptage, et le comptage disait autre chose que ce qu'on croyait.**
 * Le cliquet de R72 ② annonçait 176 ternaires `isFr` restants, présentés comme « du
 * texte à migrer ». En les classant par **ce que leurs branches contiennent**, onze
 * d'entre eux ne portaient **aucun texte** :
 *
 *     intlTagFor(isFr ? "fr" : "en")      ← cinq fois
 *     language={isFr ? "fr" : "en"}       ← trois fois
 *     isFr ? "fr-FR" : "en-US"            ← deux fois
 *     KIND_LABELS[kind]?.[isFr ? "fr" : "en"]  ← une fois
 *
 * ── CE QUE C'EST VRAIMENT : UN ALLER-RETOUR AVEC PERTE ──────────────────────────
 * `intlTagFor` prend **une locale**. Ces cinq appels partaient de la locale, la
 * réduisaient à un booléen, puis **réinventaient la locale** pour la lui rendre :
 *
 *     locale ──▶ isFr (booléen) ──▶ "fr" | "en" ──▶ intlTagFor(…)
 *                ^^^^^^^^^^^^^^ l'information est perdue ICI
 *                               ^^^^^^^^^^^^^^^ et réinventée LÀ
 *
 * *Un booléen de langue ne répond qu'à « est-ce du français ? », jamais à
 * « laquelle ».* Avec une troisième langue, chacune de ces onze lignes sert de
 * l'anglais sans qu'aucune erreur ne se produise — et le dépôt a écrit « N langues »
 * dans ses décisions de recette.
 *
 * ── ET LE DÉPÔT AVAIT DÉJÀ LA RÉPONSE, AVEC UN DOMICILE ─────────────────────────
 * `UiPreferencesProvider` rétrécit la locale **une seule fois**
 * (`useLocale() as UiLang`) et l'expose en `lang`. C'est la source typée du site ;
 * les onze lignes l'ignoraient. *Une source de vérité que l'on n'importe pas est un
 * commentaire* (D110).
 *
 * ⚠️ **Et D367 5A avait DÉJÀ corrigé deux de ces lignes la veille**, dans le même
 * dossier, en notant « le dépôt avait déjà la bonne entrée ». Il en restait onze.
 * *Après avoir corrigé une ligne, on compte ses jumelles* (D97, A224 lot 4) — et un
 * comptage vaut mieux qu'un souvenir, puisque le souvenir disait « deux ».
 *
 * ── CE QUE CETTE FICHE VISE, ET CE QU'ELLE NE VISE PAS ──────────────────────────
 * Elle **ne touche pas** aux ternaires qui portent du TEXTE : ceux-là sont la dette
 * de R72, suivie par le cliquet, et ils se migrent domaine par domaine. Elle vise
 * **la reconstruction d'une locale**, qui est un défaut et non une dette.
 *
 * ⛔ **Et elle demande à l'ANALYSEUR, jamais à une expression régulière** (D362) :
 * elle cherche une expression conditionnelle dont **les deux branches sont des
 * littéraux en forme de locale**, quel que soit le nom de la condition. Viser
 * l'orthographe `isFr ? "fr" : "en"` raterait `estFr`, `lang === "fr" ? …` et les
 * retours à la ligne — *on vise un usage, jamais une orthographe.*
 */

const SRC = resolve(__dirname, "../..");

/**
 * Une étiquette de locale **DE CETTE APPLICATION** : `fr`, `en`, `fr-FR`, `en-US`…
 *
 * ⛔ **Le premier jet acceptait n'importe quel digramme** (`/^[a-z]{2}…/`) et a
 * accusé `ordered ? "ol" : "ul"` — deux noms de balises HTML. *Un faux positif
 * coûte autant qu'un trou, parce qu'on finit par le désactiver* (D110). On vise
 * donc **les langues que ce produit sert**, pas la forme générale d'un code BCP 47 :
 * le détecteur appartient à cette application, pas à la norme.
 */
const LANGUES_DU_PRODUIT = ["fr", "en"] as const;
const EN_FORME_DE_LOCALE = new RegExp(`^(${LANGUES_DU_PRODUIT.join("|")})([-_][A-Za-z]{2,4})?$`);

type Trouvaille = { fichier: string; ligne: number; code: string };

/**
 * **LE DOMICILE.** `intlTagFor` EST la conversion locale → étiquette : son corps
 * est forcément la forme que cette fiche interdit ailleurs. *Un détecteur qui
 * accuse la source de vérité qu'il protège n'a pas compris ce qu'il garde.*
 */
const DOMICILE = "lib/number-format.ts";

/**
 * **Les reconstructions qui survivent, et POURQUOI.** Patron du recensement
 * d'A224 lot 5 : la raison est obligatoire, et **une exception qui nomme un
 * fichier devenu innocent rougit** — sinon elle survit à son objet.
 */
const EXCEPTIONS: Record<string, string> = {
  "components/layout/MaintenanceBanner.tsx":
    "Celle-ci rend `en-GB`, pas `en-US` : la remplacer par `intlTagFor` CHANGERAIT l'affichage (« 18 Dec 2026, 23:45 » contre « Dec 18, 2026, 11:45 PM »). Le dépôt porte DEUX avis — `intlTagFor` dit `en-US`, et `paliers-du-jour.ts` écrit « les deux locales du produit (fr, en-GB côté UE) ». C'est un arbitrage produit, pas un remaniement : on le NOMME plutôt que de trancher en silence au milieu d'un lot technique.",
};

/** Tous les fichiers de source du site, fiches exclues. */
function fichiersDuSite(): string[] {
  const out: string[] = [];
  const parcourir = (dossier: string) => {
    for (const e of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = resolve(dossier, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (/\.tsx?$/.test(e.name) && !e.name.includes(".spec.")) out.push(chemin);
    }
  };
  parcourir(SRC);
  return out;
}

/**
 * Les ternaires dont les DEUX branches sont des littéraux en forme de locale.
 *
 * On ne regarde pas la condition : qu'elle s'appelle `isFr`, `estFr` ou
 * `lang === "fr"`, le défaut est le même — *une locale sort d'un booléen, donc d'une
 * information déjà réduite.*
 */
function reconstructionsDeLocale(): Trouvaille[] {
  const trouvees: Trouvaille[] = [];
  for (const chemin of fichiersDuSite()) {
    const texte = readFileSync(chemin, "utf8");
    // Lecture rapide avant d'analyser : analyser 400 fichiers coûte, les filtrer non.
    if (!/["'][a-z]{2}([-_][A-Za-z]{2,4})?["']/.test(texte)) continue;

    const sf = ts.createSourceFile(chemin, texte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visiter = (n: ts.Node): void => {
      if (ts.isConditionalExpression(n)) {
        const litteral = (x: ts.Node): string | null =>
          ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x) ? x.text : null;
        const a = litteral(n.whenTrue);
        const b = litteral(n.whenFalse);
        if (
          a !== null && b !== null &&
          a !== b &&
          EN_FORME_DE_LOCALE.test(a) && EN_FORME_DE_LOCALE.test(b)
        ) {
          trouvees.push({
            fichier: chemin.slice(SRC.length + 1),
            ligne: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1,
            code: n.getText(sf).replace(/\s+/g, " ").slice(0, 80),
          });
        }
      }
      ts.forEachChild(n, visiter);
    };
    visiter(sf);
  }
  return trouvees;
}

describe("⛔ une locale se LIT — elle ne se reconstruit pas depuis un booléen", () => {
  it("le balayage lit bien le site — sinon tout le reste est vert pour rien", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(fichiersDuSite().length).toBeGreaterThanOrEqual(300);
  });

  it("⛔ aucun ternaire ne rend une étiquette de locale", () => {
    const fautifs = reconstructionsDeLocale()
      .filter((t) => t.fichier !== DOMICILE && !(t.fichier in EXCEPTIONS))
      .map((t) => `${t.fichier}:${t.ligne} → ${t.code}`);
    expect(fautifs).toEqual([]);
  });

  it("le DOMICILE porte bien la conversion — la fiche garde ce qui existe", () => {
    // Si `intlTagFor` disparaissait, la fiche interdirait une reconstruction sans
    // offrir d'alternative : une garde qui bloque sans aider.
    const chez = reconstructionsDeLocale().filter((t) => t.fichier === DOMICILE);
    expect(chez.length).toBe(1);
    expect(readFileSync(resolve(SRC, DOMICILE), "utf8")).toContain("export function intlTagFor");
  });

  it("⛔ chaque exception porte une raison, et nomme un fichier qui en a encore besoin", () => {
    const fautifs = new Set(reconstructionsDeLocale().map((t) => t.fichier));
    const fantomes = Object.keys(EXCEPTIONS).filter((f) => !fautifs.has(f));
    expect(fantomes).toEqual([]);
    for (const raison of Object.values(EXCEPTIONS)) expect(raison.length).toBeGreaterThan(60);
  });

  it("⛔ et le détecteur attrape bien les quatre formes qui existaient", () => {
    /**
     * **Un détecteur qu'on n'a pas vu rougir n'a rien prouvé.** On lui soumet les
     * quatre écritures réellement trouvées le 18/12/2026, et trois tournures qu'il ne
     * doit PAS accuser — *un faux positif coûte autant qu'un trou, parce qu'on finit
     * par le désactiver* (D110).
     */
    const analyser = (code: string): number => {
      const sf = ts.createSourceFile("essai.tsx", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      let n = 0;
      const litteral = (x: ts.Node): string | null =>
        ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x) ? x.text : null;
      const visiter = (noeud: ts.Node): void => {
        if (ts.isConditionalExpression(noeud)) {
          const a = litteral(noeud.whenTrue);
          const b = litteral(noeud.whenFalse);
          if (a !== null && b !== null && a !== b && EN_FORME_DE_LOCALE.test(a) && EN_FORME_DE_LOCALE.test(b)) n += 1;
        }
        ts.forEachChild(noeud, visiter);
      };
      visiter(sf);
      return n;
    };

    // Les quatre formes retirées par R72 ⑤ — toutes doivent être vues.
    expect(analyser(`const t = intlTagFor(isFr ? "fr" : "en");`)).toBe(1);
    expect(analyser(`<C language={isFr ? "fr" : "en"} />`)).toBe(1);
    expect(analyser(`const tag = isFr ? "fr-FR" : "en-US";`)).toBe(1);
    expect(analyser(`const l = MAP[k]?.[isFr ? "fr" : "en"];`)).toBe(1);
    // …y compris écrites autrement : on vise l'usage, pas l'orthographe.
    expect(analyser(`const t = estFr\n  ? "fr"\n  : "en";`)).toBe(1);
    expect(analyser(`const t = lang === "fr" ? "fr-FR" : "en-GB";`)).toBe(1);

    // Et ce qu'il ne doit PAS accuser.
    expect(analyser(`const mot = isFr ? "oui" : "no";`)).toBe(0); // du texte, pas une locale
    expect(analyser(`const t = isFr ? "fr" : "fr";`)).toBe(0); // deux fois la même : pas un choix
    expect(analyser(`const t = lire(locale);`)).toBe(0); // une lecture, précisément ce qu'on veut
    // ⛔ Le faux positif du premier jet : deux balises HTML, pas deux langues.
    expect(analyser(`const Tag = ordered ? "ol" : "ul";`)).toBe(0);
    expect(analyser(`const dir = rtl ? "ar" : "he";`)).toBe(0); // des langues, mais pas les NÔTRES
  });

  it("la source TYPÉE de la locale a un seul domicile, et il est nommé", () => {
    /**
     * *Une règle écrite dans un composant partagé ne protège personne si rien
     * n'oblige à s'en servir* (D110). On vérifie donc que le domicile existe toujours
     * et qu'il rétrécit bien la locale **une fois** : le jour où cette ligne
     * disparaît, la fiche ci-dessus interdirait une reconstruction sans offrir
     * d'alternative, et ce serait une garde qui bloque sans aider.
     */
    const fournisseur = readFileSync(
      resolve(SRC, "components/providers/UiPreferencesProvider.tsx"),
      "utf8"
    );
    expect(fournisseur).toContain('export type UiLang = "fr" | "en"');
    expect(fournisseur).toMatch(/useLocale\(\)\s+as\s+UiLang/);
    expect(fournisseur).toMatch(/lang:\s*UiLang/);
  });

  it("✅ la DETTE de R72 ⑤ est PAYÉE : la locale est typée globalement (R72 ⑥)", () => {
    /**
     * **Cette fiche portait la dette, et elle devait échouer le jour où elle
     * serait payée.** Elle exigeait `expect(declarants).toEqual([])` — c'est-à-dire
     * *« l'augmentation n'existe pas encore »* — précisément pour rappeler de la
     * retirer de la liste. R72 ⑥ l'a posée ; l'assertion s'inverse.
     *
     * *Une dette écrite dans une fiche qui rougit quand on la solde est une dette
     * qu'on n'oublie pas* — et c'est la seule forme qui ait tenu, ici, en un jour.
     *
     * ── CE QUE L'AUGMENTATION CHANGE ───────────────────────────────────────────
     * `use-intl` dérive son type de l'interface `AppConfig` :
     *
     *     export type Locale = AppConfig extends { Locale: infer L } ? L : string;
     *
     * `useLocale()` rend donc `"fr" | "en"` et non plus `string`. La
     * reconstruction qu'interdit la fiche ci-dessus devient **inutile** plutôt
     * qu'interdite : *ce qu'un contrôle requis peut attraper, il doit l'attraper*
     * (D126).
     *
     * ⚠️ **Prix mesuré avant d'être payé : 21 fichiers**, tous des pages dont les
     * `params.locale` étaient typés `string`. Ils sont 33 à être typés désormais —
     * *une règle appliquée seulement là où elle se plaint n'est pas une règle.*
     */
    const declarants = fichiersDuSite().filter((f) =>
      /declare module ["'](use-intl|next-intl)["']/.test(readFileSync(f, "utf8"))
    );
    expect(declarants).toHaveLength(1);
    expect(declarants[0]).toMatch(/i18n[/\\]next-intl\.d\.ts$/);

    const declaration = readFileSync(resolve(SRC, "i18n/next-intl.d.ts"), "utf8");
    expect(declaration).toMatch(/interface AppConfig/);
    expect(declaration).toMatch(/Locale:\s*\(typeof routing\.locales\)\[number\]/);
  });

  it("⛔ et la FRONTIÈRE est un garde de type, jamais un `as any`", () => {
    /**
     * Une chaîne ne devient une `Locale` qu'à **un seul endroit** : `request.ts`.
     * Il écrivait `routing.locales.includes(locale as any)` — une validation réelle
     * **à l'exécution**, dont le résultat était **jeté au typage**. *Un `as any` ne
     * contourne pas un type, il efface une preuve.*
     *
     * `hasLocale` est le garde de type de next-intl, et le dépôt s'en servait déjà
     * dans `app/[locale]/layout.tsx`, à un fichier de là.
     */
    const frontiere = readFileSync(resolve(SRC, "i18n/request.ts"), "utf8");
    expect(frontiere).toContain("hasLocale(routing.locales, demandee)");
    /**
     * ⛔ **ON DÉPOUILLE LES COMMENTAIRES AVANT DE CHERCHER.** Le premier jet a
     * rougi sur **le commentaire qui explique le défaut** : la ligne « un `as any`
     * ne contourne pas un type » contient `as any`. *Sixième fois ce mois-ci qu'une
     * garde vise un mot et attrape son explication* (A224 lot 5, D110) — et le
     * dépôt a l'outil pour cela depuis R64.
     */
    expect(sansCommentaires(frontiere)).not.toMatch(/locale as any/);
  });

  it("⚠️ la dette SUIVANTE est nommée : 98 helpers locaux prennent encore `locale: string`", () => {
    /**
     * **Mesuré pendant R72 ⑥, pas supposé.** 131 déclarations `locale: string`
     * existaient ; **33** étaient des paramètres de route et sont typées. Les **98**
     * autres sont des `formatPrice`, `formatDateShort`, `formatShortDate`… —
     * des helpers de mise en forme **recopiés fichier par fichier**.
     *
     * C'est la maladie de D123 (quinze copies de `formatEur`) dans une autre
     * famille : les **dates et les heures**. Elle se solde comme D123 l'a fait, par
     * un module partagé — **pas ici** : *un lot qui type la locale n'est pas le lot
     * qui mutualise les formateurs.*
     *
     * Cette fiche ne fait que **tenir le chiffre**, pour qu'il ne se redécouvre pas.
     * Une fourchette, parce qu'un chiffre exact rougirait au premier fichier touché
     * sans rien apprendre à personne.
     */
    const total = fichiersDuSite().reduce((n, f) => {
      const lignes = readFileSync(f, "utf8").split("\n");
      return n + lignes.filter((l) => /locale: string/.test(l) && !/params/i.test(l)).length;
    }, 0);
    expect(total).toBeGreaterThan(60);
    expect(total).toBeLessThan(120);
  });
});
