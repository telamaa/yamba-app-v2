/**
 * echelle-des-tailles.spec.ts — R40 / D312
 * ========================================
 * **LA TABLE N'EST PAS CRUE, ELLE EST RECALCULÉE** depuis le thème de Tailwind,
 * comme celle des contrastes (D306). *Un chiffre qu'une fiche ne recalcule pas est
 * un chiffre qu'on finira par croire à tort.*
 */

import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import themeDeTailwind from "tailwindcss/defaultTheme";

import {
  HORS_ECHELLE_AU_13_12,
  PAS_DE_TAILWIND,
  pasDeLEchelle,
  taillesEnDur,
  TOTAL_HORS_ECHELLE_AU_13_12,
} from "@/lib/texte/echelle-des-tailles";

const SRC = resolve(__dirname, "..", "..");
const lire = (relatif: string) => readFileSync(join(SRC, relatif), "utf-8");

function sources(): string[] {
  const trouves: string[] = [];
  const marcher = (dossier: string) => {
    for (const e of readdirSync(join(SRC, dossier), { withFileTypes: true })) {
      const chemin = dossier ? `${dossier}/${e.name}` : e.name;
      if (e.isDirectory()) marcher(chemin);
      else if (/\.tsx?$/.test(e.name) && !/\.spec\.tsx?$/.test(e.name)) trouves.push(chemin);
    }
  };
  for (const racine of ["app", "components", "lib", "hooks"]) marcher(racine);
  // les modules de RÈGLE citent les tailles qu'ils régissent : ils ne sont pas du code d'écran.
  return trouves.filter((f) => !f.startsWith("lib/texte/"));
}

describe("① l’échelle vient de Tailwind, et la racine fait 16 px", () => {
  const RACINE = 16;

  it("chaque pas annoncé vaut ce que le thème dit", () => {
    for (const [nom, px] of Object.entries(PAS_DE_TAILWIND)) {
      const declare = (themeDeTailwind.fontSize as Record<string, [string, unknown]>)[nom];
      const rem = Number.parseFloat(Array.isArray(declare) ? declare[0] : String(declare));
      expect({ nom, px: rem * RACINE }).toEqual({ nom, px });
    }
  });

  it("et la table ne manque aucun pas utile du thème", () => {
    const utiles = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl"];
    for (const nom of utiles) expect(Object.keys(PAS_DE_TAILWIND)).toContain(nom);
  });

  it("la reconnaissance d’un pas est exacte, jamais approchée", () => {
    expect(pasDeLEchelle(12)).toBe("xs");
    expect(pasDeLEchelle(30)).toBe("3xl");
    // 12,5 est à un demi-pixel d'un pas : ce n'en est pas un.
    expect(pasDeLEchelle(12.5)).toBeNull();
    expect(pasDeLEchelle(13)).toBeNull();
  });
});

describe("② aucune taille en dur ne vaut un pas de l’échelle", () => {
  /**
   * **C'EST LA GARDE DU LOT.** 513 occurrences écrivaient `text-[12px]` là où
   * `text-xs` rend le même pixel. *Une valeur arbitraire qui vaut exactement un
   * jeton n'est pas un choix, c'est un jeton qu'on n'a pas employé.*
   */
  it("un littéral qui tombe sur un pas est INTERDIT — le jeton existe", () => {
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      for (const px of taillesEnDur(lire(fichier))) {
        const pas = pasDeLEchelle(Number(px));
        if (pas) fautifs.push(`${fichier} · text-[${px}px] → text-${pas}`);
      }
    }
    expect(fautifs).toEqual([]);
  });
});

describe("③ la dette hors échelle est recensée, et elle ne peut que décroître", () => {
  function mesuree(): Record<string, number> {
    const carte: Record<string, number> = {};
    for (const fichier of sources()) {
      for (const px of taillesEnDur(lire(fichier))) carte[px] = (carte[px] ?? 0) + 1;
    }
    return carte;
  }

  it("aucune valeur NOUVELLE n’apparaît", () => {
    expect(Object.keys(mesuree()).filter((v) => !(v in HORS_ECHELLE_AU_13_12))).toEqual([]);
  });

  it("aucune valeur n’en GAGNE", () => {
    expect(
      Object.entries(mesuree())
        .filter(([v, n]) => v in HORS_ECHELLE_AU_13_12 && n > HORS_ECHELLE_AU_13_12[v])
        .map(([v, n]) => `${v}px : ${HORS_ECHELLE_AU_13_12[v]} → ${n}`)
    ).toEqual([]);
  });

  it("aucune valeur du recensement n’est déjà réglée", () => {
    const carte = mesuree();
    expect(Object.keys(HORS_ECHELLE_AU_13_12).filter((v) => !(v in carte))).toEqual([]);
  });

  it("le balayage a VU la dette, et elle ne grossit pas", () => {
    const total = Object.values(mesuree()).reduce((a, b) => a + b, 0);
    expect(Object.values(HORS_ECHELLE_AU_13_12).reduce((a, b) => a + b, 0)).toBe(
      TOTAL_HORS_ECHELLE_AU_13_12
    );
    expect(total).toBeLessThanOrEqual(TOTAL_HORS_ECHELLE_AU_13_12);
    expect(Object.keys(HORS_ECHELLE_AU_13_12)).toHaveLength(15);
  });

  /**
   * **ET LE MOTIF DE D304 ÉTAIT FAUX POUR 189 DES 191.** Une valeur employée 140
   * fois a été CHOISIE ; seule une valeur employée une fois a été ajustée. Les
   * deux singletons ont donc été rangés, et la fiche garde la distinction.
   */
  it("une demi-unité employée cent fois est une convention, pas un ajustement", () => {
    expect(HORS_ECHELLE_AU_13_12["12.5"]).toBeGreaterThan(100);
    expect(HORS_ECHELLE_AU_13_12["13.5"]).toBeGreaterThan(40);
    // et les deux ajustements ont disparu du site
    expect(Object.keys(HORS_ECHELLE_AU_13_12)).not.toContain("11.5");
    expect(Object.keys(HORS_ECHELLE_AU_13_12)).not.toContain("14.5");
  });
});
