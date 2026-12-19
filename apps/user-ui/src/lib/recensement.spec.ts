/**
 * recensement.spec.ts — aucun module pur ne reste hors du harnais (A224 lot 5).
 * ==============================================================================
 * La fiche de clôture d'A224, et la plus utile du lot.
 *
 * Le harnais du site est né le 15/11 d'un constat simple : personne n'avait
 * jamais SIGNALÉ l'absence de tests, parce que **ce qui manque ne produit
 * aucun symptôme**. Il a fallu cinq lots consécutifs pour que la dette soit
 * traitée, et elle a été rappelée à l'ouverture de chacun sans jamais l'être.
 *
 * Le même aveuglement guette la suite : on couvre quinze fichiers, on
 * s'arrête, et le seizième arrive sans que rien ne le dise. Cette fiche
 * refuse ce silence — tout module PUR de `src/lib` est soit couvert, soit
 * NOMMÉ ci-dessous avec sa raison.
 *
 * Elle ne mesure pas une couverture de lignes : elle vérifie qu'aucun module
 * n'est OUBLIÉ. Les deux questions sont différentes, et la seconde est celle
 * qui a coûté cinq lots.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const LIB = resolve(__dirname);

/** Un module est « de framework » s'il tire React, Next, axios ou un client. */
const FRAMEWORK = /^import .*(react|next|axios|posthog|@tanstack)/m;

/**
 * Les modules PURS délibérément non couverts, et pourquoi. Ajouter une ligne
 * ici est une DÉCISION — c'est tout l'intérêt de la liste.
 */
