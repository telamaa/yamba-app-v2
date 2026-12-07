import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * tableaux-de-gouvernance.spec.ts — UN TABLEAU DÉCAPITÉ N'EST PLUS UN TABLEAU
 * ============================================================================
 * Les documents de `context/` sont lus avant toute tâche non triviale, et ils
 * sont **cumulatifs** : chaque lot y ajoute un chapitre, et deux branches qui
 * ajoutent le leur en même temps se recousent à la main.
 *
 * ── LE DÉFAUT, ET IL EST MÉCANIQUE ──────────────────────────────────────────
 * `git` fusionne en **partageant les lignes identiques**. Or deux chapitres
 * voisins écrivent, mot pour mot :
 *
 *     ## Les règles
 *     | № | Règle | Statut |
 *     |---|---|---|
 *
 * La fusion fond donc ces trois lignes en un seul exemplaire, et le **second**
 * tableau se retrouve **décapité** : collé à la prose qui le précède, rendu en
 * texte brut avec des barres verticales. Sept règles métier cessent d'être un
 * tableau sans qu'aucune ligne ne soit perdue.
 *
 * > **Un script qui vérifie qu'aucune ligne n'est PERDUE ne dit rien de ce qui
 * > a été FUSIONNÉ.**
 *
 * Mesuré le 07/12/2026 : **dix** tableaux dans cet état, dans quatre documents,
 * dont six tables de **règles métier** (`RG-VILLE`, `RG-TRI`, `RG-TRJ`,
 * `RG-ADR`) et deux tables de **chiffres mesurés**. Les dix en-têtes ont été
 * restitués depuis le commit qui les avait écrits, ou depuis le tableau frère
 * du même document — *on relit le précédent du dépôt, on n'invente pas.*
 *
 * ── POURQUOI UNE FICHE, ET PAS UNE RELECTURE ────────────────────────────────
 * Parce que le défaut naît d'une FUSION, pas d'une faute de frappe : il
 * apparaît dans un fichier que personne n'a édité, à un endroit que le diff
 * montre comme un simple déplacement. *Ce qui empêche la répétition est la
 * structure, pas la mémoire* (D105).
 *
 * ── CE QU'ELLE NE VISE PAS, ET CE QUE ÇA A COÛTÉ DE L'APPRENDRE ─────────────
 * Le premier jet de ce détecteur rendait **douze** cas, dont **deux faux
 * positifs** :
 *   · un séparateur écrit avec des espaces (`| ---- | ---- |`), parfaitement
 *     valide, que le motif `|---` ne reconnaissait pas ;
 *   · une ligne de PROSE repliée sur un `| null` — le bout d'un type inline
 *     `number | null` coupé en fin de ligne.
 *
 * *Un faux positif dans un balayage coûte autant qu'un trou, parce qu'on finit
 * par le désactiver* (D110). D'où les deux discriminants ci-dessous : un
 * séparateur se reconnaît par sa FORME, et une rangée de tableau a une barre
 * d'ouverture **et** une de fermeture — une prose repliée n'en a qu'une.
 *
 * Elle ignore aussi le contenu des clôtures ``` : un `|` y est une union de
 * types ou un tube de shell, jamais une cellule.
 */
const RACINE = resolve(__dirname, "../../../..");
const CONTEXT = join(RACINE, "context");

/** Un séparateur Markdown, avec ou sans espaces, avec ou sans alignement. */
const SEPARATEUR = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

/**
 * Une rangée de tableau porte une barre d'OUVERTURE et une de FERMETURE.
 * Une ligne de prose repliée sur `| null` n'en a qu'une : c'est le
 * discriminant, et il a été trouvé par un faux positif.
 */
function estRangee(ligne: string): boolean {
  return ligne.trimStart().startsWith("|") && (ligne.match(/\|/g) ?? []).length >= 2;
}

/** Les lignes, le contenu des clôtures ``` remplacé par du vide (positions gardées). */
function horsDesCloturesDeCode(lignes: readonly string[]): string[] {
  const out: string[] = [];
  let dedans = false;
  for (const l of lignes) {
    if (l.trim().startsWith("```")) {
      dedans = !dedans;
      out.push("");
      continue;
    }
    out.push(dedans ? "" : l);
  }
  return out;
}

