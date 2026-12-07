import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * les-fiches-sont-typecheckees.spec.ts — UN PROJET QUI A DES FICHES LES TYPECHECKE
 * ==================================================================================
 * **Le défaut est structurel, et il se répète parce qu'il est invisible.**
 *
 * Chaque projet a une solution `tsconfig.json` qui ne contient aucun fichier :
 * elle ne fait que RÉFÉRENCER des programmes (`tsconfig.app.json`,
 * `tsconfig.spec.json`). Le contrôle de CI `TypeScript (fiches de test)` joue
 * `nx run-many --target=typecheck --all`, et chaque cible lance `tsc -p
 * <projet>` : **si la solution ne référence pas le programme des fiches, les
 * `.spec.ts` ne sont typecheckés par PERSONNE.**
 *
 * Et `nx test` ne les voit pas non plus : le préréglage `@nx/jest` de ts-jest
 * **ne remonte pas les diagnostics**. Donc une erreur de typage dans une fiche
 * ne casse ni le typecheck, ni les tests, ni la construction.
 *
 * ── CE QUE ÇA A COÛTÉ, MESURÉ ───────────────────────────────────────────────
 * Le 06/12, `trip-service` : **sept** erreurs dormaient dans trois fiches.
 * Le 07/12 (A226), la même mesure sur les quatre projets restants :
 *
 *   · `deal-service` → **19 erreurs**, dont trois classes de vrai défaut :
 *       ① neuf appels à `deliver` omettaient `photoUrls`, requis APRÈS analyse
 *         (`.default([])` : optionnel en entrée, requis en sortie) — les fiches
 *         exerçaient une forme que la production ne peut pas recevoir ;
 *       ② une doublure de paiement **n'implémentait pas `inspect`**, requise
 *         depuis D58 — donc aucune fiche ne pouvait atteindre un chemin qui
 *         inspecte ;
 *       ③ une doublure d'e-mail déclarée **sans paramètre**, rendant illisible
 *         l'assertion qui lisait son argument.
 *   · `notification-service`, `message-service` → **0**. L'absence de
 *     référence n'avait rien caché chez eux, et c'est précisément pour cela
 *     qu'on ne pouvait pas le savoir sans mesurer.
 *
 * ── CE QUE CETTE FICHE GARDE ────────────────────────────────────────────────
 * Une seule chose, et elle est vérifiable hors ligne : **tout projet qui
 * contient au moins un `.spec.ts` et possède un `tsconfig.spec.json` doit le
 * RÉFÉRENCER dans sa solution.** Elle ne juge pas le contenu des fiches ; elle
 * garantit que quelqu'un les lit.
 *
 * *Ce qui empêche la répétition est la structure, pas la mémoire* (D105) — et
 * ce défaut a déjà été corrigé une fois, projet par projet, sans garde.
 */
const RACINE = resolve(__dirname, "../../../..");
const APPS = join(RACINE, "apps");

/**
 * Un `tsconfig` est du JSON **avec commentaires et virgules traînantes**. Il
 * faut donc les retirer avant `JSON.parse` — et **pas avec une expression
 * régulière**.
 *
 * ── CE QUE LE PREMIER JET A CASSÉ, ET C'EST INSTRUCTIF ──────────────────────
 * Il dépouillait les commentaires avec `/\/\*[\s\S]*?\*\//g`. Or
 * `apps/admin-ui/tsconfig.json` contient :
 *
 *     "paths": { "@/*": ["src/*"] }
 *
 * Le `/*` est **dans une chaîne**. L'expression l'a pris pour un début de
 * commentaire et a tout mangé jusqu'au `*​/` suivant — qui est dans
 * `["src/*"]`. Le JSON devenait invalide, et la fiche ne démarrait même pas.
 *
 * > **Un dépouilleur de commentaires qui ignore les chaînes de caractères
 * > détruit exactement les fichiers qu'il doit lire.**
 *
 * C'est la **quatrième fois ce mois-ci** qu'un détecteur de ce dépôt contient
 * le défaut qu'il cherche (A224 lot 5, A225, D247, ici). D'où ce scanner : il
 * tient l'état « suis-je dans une chaîne ? », ce qu'aucune expression régulière
 * ne sait faire.
 */