const EXCEPTIONS: Record<string, string> = {
  "versements/synthese-des-versements.ts":
    "Règle de « Mes versements » (R77.4), DUPLIQUÉE OCTET POUR OCTET avec le téléphone — un `import` au travers d'une frontière de projet est une dépendance de BUILD (D93). Son COMPORTEMENT est éprouvé une fois, par les 31 fiches de `apps/mobile/src/lib/versements/versements.spec.ts`, et l'ÉGALITÉ des deux copies par `versements-natifs.spec.ts`. Doubler les fiches ici les ferait diverger : deux jeux d'assertions sur un même fichier finissent par ne plus dire la même chose.",
  "versements/lignes-de-versement.ts":
    "Règle de « Mes versements » (R77.4), DUPLIQUÉE OCTET POUR OCTET avec le téléphone — un `import` au travers d'une frontière de projet est une dépendance de BUILD (D93). Son COMPORTEMENT est éprouvé une fois, par les 31 fiches de `apps/mobile/src/lib/versements/versements.spec.ts`, et l'ÉGALITÉ des deux copies par `versements-natifs.spec.ts`. Doubler les fiches ici les ferait diverger : deux jeux d'assertions sur un même fichier finissent par ne plus dire la même chose.",
  "versements/etapes-du-virement.ts":
    "Règle de « Mes versements » (R77.4), DUPLIQUÉE OCTET POUR OCTET avec le téléphone — un `import` au travers d'une frontière de projet est une dépendance de BUILD (D93). Son COMPORTEMENT est éprouvé une fois, par les 31 fiches de `apps/mobile/src/lib/versements/versements.spec.ts`, et l'ÉGALITÉ des deux copies par `versements-natifs.spec.ts`. Doubler les fiches ici les ferait diverger : deux jeux d'assertions sur un même fichier finissent par ne plus dire la même chose.",
  "versements/mois-du-calendrier.ts":
    "Règle de « Mes versements » (R77.4), DUPLIQUÉE OCTET POUR OCTET avec le téléphone — un `import` au travers d'une frontière de projet est une dépendance de BUILD (D93). Son COMPORTEMENT est éprouvé une fois, par les 31 fiches de `apps/mobile/src/lib/versements/versements.spec.ts`, et l'ÉGALITÉ des deux copies par `versements-natifs.spec.ts`. Doubler les fiches ici les ferait diverger : deux jeux d'assertions sur un même fichier finissent par ne plus dire la même chose.",

  // Chargeurs de scripts externes : ils n'ont pas de règle, ils ont un effet
  // de bord sur le DOM. Les tester reviendrait à tester Google.
  // Appels réseau : la règle testable est dans les modules qu'ils appellent.
  "api.ts": "enveloppe de `fetch` — pas de règle propre",
  "api/auth.ts": "appels réseau — pas de règle propre",
  "geocoding/photon.ts": "appel réseau ; sa projection suivra si elle grossit",
  // Mémoire de navigateur : testée à travers ses consommateurs.
  "session-marker.ts": "marqueur de session, lu par l'intercepteur",
  "flash-toast.ts": "file d'attente de messages, sans règle de décision",
  "auth/register-flow-state.ts": "mémoire d'étape, sans règle de décision",
  "auth/hero-visuals.ts": "table d'illustrations, sans règle de décision",
  "current-locale.ts": "lit `window.location` — vérifié par les appelants",
  // D179 lot 3b — `legal/versions.ts` a DISPARU, et son exception avec lui : la
  // copie « recopiée du paquet partagé » a été remplacée par un import du
  // paquet. *Une exception qui survit à son objet devient un mensonge* — c'est
  // cette fiche qui l'a dit, le jour même.
  "aide.ts":
    "Une seule constante, l'adresse du support, comparée à sa jumelle du téléphone par une fiche du harnais mobile (D179 lot 3b) : la couvrir ici serait un doublon de cette comparaison.",
  // D259 — même forme que `aide.ts`, et la raison est une PROPRIÉTÉ du fichier
  // (il est identique à l'octet), pas un coût — ce que D109 refuse.
  "ce-qui-ne-voyage-pas.ts":
    "Copie OCTET POUR OCTET du module du téléphone, où vingt-quatre fiches éprouvent son comportement et où l'une d'elles compare les deux fichiers : le comportement vérifié là-bas est le même ici, par identité du fichier.",
  // D274 — TROISIÈME de cette forme, après `aide.ts` et `ce-qui-ne-voyage-pas.ts`,
  // et la raison reste une PROPRIÉTÉ du fichier : il est identique à l'octet.
  // D326 — QUATRIÈME de cette forme, et la ligne voisine EXPLIQUE la différence.
  // `etat-de-versement.ts`, son jumeau de sujet et de dossier, a bien une fiche
  // ici : il est né AVANT que le harnais mobile ne compare les deux copies, et
  // sa fiche d'ici garde des cas que celle de là-bas ne rejoue pas. Celui-ci
  // naît APRÈS, avec sa comparaison octet pour octet dès le premier jour —
  // *lis les lignes voisines ensemble : toute différence est soit une décision,
  // soit un bug*, et celle-ci est une décision.
  // R43.4 / D329 — CINQUIÈME de cette forme, et la raison reste une PROPRIÉTÉ du
  // fichier : il est identique à l'octet.
  "parcours-du-colis.ts":
    "Copie OCTET POUR OCTET du module du téléphone, où `parcours-du-colis.spec.ts` éprouve les huit actes, leurs acteurs, les trois refus de deviner et le gel d'un litige, et où une fiche compare les deux fichiers caractère pour caractère : une modification faite de ce seul côté rougit là-bas. Le couvrir ici serait un doublon de cette comparaison.",
  "calendrier-de-versement.ts":
    "Copie OCTET POUR OCTET du module du téléphone, où `versements-natifs.spec.ts` éprouve les quatre rythmes, les trois refus de deviner et les clés calculées des quatre dictionnaires, et où une fiche compare les deux fichiers caractère pour caractère : une modification faite de ce seul côté rougit là-bas. Le couvrir ici serait un doublon de cette comparaison.",
  "profil-voyageur.ts":
    "Copie OCTET POUR OCTET du module du téléphone, où vingt-quatre fiches éprouvent son comportement et où l'une d'elles compare les deux fichiers caractère pour caractère : une modification faite de ce seul côté rougit là-bas. Le couvrir ici serait un doublon, et c'est le site qui l'IMPORTE depuis D274 — l'assistant d'onboarding ne garde plus ses règles en ligne.",
};

/** Tous les `.ts` de `src/lib`, hors fiches et déclarations. */
function modules(dossier: string = LIB): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) return modules(chemin);
    if (!chemin.endsWith(".ts")) return [];
    if (chemin.endsWith(".spec.ts") || chemin.endsWith(".d.ts")) return [];
    return [chemin];
  });
}