function documents(): string[] {
  return readdirSync(CONTEXT)
    .filter((f) => f.endsWith(".md"))
    .sort();
}

/** Les tableaux dont la première rangée n'est précédée ni suivie d'un séparateur. */
function tableauxDecapites(fichier: string): string[] {
  const brut = readFileSync(join(CONTEXT, fichier), "utf8").split("\n");
  const lignes = horsDesCloturesDeCode(brut);
  const trouves: string[] = [];
  for (let i = 0; i < lignes.length; i += 1) {
    const l = lignes[i] as string;
    if (!estRangee(l)) continue;
    const precedente = i > 0 ? (lignes[i - 1] as string) : "";
    // Milieu de tableau, ou première rangée de données sous son séparateur.
    if (estRangee(precedente) || SEPARATEUR.test(precedente)) continue;
    // En-tête en règle : la ligne SUIVANTE est le séparateur.
    if (SEPARATEUR.test((lignes[i + 1] as string) ?? "")) continue;
    trouves.push(`${fichier}:${i + 1}  ${(brut[i] as string).slice(0, 70)}`);
  }
  return trouves;
}

describe("les tableaux des documents de gouvernance ont tous leur en-tête", () => {
  it("aucun tableau décapité dans `context/`", () => {
    const fautifs = documents().flatMap(tableauxDecapites);
    // Le message NOMME les endroits : un balayage qui rougit doit dire où.
    expect(fautifs).toEqual([]);
  });

  it("et la garde se garde : le balayage a bien lu des tableaux", () => {
    /**
     * *Un balayage qui ne balaie rien est vert pour la pire des raisons* —
     * c'est le défaut qu'A224 lot 5 avait trouvé dans son propre détecteur.
     * Si une refonte de `context/` ou un changement de chemin rendait la
     * lecture muette, cette fiche resterait verte en ne gardant plus rien.
     */
    const rangees = documents().reduce((total, f) => {
      const lignes = horsDesCloturesDeCode(readFileSync(join(CONTEXT, f), "utf8").split("\n"));
      return total + lignes.filter(estRangee).length;
    }, 0);
    expect(rangees).toBeGreaterThan(2_000);
    expect(documents().length).toBeGreaterThan(10);
  });
});

describe("le détecteur lui-même, éprouvé sur des cas écrits à la main", () => {
  /**
   * Un détecteur qui balaie des milliers de lignes doit être éprouvé sur des
   * cas CHOISIS, sinon on ne sait pas ce qu'il refuse. Les quatre derniers cas
   * sont les faux positifs du premier jet : ils doivent rester acceptés.
   */
  const cas: Array<[string, readonly string[], boolean]> = [
    ["un tableau en règle", ["| a | b |", "|---|---|", "| 1 | 2 |"], false],
    ["un tableau décapité", ["du texte", "| 1 | 2 |", "| 3 | 4 |"], true],
    ["un séparateur AVEC espaces", ["| a | b |", "| --- | --- |", "| 1 | 2 |"], false],
    ["un séparateur aligné", ["| a | b |", "|:---|---:|", "| 1 | 2 |"], false],
    ["une prose repliée sur `| null`", ["un type `number", "| null`. Et la suite."], false],
    ["une union de types dans une clôture", ["```ts", "type T = 'a' | 'b';", "```"], false],
  ];

  it.each(cas)("%s", (_nom, lignes, attenduDecapite) => {
    const vus: string[] = [];
    const sansCode = horsDesCloturesDeCode(lignes);
    for (let i = 0; i < sansCode.length; i += 1) {
      const l = sansCode[i] as string;
      if (!estRangee(l)) continue;
      const prec = i > 0 ? (sansCode[i - 1] as string) : "";
      if (estRangee(prec) || SEPARATEUR.test(prec)) continue;
      if (SEPARATEUR.test((sansCode[i + 1] as string) ?? "")) continue;
      vus.push(l);
    }
    expect(vus.length > 0).toBe(attenduDecapite);
  });
});
