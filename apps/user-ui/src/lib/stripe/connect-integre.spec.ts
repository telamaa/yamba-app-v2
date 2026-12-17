/**
 * connect-integre.spec.ts — ce que TOUT composant Connect intégré partage (R62 lots 2 et 5).
 * ===========================================================================================
 * Ce que cette fiche garde :
 *
 *   ① **l'apparence vient de la CHARTE**, pas de littéraux posés là ;
 *   ② **elle respecte les bornes du SDK** — une valeur hors bornes est **ignorée en silence** par
 *      Stripe, et *un réglage refusé sans bruit est pire qu'un réglage absent* ;
 *   ③ **sans clé publiable, rien ne se monte** ;
 *   ④ **il n'existe qu'UNE copie** de ces règles sur le site — *une source de vérité qu'on
 *      n'importe pas est un commentaire* (D110) ;
 *   ⑤ **les contre-essais.**
 *
 * ⚠️ **Pourquoi ce fichier naît au lot 5** : l'apparence et la condition de montage vivaient dans
 * `virements-integres.ts`, écrites pour UN composant. Le lot 5 en monte un SECOND. *Une seconde
 * copie naît toujours le jour où la première suffisait encore* — on a donc DÉPLACÉ, pas recopié.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { MANGO } from "@/lib/charte-de-couleurs";
import {
  LE_SECRET_SE_RENOUVELLE,
  apparenceDeConnect,
  peutMonterUnComposantConnect,
} from "@/lib/stripe/connect-integre";

const SRC = resolve(__dirname, "../..");
const lire = (chemin: string) => readFileSync(chemin, "utf-8");
const MODULE = resolve(SRC, "lib/stripe/connect-integre.ts");

function sansCommentaires(source: string): string {
  return source
    .replace(/(^|[\s{(])\/\*[\s\S]*?\*\//g, "$1")
    .replace(/^\s*\/\/.*$/gm, "");
}

describe("① l'apparence vient de la charte", () => {
  it.each([true, false])("sombre=%s : la couleur primaire est un jeton du mangue", (sombre) => {
    const v = apparenceDeConnect(sombre);
    expect([MANGO.repos, MANGO.surSombre]).toContain(v.colorPrimary);
    expect(v.buttonPrimaryColorBackground).toBe(MANGO.repos);
    expect(v.buttonPrimaryColorText).toBe(MANGO.encre);
  });

  it("le module importe la charte au lieu de recopier le mangue", () => {
    expect(lire(MODULE)).toContain('from "@/lib/charte-de-couleurs"');
    expect(sansCommentaires(lire(MODULE))).not.toContain("#FF9900");
  });

  it("les deux apparences DIFFÈRENT — sinon le sombre ne sert à rien", () => {
    expect(apparenceDeConnect(true)).not.toEqual(apparenceDeConnect(false));
    expect(apparenceDeConnect(true).colorBackground).not.toBe(apparenceDeConnect(false).colorBackground);
    expect(apparenceDeConnect(true).colorText).not.toBe(apparenceDeConnect(false).colorText);
  });
});

describe("② les bornes du SDK", () => {
  const bornePx = (valeur: string) => Number(/^(\d+)px$/.exec(valeur)?.[1] ?? Number.NaN);

  it.each([true, false])("sombre=%s : rayon ≤ 24 px, espacement entre 8 et 20 px", (sombre) => {
    const v = apparenceDeConnect(sombre);
    expect(bornePx(v.borderRadius)).toBeLessThanOrEqual(24);
    expect(bornePx(v.spacingUnit)).toBeGreaterThanOrEqual(8);
    expect(bornePx(v.spacingUnit)).toBeLessThanOrEqual(20);
  });

  it("le rayon est celui de la maison — le même que la tuile de photo", () => {
    expect(apparenceDeConnect(false).borderRadius).toBe("12px"); // rounded-xl
  });

  /** *Un secret qui se renouvelle renouvelle aussi sa condition* — écrit, pas découvert en recette. */
  it("le renouvellement du secret est NOMMÉ", () => {
    expect(LE_SECRET_SE_RENOUVELLE).toBe(true);
    expect(lire(MODULE)).toContain("fetchClientSecret");
  });
});

describe("③ sans clé publiable, rien ne se monte", () => {
  it.each([
    ["absente", undefined],
    ["nulle", null],
    ["vide", ""],
    ["des espaces", "   "],
  ])("%s : aucun composant ne se monte", (_cas, cle) => {
    expect(peutMonterUnComposantConnect(cle as string | null | undefined)).toBe(false);
  });

  it("une vraie clé le permet", () => {
    expect(peutMonterUnComposantConnect("pk_test_123")).toBe(true);
  });
});

describe("④ il n'existe qu'UNE copie de ces règles", () => {
  /**
   * **LA GARDE D'ABSENCE EST CE QUI EMPÊCHE LA COPIE DE REVENIR.** C'est la même forme que la garde
   * du crochet de thème au lot 2 : *une source de vérité qu'on n'importe pas est un commentaire*
   * (D110), et rien n'oblige à s'en servir sauf une fiche qui compte.
   */
  const CONSOMMATEURS = [
    "components/dashboard/sections/VirementsIntegres.tsx",
    "components/carrier/ActivationIntegree.tsx",
  ];

  it("les deux composants intégrés existent — un balayage qui ne balaie rien est vert pour rien", () => {
    expect(CONSOMMATEURS).toHaveLength(2);
    for (const chemin of CONSOMMATEURS) expect(lire(resolve(SRC, chemin)).length).toBeGreaterThan(100);
  });

  it.each(CONSOMMATEURS)("%s importe le module partagé", (chemin) => {
    expect(lire(resolve(SRC, chemin))).toContain('from "@/lib/stripe/connect-integre"');
  });

  it.each(CONSOMMATEURS)("%s ne redéclare aucune apparence à lui", (chemin) => {
    const net = sansCommentaires(lire(resolve(SRC, chemin)));
    expect(net).not.toContain("colorPrimary");
    expect(net).not.toContain("borderRadius:");
  });

  it("l'ancien domicile ne garde que ce qui lui appartient", () => {
    const virements = sansCommentaires(lire(resolve(SRC, "lib/stripe/virements-integres.ts")));
    expect(virements).toContain("USAGE_DU_RIB");
    // ⚠️ Un prédicat qui parle de virements et sert à l'activation serait un MENSONGE DE NOMMAGE.
    expect(virements).not.toContain("peutMonterLesVirements");
    expect(virements).not.toContain("apparenceDeConnect");
  });
});

describe("⑤ les contre-essais : la fiche sait rougir", () => {
  it("une apparence figée serait prise", () => {
    const figee = apparenceDeConnect(false);
    expect(figee).not.toEqual(apparenceDeConnect(true));
  });

  it("un rayon hors bornes serait pris", () => {
    const borne = (v: string) => Number(/^(\d+)px$/.exec(v)?.[1] ?? Number.NaN);
    expect(borne("32px")).toBeGreaterThan(24);
    expect(borne("6px")).toBeLessThan(8);
  });

  it("une copie locale de l'apparence serait prise", () => {
    const copie = 'const v = { colorPrimary: "#FF9900", borderRadius: "12px" };';
    expect(sansCommentaires(copie)).toContain("colorPrimary");
    expect(sansCommentaires(copie)).toContain("borderRadius:");
  });
});
