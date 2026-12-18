/**
 * carrefour-partage.spec.ts — les deux carrefours classent pareil (D195)
 * =======================================================================
 * **CE QUE CES FICHES GARDENT N'EST PAS UN AFFICHAGE, C'EST UN ORDRE.**
 *
 * Les deux fronts projettent différemment — 323 lignes côté téléphone, des
 * adaptateurs côté site — et ils ont raison : ils servent deux rendus. Mais le
 * membre regarde les DEUX, et *une projection peut différer d'un front à
 * l'autre ; un classement non* (D180).
 *
 * ── CE QUI A ÉTÉ CORRIGÉ, ET IL SE COMPTE ───────────────────────────────────
 * Le site classait par une ÉCHELLE NUMÉROTÉE :
 *
 *     { RESPOND: 0, PICKUP: 1, DELIVER: 1, RATE: 3 }
 *     + { code à transmettre: 1, vérification J+4: 1, non noté: 3 }
 *
 * **Le rang 1 portait quatre choses différentes, et le rang 2 n'existait pas.**
 * Leur ordre relatif tombait sur l'échéance — ou sur l'ordre du tableau quand
 * aucune n'en avait. *Une échelle à trous n'est pas un classement, c'est un
 * classement abandonné en route.*
 *
 * ── ET LA DETTE ÉTAIT MAL ÉCRITE ────────────────────────────────────────────
 * D169 4A disait : *« le site n'a pas de "À faire" »*. C'était inexact —
 * `deriveHomeActions` existait, fusionnait déjà les deux rôles et s'affichait
 * sur l'accueil. *Une dette recopiée sans être revérifiée se périme comme
 * n'importe quel commentaire.*
 *
 * Quatre gardes :
 *
 * ① **L'ORDRE EST UNIQUE ET NOMMÉ** — une liste de mots, jamais une échelle.
 * ② **AUCUN FRONT N'EN GARDE DE COPIE** : ni liste de types, ni comparateur.
 * ③ **LE TRI EST TOTAL ET NE MUTE RIEN** — une chose n'a jamais « pas de rang ».
 * ④ **L'ÉCART D'APPARTENANCE EST RECENSÉ**, avec sa raison, et il rougit le
 *    jour où les deux fronts se rejoignent.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  ORDRE,
  classerLesChoses,
  comparerLesChoses,
  rangDuType,
  type ChoseClassable,
  type TypeDeChose,
} from "@packages/carrefour/ordre";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SITE = resolve(__dirname, "../..");
const MOBILE = resolve(SITE, "../mobile");
const RACINE = resolve(SITE, "../..");
const lire = (racine: string, chemin: string): string =>
  readFileSync(join(racine, chemin), "utf8");

/** Le code, sans les commentaires — ils citent les règles pour les expliquer. */

/* ─────────────────────── ① l'ordre est unique et nommé ──────────────────── */