/** Ce que les fiches du dossier importent réellement. */
function modulesCouverts(): Set<string> {
  const couverts = new Set<string>();
  for (const fiche of modules(LIB).concat()) void fiche;
  const parcours = (dossier: string): string[] =>
    readdirSync(dossier).flatMap((e) => {
      const p = join(dossier, e);
      if (statSync(p).isDirectory()) return parcours(p);
      return p.endsWith(".spec.ts") ? [p] : [];
    });
  for (const fiche of parcours(LIB)) {
    const source = readFileSync(fiche, "utf8");
    // Les DEUX orthographes de guillemet : la première version de cette
    // fiche ne voyait que les doubles, et déclarait « oubliés » sept modules
    // parfaitement couverts par des fiches écrites avec des simples. On vise
    // l'usage, jamais une orthographe — pour la cinquième fois ce mois-ci.
    for (const m of source.matchAll(/from ['"]@\/lib\/([^'"]+)['"]/g)) {
      couverts.add(`${m[1]}.ts`);
    }
    // ET les imports RELATIFS d'un module voisin. Le détecteur ne voyait que
    // l'alias : une fiche posée à côté de son module, qui l'importe en
    // `./module`, était déclarée absente — un faux positif de plus, après
    // celui des guillemets. On vise l'USAGE, pas l'orthographe (troisième
    // rappel de la même leçon dans ce fichier).
    for (const m of source.matchAll(/from ['"](\.[^'"]+)['"]/g)) {
      const resolu = resolve(dirname(fiche), m[1]);
      couverts.add(`${relative(LIB, resolu)}.ts`);
    }
    // ET les `require(...)`. Mesuré le 29/11 : une fiche qui chargeait son module par
    // `require("./ville-et-pays")` était déclarée ABSENTE, donc son module « oublié ».
    // C'est la TROISIÈME fois que ce détecteur vise une orthographe (`from`) au lieu de
    // l'usage (charger le module), dans le fichier même où la leçon est écrite deux fois.
    // Écrire la leçon ne suffit pas : il faut que le CRITÈRE la porte.
    for (const m of source.matchAll(/require\(['"](\.[^'"]+)['"]\)/g)) {
      const resolu = resolve(dirname(fiche), m[1]);
      couverts.add(`${relative(LIB, resolu)}.ts`);
    }
    for (const m of source.matchAll(/require\(['"]@\/lib\/([^'"]+)['"]\)/g)) {
      couverts.add(`${m[1]}.ts`);
    }
  }
  return couverts;
}

/** Un fichier de TYPES n'a aucune exécution : rien à vérifier. */
function sansExecution(chemin: string): boolean {
  const source = readFileSync(chemin, "utf8");
  return !/^export (function|const|async function)/m.test(source);
}

describe("le recensement lui-même tient debout", () => {
  it("il trouve des modules — sinon il est vert pour rien", () => {
    expect(modules().length).toBeGreaterThanOrEqual(20);
  });

  it("il trouve des fiches qui importent", () => {
    expect(modulesCouverts().size).toBeGreaterThanOrEqual(10);
  });

  it("aucune exception ne nomme un fichier DISPARU", () => {
    // Une exception qui survit à son fichier devient un mensonge silencieux.
    const presents = new Set(modules().map((f) => relative(LIB, f)));
    for (const nom of Object.keys(EXCEPTIONS)) {
      expect(presents.has(nom)).toBe(true);
    }
  });

  it("chaque exception porte une RAISON, pas un simple nom", () => {
    for (const [nom, raison] of Object.entries(EXCEPTIONS)) {
      expect(`${nom}: ${raison}`.length).toBeGreaterThan(nom.length + 20);
    }
  });
});

describe("aucun module PUR ne reste hors du harnais", () => {
  it("tout ce qui porte une règle est couvert, ou nommé", () => {
    const couverts = modulesCouverts();
    const oublies = modules()
      .filter((f) => !FRAMEWORK.test(readFileSync(f, "utf8")))
      .filter((f) => !sansExecution(f))
      .map((f) => relative(LIB, f))
      .filter((rel) => !couverts.has(rel))
      .filter((rel) => !(rel in EXCEPTIONS));

    // Si cette liste n'est pas vide : soit on écrit la fiche, soit on ajoute
    // une ligne à EXCEPTIONS avec sa raison. Les deux sont des décisions ;
    // l'oubli silencieux n'en est pas une.
    expect(oublies).toEqual([]);
  });

  it("les modules de FRAMEWORK sont hors périmètre, et c’est la frontière d’A223", () => {
    // Le harnais n'exécute pas de composant : une règle qu'on veut tester
    // SORT de l'écran. C'est déjà arrivé trois fois — `layout/tunnel.ts`
    // (D93), `search-facets.ts` (D100), `parcel-weight.ts` (D101).
    const avecFramework = modules().filter((f) => FRAMEWORK.test(readFileSync(f, "utf8")));
    for (const f of avecFramework) {
      expect(modulesCouverts().has(relative(LIB, f))).toBe(false);
    }
  });
});