function sansCommentaires(brut: string): string {
  let out = "";
  let dansChaine = false;
  let echappe = false;
  for (let i = 0; i < brut.length; i += 1) {
    const c = brut[i] as string;
    if (dansChaine) {
      out += c;
      if (echappe) echappe = false;
      else if (c === "\\") echappe = true;
      else if (c === '"') dansChaine = false;
      continue;
    }
    if (c === '"') {
      dansChaine = true;
      out += c;
      continue;
    }
    if (c === "/" && brut[i + 1] === "/") {
      while (i < brut.length && brut[i] !== "\n") i += 1;
      out += "\n";
      continue;
    }
    if (c === "/" && brut[i + 1] === "*") {
      const fin = brut.indexOf("*/", i + 2);
      i = fin === -1 ? brut.length : fin + 1;
      continue;
    }
    out += c;
  }
  return out;
}

function lireTsconfig(chemin: string): { references?: Array<{ path?: string }> } {
  // Les virgules traînantes, qu'un `tsconfig` autorise et que JSON refuse. Ce
  // remplacement-ci est sûr APRÈS le scanner : une virgule dans une chaîne
  // n'est jamais suivie d'une accolade fermante hors chaîne.
  const brut = sansCommentaires(readFileSync(chemin, "utf8")).replace(/,(\s*[}\]])/g, "$1");
  return JSON.parse(brut) as { references?: Array<{ path?: string }> };
}

/** Les `.spec.ts` d'un dossier, récursivement. */
function compterLesFiches(dossier: string): number {
  if (!existsSync(dossier)) return 0;
  let total = 0;
  for (const entree of readdirSync(dossier)) {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) total += compterLesFiches(chemin);
    else if (/\.spec\.tsx?$/.test(entree)) total += 1;
  }
  return total;
}

type Projet = { nom: string; fiches: number; solution: string; aUnProgrammeDeFiches: boolean; reference: boolean };

const PROJETS: Projet[] = readdirSync(APPS)
  .filter((nom) => statSync(join(APPS, nom)).isDirectory())
  .filter((nom) => existsSync(join(APPS, nom, "tsconfig.json")))
  .map((nom) => {
    const dossier = join(APPS, nom);
    const solution = join(dossier, "tsconfig.json");
    const spec = join(dossier, "tsconfig.spec.json");
    const refs = (lireTsconfig(solution).references ?? []).map((r) => r.path ?? "");
    return {
      nom,
      fiches: compterLesFiches(join(dossier, "src")),
      solution,
      aUnProgrammeDeFiches: existsSync(spec),
      reference: refs.some((p) => /tsconfig\.spec\.json$/.test(p)),
    };
  });

/**
 * Les projets dont la forme est AUTRE, avec leur raison — **vérifiée, pas
 * supposée**. *Une exception sans raison est une omission déguisée* (A224 lot 5),
 * et une raison fausse est pire qu'absente.
 */
const EXCEPTIONS: Record<string, string> = {
  // Vérifié dans `apps/mobile/package.json` : la cible `typecheck` est
  // surchargée en `tsc --noEmit -p tsconfig.json && tsc --noEmit -p
  // tsconfig.spec.json`. Les DEUX programmes sont lancés, donc la référence
  // serait redondante — et A223 a choisi cette forme pour que le programme de
  // Metro ne déclare JAMAIS le contrat Zod (zod hors du bundle).
  mobile: "cible typecheck surchargée : les DEUX programmes sont lancés (A223), et Metro ne doit pas voir le contrat Zod",
  // Même forme, posée par A224, et vérifiée au même endroit.
  "user-ui": "cible typecheck surchargée : les DEUX programmes sont lancés (A224), même forme que le mobile",
  // Vérifié par `tsc -p … --listFiles` : leur tsconfig UNIQUE inclut déjà
  // leurs fiches (4 fichiers de leur `src`, la fiche comprise). Pas de
  // découpage app/spec, donc rien à référencer.
  "api-gateway-e2e": "projet e2e généré par Nx : un programme UNIQUE, qui inclut déjà sa fiche (vérifié au --listFiles)",
  "auth-service-e2e": "projet e2e généré par Nx : un programme UNIQUE, qui inclut déjà sa fiche (vérifié au --listFiles)",
  // Le harnais navigateur n'est PAS un contrôle de CI (choix assumé), mais il
  // A une cible typecheck, qui lance son programme unique.
  e2e: "harnais Playwright : programme unique, lancé par sa propre cible typecheck",
};

