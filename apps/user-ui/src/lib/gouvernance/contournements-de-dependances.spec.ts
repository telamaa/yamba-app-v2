/**
 * contournements-de-dependances.spec.ts — les `overrides` disent pourquoi ils existent (R63).
 * ============================================================================================
 * ── POURQUOI CETTE FICHE EXISTE ─────────────────────────────────────────────
 * R63 a dû poser un `override` sur **`follow-redirects`** pour fermer une vulnérabilité HAUTE :
 * **`nx@23.2.0` l'épingle À L'EXACT** (`"follow-redirects": "1.16.0"`, sans caret), donc aucune
 * montée n'était possible — `npm audit fix` annonçait un correctif et n'en appliquait aucun, et la
 * seule issue qu'il proposait était `--force`, c'est-à-dire **un rétrogradage de Nx**.
 *
 * ── CE QU'ELLE GARDE, ET CE N'EST PAS LA PRÉSENCE DES ENTRÉES ───────────────
 * `CLAUDE.md` porte déjà la leçon, mot pour mot, à propos de `--legacy-peer-deps` :
 *
 * > *Un contournement gardé après la disparition de sa raison est pire qu'un contournement qui n'a
 * > jamais marché : rien ne rappelle qu'il est là.*
 *
 * Donc ① **chaque entrée porte sa raison écrite**, et ② **l'entrée `follow-redirects` ROUGIT le jour
 * où Nx cesse de l'épingler à l'exact** — parce que ce jour-là elle devient un poids mort qui fige
 * une version pour rien. C'est la forme du recensement d'A224 lot 5 : *une exception qui survit à
 * son objet devient un mensonge tranquille.*
 *
 * ⚠️ **ET DEUX FICHIERS DE GOUVERNANCE N'ÉTAIENT DÉCLARÉS DANS AUCUNE ENTRÉE NX.** C'est le défaut
 * R60 ④, trouvé en appliquant **sa propre liste de contrôle** (« ma fiche lit-elle quelque chose
 * hors du projet ? ») — et il était **plus large qu'annoncé** :
 *
 *   · `package.json` / `package-lock.json` — **3** fiches les lisaient déjà (`alias`,
 *     `les-fiches-sont-typecheckees`, `aucun-google-dans-le-navigateur`) ;
 *   · `CLAUDE.md` — **8** fiches, dont `la-gouvernance-dit-vrai`, **dont tout le métier est de tenir
 *     `ci.yml` et le tableau de `CLAUDE.md` en phase**. Celle-là aurait été resservie verte le jour
 *     où quelqu'un édite ce tableau, *c'est-à-dire le seul jour où elle a quelque chose à dire.*
 *
 * Les trois chemins sont désormais dans `fichiersLusParLesFiches`. **Le coût est assumé** : toute
 * édition de `CLAUDE.md` invalide le cache de tests — *c'est exactement ce qu'on veut, puisque huit
 * fiches en dépendent.*
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const RACINE = resolve(__dirname, "../../../../..");
const lire = (chemin: string) => readFileSync(resolve(RACINE, chemin), "utf8");
const manifeste = JSON.parse(lire("package.json")) as {
  overrides?: Record<string, string>;
  devDependencies?: Record<string, string>;
  dependencies?: Record<string, string>;
};
const verrou = JSON.parse(lire("package-lock.json")) as {
  packages: Record<string, { version?: string; dependencies?: Record<string, string> }>;
};

/**
 * **La raison de chaque contournement, en clair.** Elle est obligatoire et doit dépasser vingt
 * caractères — *une exception sans raison est une omission déguisée* (A224 lot 5).
 */
const RAISONS: Record<string, string> = {
  uuid: "une version ancienne traînait dans l'arbre et faisait diverger deux copies du même paquet",
  "deepmerge-ts": "aligné sur la version attendue par la chaîne Nx, sinon deux copies coexistent",
  qs: "remonté au-dessus de la version vulnérable qu'une dépendance transitive figeait",
  "follow-redirects": "R63 — `nx` l'épingle À L'EXACT en 1.16.0, qui est vulnérable (haute) ; sans ce contournement la seule issue d'`audit fix` était un RÉTROGRADAGE de Nx",
  axios:
    "R69 — `nx@23.2.0` l'épingle À L'EXACT en 1.18.1, vulnérable (DOUZE avis hauts dont un SSRF par `maxRedirects: 0` non appliqué). Le produit tenait déjà 1.22.0 par son caret ; ce contournement ferme la copie nichée de Nx, exactement comme `follow-redirects`",
  "brace-expansion":
    "R69 — vulnérable de 4.0.0 à 5.0.11 (trois avis hauts, dont deux épuisements de pile). L'arbre en portait QUATRE versions (1.1.22, 2.1.8, 5.0.9, 5.1.2) : les unifier en 5.1.6 impose un majeur aux consommateurs de 1.x et 2.x, et la batterie des huit projets l'a validé",
  "smol-toml":
    "R69 — vulnérable jusqu'à 1.8.0 (deux avis hauts : déni de service sur un TOML malformé, et analyse quadratique). 1.9.1 tient dans le caret que la chaîne Nx déclare",
  semver:
    "R69 — vulnérable de 7.0.0 à 7.8.5 (ReDoS dans l'analyse de plages). L'arbre portait aussi une 6.3.2 : l'unification en 7.8.6 impose un majeur à qui demandait ^6, et la batterie l'a validé",
  glob:
    "R69 — vulnérable jusqu'à 14.0.5, et le correctif est MAJEUR depuis les versions installées (10.5.0 et 13.0.7) : `test-exclude` demande ^10.4.1, `jest-config` ^13.0.6. `CLAUDE.md` l'annonçait hors de portée sans migrer jest ; MESURÉ, l'override en 14.0.9 passe et les 8 batteries restent vertes",
};

