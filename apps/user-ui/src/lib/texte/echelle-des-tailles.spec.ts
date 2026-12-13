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
  MOTIF_DE_TAILLE,
  PAS_DE_TAILWIND,
  pasDeLEchelle,
  roleDeLaTaille,
  ROLES_DE_TAILLE,
  taillesEnDur,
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

describe("③ la dette est ÉTEINTE : plus un seul littéral de taille (R40.2, D313)", () => {
  /**
   * **L'INVENTAIRE DEVIENT UN INVARIANT**, comme pour le plancher (D311). La carte
   * gelée de D312 était l'outil d'une dette **qui décroît** : 15 valeurs, 808
   * occurrences, « aucune valeur n'en gagne ». Les 809 littéraux sont devenus des
   * **rôles nommés** — alors la garde tient en une phrase :
   *
   * *aucune taille de texte du site ne s'écrit en littéral ; toutes sont des pas
   * de l'échelle ou des rôles nommés.*
   *
   * Et c'est la fiche « aucune valeur du recensement n'est déjà réglée » qui a
   * **obligé** à ce changement de forme : elle refusait de rester verte avec un
   * recensement périmé. *Un inventaire se périme ; un invariant se vérifie.*
   */
  it("aucun littéral de taille ne subsiste dans le code d’écran", () => {
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      for (const px of taillesEnDur(lire(fichier))) {
        const role = roleDeLaTaille(px) ?? pasDeLEchelle(Number(px));
        fautifs.push(`${fichier} · text-[${px}px] → text-${role ?? "(rôle à nommer)"}`);
      }
    }
    expect(fautifs).toEqual([]);
  });

  it("et le balayage voit bien le code d’écran — sinon il serait vert pour rien", () => {
    // il doit voir des TAILLES, sous leur forme nommée : on compte les jetons.
    let vues = 0;
    for (const fichier of sources()) {
      vues += [...lire(fichier).matchAll(MOTIF_DE_TAILLE())].length;
    }
    expect(vues).toBeGreaterThan(900);
  });

  /**
   * **ET LES QUINZE RÔLES SONT CEUX QUE LA MESURE A RELEVÉS**, pas une intention :
   * la configuration de Tailwind les IMPORTE, elle ne les recopie pas (D110/D185).
   */
  it("les rôles ont un domicile, et la configuration l’importe", () => {
    const config = lire("../tailwind.config.ts");
    expect(config).toContain('from "./src/lib/texte/echelle-des-tailles"');
    expect(config).toContain("fontSize: ROLES_DE_TAILLE");
    expect(Object.keys(ROLES_DE_TAILLE)).toHaveLength(15);
    // le corps du site est bien le pas le plus employé, et il vaut 13 px
    expect(ROLES_DE_TAILLE.corps).toBe("13px");
  });

  /**
   * **ET LA NOMINATION REND VISIBLE CE QUE L'ARBITRAGE DEVRA TRANCHER** (R40.3) :
   * deux rôles à un demi-pixel l'un de l'autre, et cinq pas pour un seul code.
   * *Une échelle à quinze pas dont deux diffèrent d'un demi-pixel n'est pas une
   * échelle, c'est une collection — mais on ne le voit qu'une fois les pas nommés.*
   */
  it("la collection se voit : deux rôles à un demi-pixel, cinq pas pour un code", () => {
    const px = (r: keyof typeof ROLES_DE_TAILLE) => Number.parseFloat(ROLES_DE_TAILLE[r]);
    expect(px("corpsAppuye") - px("corps")).toBe(0.5);
    expect(Object.keys(ROLES_DE_TAILLE).filter((r) => r.startsWith("code"))).toHaveLength(5);
  });
});