describe("① un ordre, nommé, avec ses raisons", () => {
  it("les six rangs sont des MOTS, et chacun est distinct", () => {
    expect(ORDRE).toEqual([
      "repondre",
      "prendre",
      "remettre",
      "transmettre",
      "confirmer",
      "noter",
    ]);
    expect(new Set(ORDRE).size).toBe(ORDRE.length);
  });

  it("chaque rang est unique — plus aucun partagé", () => {
    /**
     * C'est le défaut corrigé : le rang 1 du site portait quatre choses.
     * *Un rang qui ne se nomme pas finit par se partager.*
     */
    const rangs = ORDRE.map(rangDuType);
    expect(new Set(rangs).size).toBe(ORDRE.length);
  });

  it("un type inconnu passe en DERNIER, jamais dans le vide", () => {
    // Un classement doit être TOTAL : une chose invisible est pire qu'une
    // chose mal rangée (D180 4A).
    expect(rangDuType("inventé" as TypeDeChose)).toBe(ORDRE.length);
  });

  it("le module est PUR — quatre harnais doivent le charger", () => {
    const module = lire(RACINE, "packages/libs/carrefour/ordre.ts");
    expect(module).not.toMatch(/^import /m);
    expect(module).not.toMatch(/\brequire\(/);
  });

  it("chaque rang porte sa raison dans l’en-tête", () => {
    // Un ordre sans raisons se réordonne au premier avis contraire.
    const module = lire(RACINE, "packages/libs/carrefour/ordre.ts");
    for (const type of ORDRE) {
      expect(module.toLowerCase()).toContain(type);
    }
    expect(module).toMatch(/①/);
    expect(module).toMatch(/⑥/);
  });
});

/* ──────────────────── ② aucun front n'en garde de copie ─────────────────── */

describe("② personne ne réécrit l’ordre chez soi", () => {
  function sources(racine: string): string[] {
    const sortie: string[] = [];
    const pile = [join(racine, "src")];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        if (entree === "node_modules") continue;
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (/\.tsx?$/.test(complet) && !complet.includes(".spec.")) sortie.push(complet);
      }
    }
    return sortie;
  }

  it.each([
    ["site", SITE],
    ["téléphone", MOBILE],
  ])("%s : plus aucune échelle numérotée de priorités", (_front, racine) => {
    const fichiers = sources(racine);
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(fichiers.length).toBeGreaterThan(50);

    const fautifs = fichiers.filter((chemin) =>
      /RESPOND:\s*\d|PICKUP:\s*\d|DELIVER:\s*\d|RATE:\s*\d/.test(sansCommentaires(readFileSync(chemin, "utf8")))
    );
    expect(fautifs.map((c) => c.slice(racine.length + 1))).toEqual([]);
  });

  it("le site importe l’ordre partagé et ne trie plus lui-même", () => {
    const source = sansCommentaires(lire(SITE, "src/components/dashboard/home/home.types.ts"));
    expect(source).toMatch(/from "@packages\/carrefour\/ordre"/);
    expect(source).toMatch(/classerLesChoses\(/);
    // Plus de comparateur local : c'était lui qui divergeait.
    expect(source).not.toMatch(/a\.priority - b\.priority/);
  });

  it("le téléphone l’importe aussi, et expose un ordre DÉRIVÉ", () => {
    const source = sansCommentaires(lire(MOBILE, "src/lib/carrefour.ts"));
    expect(source).toMatch(/from '@packages\/carrefour\/ordre'/);
    // *Un déménagement qui casse ses appelants se discute ; un déménagement
    // invisible se fait* (D180 1A) — ses 2 942 fiches sont restées vertes.
    expect(source).toMatch(/export const ORDRE/);
    // Et surtout : aucune liste écrite À LA MAIN.
    expect(source).not.toMatch(/ORDRE[^=]*=\s*\[\s*'repondre'/);
  });

  it("l’alias est déclaré dans les SEPT endroits qu’il faut", () => {
    /**
     * Le piège payé à D180 : un paquet consommé par les deux fronts se déclare
     * dans les deux `tsconfig` du téléphone, les deux du site, les deux
     * `jest.config`, **et l'`include` du site** — sans quoi TS6307.
     */
    const endroits: [string, string][] = [
      [MOBILE, "tsconfig.json"],
      [MOBILE, "tsconfig.spec.json"],
      [MOBILE, "jest.config.ts"],
      [SITE, "tsconfig.json"],
      [SITE, "tsconfig.spec.json"],
      [SITE, "jest.config.ts"],
    ];
    for (const [racine, fichier] of endroits) {
      expect(lire(racine, fichier)).toContain("carrefour/ordre");
    }
    /**
     * L'`include` du site, SÉPARÉMENT — c'est lui qu'on oublie, et il faut le
     * lire dans le tableau `include` et non dans le fichier entier : `paths`
     * contient le même chemin, et une recherche naïve passerait au vert alors
     * que l'`include` a disparu. *Une garde qui ne distingue pas deux endroits
     * n'en garde qu'un.* (Trouvé en mutant.)
     */
    const tsconfigDuSite = JSON.parse(
      sansCommentaires(lire(SITE, "tsconfig.json"))
    ) as { include?: string[] };
    expect(tsconfigDuSite.include ?? []).toContain("../../packages/libs/carrefour/ordre.ts");
  });
});

/* ────────────────────────── ③ le tri est total ──────────────────────────── */

describe("③ le classement range tout, et ne mute rien", () => {
  const chose = (type: TypeDeChose, echeance: string | null = null): ChoseClassable => ({
    type,
    echeance,
  });

  it("le type l’emporte toujours sur l’échéance", () => {
    /**
     * Un colis à confirmer SANS date reste devant une note à donner qui en a
     * une : l'argent de quelqu'un dort.
     */
    const range = classerLesChoses([
      chose("noter", "2026-01-01T00:00:00.000Z"),
      chose("confirmer", null),
    ]);
    expect(range.map((c) => c.type)).toEqual(["confirmer", "noter"]);
  });

  it("à type égal, la plus urgente passe devant", () => {
    const range = classerLesChoses([
      chose("repondre", "2026-03-02T00:00:00.000Z"),
      chose("repondre", "2026-03-01T00:00:00.000Z"),
    ]);
    expect(range.map((c) => c.echeance)).toEqual([
      "2026-03-01T00:00:00.000Z",
      "2026-03-02T00:00:00.000Z",
    ]);
  });

  it("une échéance absente passe en dernier DE SON RANG", () => {
    const range = classerLesChoses([
      chose("prendre", null),
      chose("prendre", "2026-03-01T00:00:00.000Z"),
    ]);
    expect(range[0].echeance).toBe("2026-03-01T00:00:00.000Z");
  });

  it("une échéance ILLISIBLE est traitée comme absente, jamais au hasard", () => {
    /**
     * *Toute comparaison avec `NaN` est fausse* — le défaut `formatExpiresIn`
     * d'A224 lot 3, qui faisait tomber la valeur dans le dernier `return` sans
     * qu'aucune condition l'ait choisie.
     */
    const range = classerLesChoses([
      chose("noter", "pas-une-date"),
      chose("noter", "2026-03-01T00:00:00.000Z"),
    ]);
    expect(range[0].echeance).toBe("2026-03-01T00:00:00.000Z");
  });

  it("il ne mute pas son entrée — l’appelant peut être un cache partagé", () => {
    // D180 1C : le tri d'origine triait sur place, sans conséquence sur le
    // téléphone (une liste locale) et avec une sur le site, où l'appelant est
    // un cache partagé par trois écrans.
    const entree = [chose("noter"), chose("repondre")];
    const copie = [...entree];
    classerLesChoses(entree);
    expect(entree).toEqual(copie);
  });

  it("le comparateur est cohérent : il rend zéro sur deux choses identiques", () => {
    expect(comparerLesChoses(chose("prendre", null), chose("prendre", null))).toBe(0);
  });

  it("l’ordre complet se retrouve quel que soit le mélange de départ", () => {
    const melange = [...ORDRE].reverse().map((t) => chose(t));
    expect(classerLesChoses(melange).map((c) => c.type)).toEqual([...ORDRE]);
  });
});

/* ──────────────── ④ l'écart d'appartenance est recensé ──────────────────── */

/**
 * Ce que chaque front PRODUIT. Les deux ne produisent pas les mêmes types, et
 * c'est dit plutôt que masqué : ajouter une ligne sur l'écran d'un membre est
 * une décision de produit, pas une harmonisation technique.
 */
const ECARTS_ASSUMES: readonly {
  readonly type: TypeDeChose;
  readonly produitPar: "site" | "téléphone";
  readonly raison: string;
}[] = [
  {
    type: "transmettre",
    produitPar: "site",
    raison:
      "Un envoi pris en charge dont le suivi n'a pas encore commencé : l'Expéditeur doit transmettre le code de livraison, et personne ne peut le faire à sa place. Le carrefour du téléphone ne le produit pas — l'y ajouter ferait apparaître une ligne de plus sur l'écran d'un membre, ce qui est un arbitrage de produit et non une mise en cohérence. Le type a néanmoins son rang NOMMÉ dans l'ordre partagé, pour qu'il ne retombe pas dans un rang partagé le jour où on l'ajoutera.",
  },
] as const;

describe("④ ce qui diffère encore est recensé", () => {
  it.each(ECARTS_ASSUMES)("« $type » porte une raison qui tient debout seule", ({ raison }) => {
    expect(raison.trim().length).toBeGreaterThan(120);
  });

  it.each(ECARTS_ASSUMES)("« $type » est bien dans l’ordre partagé", ({ type }) => {
    // Un écart assumé n'est pas un type orphelin : il a son rang.
    expect(ORDRE).toContain(type);
  });

  it("« transmettre » est produit par le site et PAS par le téléphone", () => {
    /**
     * Le jour où le carrefour du téléphone le produira, cette fiche rougira et
     * l'entrée devra sortir du recensement — *une exception qui survit à son
     * objet est un mensonge silencieux* (A224 lot 5).
     */
    expect(sansCommentaires(lire(SITE, "src/components/dashboard/home/home.types.ts"))).toMatch(
      /return "transmettre"/
    );
    // On vise ce que le téléphone PRODUIT (`type: '…'` poussé dans la liste),
    // pas la simple présence du mot : il le nomme pour l'EXCLURE.
    expect(sansCommentaires(lire(MOBILE, "src/lib/carrefour.ts"))).not.toMatch(/type:\s*'transmettre'/);
  });

  it("l’ordre du téléphone est DÉRIVÉ du partagé, et filtré de ce qu’il n’offre pas", () => {
    /**
     * Une fiche existante (D114) exige que l'ordre du téléphone *ne promette
     * que l'existant* : y faire figurer « transmettre », qu'il ne produit pas,
     * recréerait « une porte vers rien ». Elle a rougi sur mon premier dessin,
     * et elle avait raison. L'ordre y est donc dérivé par FILTRE — les rangs
     * restent ceux du paquet, seuls les types absents en sortent.
     */
    const source = sansCommentaires(lire(MOBILE, "src/lib/carrefour.ts"));
    expect(source).toMatch(/ORDRE_PARTAGE\.filter\(/);
    // Et ce qu'il retire est exactement ce que le recensement nomme.
    const retires = [...source.matchAll(/PAS_ENCORE_SUR_LE_TELEPHONE[^=]*=\s*\[([^\]]*)\]/g)]
      .flatMap((m) => [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]));
    expect(retires.sort()).toEqual(
      ECARTS_ASSUMES.filter((e) => e.produitPar === "site")
        .map((e) => e.type)
        .sort()
    );
  });

  it("le téléphone produit bien les cinq autres", () => {
    const source = sansCommentaires(lire(MOBILE, "src/lib/carrefour.ts"));
    for (const type of ORDRE.filter((t) => t !== "transmettre")) {
      expect(source).toContain(`'${type}'`);
    }
  });
});