/**
 * ⛔ **R69 — LE CONTOURNEMENT DE `minimatch` A ÉTÉ ESSAYÉ, MESURÉ, PUIS RETIRÉ.**
 *
 * Il fermait trois avis modérés de plus (45 → 25 au total), et il **cassait le
 * build des six services** :
 *
 *     NX   minimatch_1.minimatch.makeRe is not a function
 *
 * Mesuré : l'arbre porte **six** versions de `minimatch`, et des consommateurs
 * demandent `^3.0.4` et `^5.0.1` — où `makeRe` est une propriété de l'export par
 * défaut. La 11 l'expose en export nommé. *Un contournement qui unifie une
 * version unifie aussi une API.*
 *
 * ⚠️ **Et ce sont les FICHES qui ne l'ont pas vu** : les 10 211 étaient vertes
 * avec l'override en place, parce que jest charge sa propre copie. **C'est le
 * BUILD qui a tranché** — *un harnais vert n'est pas un bundle construit*, le
 * frère de la leçon du 06/09 (« un build vert n'est pas un service démarré »).
 *
 * La vulnérabilité reste donc nommée au backlog plutôt que fermée de force.
 */

describe("① chaque contournement existe et porte sa raison", () => {
  it("le manifeste en déclare, et la fiche les voit — un balayage qui ne balaie rien est vert pour rien", () => {
    expect(Object.keys(manifeste.overrides ?? {}).length).toBeGreaterThanOrEqual(4);
  });

  it("aucun contournement n'est sans raison écrite", () => {
    const sansRaison = Object.keys(manifeste.overrides ?? {}).filter((k) => !RAISONS[k]);
    expect(sansRaison).toEqual([]);
  });

  it("aucune raison ne survit à son objet", () => {
    // *Une exception qui nomme un paquet disparu outlive son motif et devient un mensonge.*
    const orphelines = Object.keys(RAISONS).filter((k) => !(manifeste.overrides ?? {})[k]);
    expect(orphelines).toEqual([]);
  });

  it.each(Object.entries(RAISONS))("la raison de %s est une raison, pas un mot", (_paquet, raison) => {
    expect(raison.length).toBeGreaterThan(20);
  });
});