describe("tout projet qui a des fiches les fait typechecker", () => {
  it("la garde se garde : les projets ont bien été lus", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(PROJETS.length).toBeGreaterThanOrEqual(7);
    expect(PROJETS.map((p) => p.nom)).toContain("deal-service");
    expect(PROJETS.some((p) => p.fiches > 100)).toBe(true);
  });

  it("**aucun programme de fiches n'est orphelin de sa solution**", () => {
    /**
     * Le cœur de la fiche. Un `tsconfig.spec.json` qui existe mais que la
     * solution ne référence pas — et dont la cible `typecheck` ne le lance pas
     * à la main — est un programme que **personne** ne lance.
     */
    const orphelins = PROJETS.filter(
      (p) => p.aUnProgrammeDeFiches && !p.reference && !(p.nom in EXCEPTIONS)
    ).map((p) => `${p.nom} (${p.fiches} fiche(s), tsconfig.spec.json non référencé)`);
    expect(orphelins).toEqual([]);
  });

  it("et un projet qui a des fiches a un programme pour les lire", () => {
    // L'autre sens : des `.spec.ts` sans aucun programme pour les typechecker.
    const sansProgramme = PROJETS.filter(
      (p) => p.fiches > 0 && !p.aUnProgrammeDeFiches && !(p.nom in EXCEPTIONS)
    ).map((p) => `${p.nom} (${p.fiches} fiche(s), aucun tsconfig.spec.json)`);
    expect(sansProgramme).toEqual([]);
  });

  it("chaque exception porte une RAISON, et pas un haussement d’épaules", () => {
    // Même mécanique qu'A224 lot 5 : sous vingt caractères, ce n'est pas une
    // raison. Et une exception qui nomme un projet DISPARU rougit aussi —
    // sinon elle survit à son objet et devient un mensonge archivé.
    const noms = new Set(PROJETS.map((p) => p.nom));
    for (const [projet, raison] of Object.entries(EXCEPTIONS)) {
      expect(raison.length).toBeGreaterThan(20);
      expect(noms.has(projet)).toBe(true);
    }
    expect(Object.keys(EXCEPTIONS).length).toBeGreaterThan(2);
  });

  it("DETTE SOLDÉE (A227) : `api-gateway` a des fiches, et quelqu’un les lit", () => {
    /**
     * **Cette fiche affirmait `toBe(0)`, et c'était fait pour rougir.** Le
     * commentaire d'origine le disait : « la fiche ne l'exige pas encore — elle
     * le COMPTE, pour qu'au jour où la passerelle gagnera une fiche, personne
     * n'ait à redécouvrir qu'elle n'en avait aucune ». Ce jour est A227.
     *
     * *Une dette se solde en changeant la garde qui la nommait, jamais en la
     * supprimant* : l'assertion s'inverse au lieu de disparaître, et la
     * passerelle rejoint la règle commune des deux `it` ci-dessus — des fiches,
     * donc un `tsconfig.spec.json`, donc une référence dans la solution.
     *
     * Ce que ce `it` garde en PLUS de la règle commune, et qui lui est propre :
     * **que la passerelle ne retombe pas à zéro fiche.** Supprimer un fichier
     * de fiches est silencieux pour tous les autres contrôles.
     */
    const passerelle = PROJETS.find((p) => p.nom === "api-gateway");
    expect(passerelle).toBeDefined();
    expect(passerelle?.fiches).toBeGreaterThan(0);
    expect(passerelle?.aUnProgrammeDeFiches).toBe(true);
    expect(passerelle?.reference).toBe(true);
  });
});