describe("② `follow-redirects` : le contournement rougit quand sa raison disparaît", () => {
  /**
   * **CE QUI JUSTIFIE LE CONTOURNEMENT, MESURÉ DANS LE VERROU.** `nx` déclare `follow-redirects`
   * **sans plage** — une version exacte. Le jour où il passe au caret, ce contournement n'a plus
   * d'objet : il fige une version pour rien, et cette fiche le dira.
   */
  const exigenceDeNx = () => {
    const nx = Object.entries(verrou.packages).find(([k]) => k === "node_modules/nx");
    return nx?.[1]?.dependencies?.["follow-redirects"];
  };

  it("le verrou dit bien ce que `nx` exige — sinon la garde ne regarde rien", () => {
    expect(exigenceDeNx()).toBeDefined();
  });

  it("`nx` l'épingle À L'EXACT, et c'est toute la raison du contournement", () => {
    const exigence = exigenceDeNx() as string;
    // Ni caret, ni tilde, ni plage : un numéro nu.
    expect(exigence).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("et le contournement remonte AU-DESSUS de la plage vulnérable (1.16.0 – 1.16.1)", () => {
    const borne = (manifeste.overrides ?? {})["follow-redirects"];
    expect(borne).toBe("^1.16.2");
    // Ce que l'arbre a RÉELLEMENT résolu — *un contournement déclaré n'est pas un contournement appliqué.*
    const resolues = Object.entries(verrou.packages)
      .filter(([k]) => k.endsWith("node_modules/follow-redirects"))
      .map(([, p]) => p.version)
      .filter((v): v is string => typeof v === "string");
    expect(resolues.length).toBeGreaterThan(0);
    for (const v of resolues) {
      const [maj, min, cor] = v.split(".").map(Number);
      expect(maj).toBe(1);
      expect(min).toBeGreaterThanOrEqual(16);
      if (min === 16) expect(cor).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("③ la critique `mongodb` est fermée, et elle l'est par la VERSION", () => {
  /**
   * Trois avis la composaient, dont un seul portait un score CVSS (**6,5**, confusion d'`ENVIRONMENT`
   * OIDC). Le dernier exigeait **≥ 7.9.0** — *on ferme un avis par la version qu'il nomme, jamais par
   * le fait qu'un outil se taise.*
   */
  it("le pilote installé est au moins en 7.9.0", () => {
    const p = verrou.packages["node_modules/mongodb"];
    expect(p?.version).toBeDefined();
    const [maj, min] = (p?.version as string).split(".").map(Number);
    expect(maj).toBeGreaterThanOrEqual(7);
    if (maj === 7) expect(min).toBeGreaterThanOrEqual(9);
  });

  it("et le manifeste le laisse monter — le caret couvrait déjà la cible", () => {
    const declare = manifeste.dependencies?.["mongodb"] ?? manifeste.devDependencies?.["mongodb"];
    expect(declare).toMatch(/^\^7\./);
  });
});

describe("④ ce que ce lot n'a PAS fait, et qui doit rester visible", () => {
  /**
   * ⛔ **LES TROIS FAMILLES « MAJEURES », DONT DEUX SONT DES RÉTROGRADAGES.** `npm` appelle
   * « majeur » tout ce qui sort de la plage déclarée, **rétrogradage compris** : l'audit propose
   * `@nx/js@22.7.12` contre 23.2.0 en place, et `prisma@6.12.0` contre 6.19.3. *Un correctif marqué
   * « majeur » n'est pas forcément une montée.*
   */
  it("Nx reste en 23, Prisma en 6.19+, `nodemailer` en 9 — aucun rétrogradage n'est passé", () => {
    const d = { ...manifeste.dependencies, ...manifeste.devDependencies };
    expect(d["nx"]).toMatch(/^23\./);
    expect(d["prisma"]).toMatch(/^\^6\.(19|[2-9]\d)/);
    expect(d["@prisma/client"]).toMatch(/^\^6\.(19|[2-9]\d)/);
    expect(d["nodemailer"]).toMatch(/^\^9\./);
  });

  /** *Jamais `npm audit fix --force`* — la règle est écrite dans la gouvernance, et elle y reste. */
  it("la gouvernance interdit toujours `--force`", () => {
    expect(lire("CLAUDE.md")).toContain("never `npm audit fix --force`");
  });
});

describe("⑤ les fichiers de gouvernance sont DÉCLARÉS comme entrées des fiches (défaut R60 ④)", () => {
  /**
   * ⚠️ **ONZE FICHES LES LISAIENT SANS QU'ILS SOIENT DÉCLARÉS**, donc elles auraient été resservies
   * **vertes depuis le cache** le jour où le fichier bouge — *c'est-à-dire le seul jour où elles ont
   * quelque chose à dire.* Celle-ci les lit aussi : sans la déclaration, elle se mentirait à
   * elle-même.
   */
  const nx = JSON.parse(lire("nx.json")) as { namedInputs?: Record<string, unknown[]> };
  const entrees = (nx.namedInputs?.["fichiersLusParLesFiches"] ?? []) as string[];

  it.each([
    "{workspaceRoot}/package.json",
    "{workspaceRoot}/package-lock.json",
    "{workspaceRoot}/CLAUDE.md",
  ])("%s est déclaré", (chemin) => {
    expect(entrees).toContain(chemin);
  });

  /** *Une dette nommée doit avoir un objet* — sinon elle survit à sa raison (A224 lot 5). */
  it("les trois fiches qui lisaient le manifeste racine le lisent toujours", () => {
    for (const f of ["alias.spec.ts", "les-fiches-sont-typecheckees.spec.ts", "aucun-google-dans-le-navigateur.spec.ts"]) {
      expect(lire(`apps/user-ui/src/lib/${f}`)).toContain("package.json");
    }
  });

  /**
   * **ET CELLE-CI EST LA PLUS IMPORTANTE DES HUIT** : son métier est de tenir `ci.yml` et le tableau
   * de `CLAUDE.md` en phase. Non déclarée, elle se tait le jour où le tableau change.
   */
  it("`la-gouvernance-dit-vrai` lit toujours `CLAUDE.md`", () => {
    expect(lire("apps/user-ui/src/lib/la-gouvernance-dit-vrai.spec.ts")).toContain("CLAUDE.md");
  });
});
