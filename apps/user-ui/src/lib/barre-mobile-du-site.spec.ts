import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  CLASSES_BARRE,
  ENCRE_ACTIVE,
  FOND_DE_BARRE,
  GRIS_AU_REPOS,
} from "./barre-mobile-du-site";
import { contraste, SEUIL_AA_GRAND, SEUIL_AA_TEXTE } from "./contraste";
import { MANGO } from "./charte-de-couleurs";

/**
 * barre-mobile-du-site.spec.ts — LA BARRE BASSE DU SITE SE VOIT AUSSI (D249)
 * ============================================================================
 * Le signalement portait sur le TÉLÉPHONE. Le balayage de la même règle sur le
 * site a trouvé un autre défaut, plus ancien et jamais signalé : **l'icône au
 * repos rendait 2,56:1 en thème clair**.
 *
 * *Quand on corrige une classe de défaut, on la cherche partout où elle peut
 * vivre* — et la navigation du site est la jumelle de celle du téléphone.
 */
const RACINE = resolve(__dirname, "../..");
const NAV = resolve(RACINE, "src/components/dashboard/mobile/DashboardMobileNav.tsx");

describe("① chaque état tient son seuil sur le fond de la barre", () => {
  it.each([
    ["clair", ENCRE_ACTIVE.clair, FOND_DE_BARRE.clair],
    ["sombre", ENCRE_ACTIVE.sombre, FOND_DE_BARRE.sombre],
  ])("thème %s : l'onglet ACTIF atteint 3:1", (_nom, encre, fond) => {
    expect(contraste(encre, fond)).toBeGreaterThanOrEqual(SEUIL_AA_GRAND);
  });

  it.each([
    ["clair", GRIS_AU_REPOS.clair, FOND_DE_BARRE.clair],
    ["sombre", GRIS_AU_REPOS.sombre, FOND_DE_BARRE.sombre],
  ])("thème %s : les onglets au REPOS atteignent 4,5:1 (le libellé est du texte)", (_n, encre, fond) => {
    // La couleur sert à la fois l'icône et le mot : c'est donc le seuil du
    // TEXTE qui s'applique, le plus exigeant des deux.
    expect(contraste(encre, fond)).toBeGreaterThanOrEqual(SEUIL_AA_TEXTE);
  });

  it("CONTRE-ESSAI — la paire PERMUTÉE échoue, et c'est le défaut trouvé", () => {
    /**
     * `text-slate-400 dark:text-slate-500` : le gris le plus clair sur le fond
     * le plus clair. **2,56:1**, sous le seuil d'un composant.
     *
     * *Deux valeurs justes posées du mauvais côté donnent un défaut qu'aucune
     * relecture de palette ne voit.*
     */
    expect(contraste(GRIS_AU_REPOS.sombre, FOND_DE_BARRE.clair)).toBeLessThan(SEUIL_AA_GRAND);
    expect(contraste(GRIS_AU_REPOS.sombre, FOND_DE_BARRE.clair)).toBeCloseTo(2.56, 2);
  });

  it("CONTRE-ESSAI — le mangue PUR échoue en clair, d'où `mango-deep`", () => {
    expect(contraste(MANGO.repos, FOND_DE_BARRE.clair)).toBeLessThan(SEUIL_AA_GRAND);
    expect(contraste(MANGO.profond, FOND_DE_BARRE.clair)).toBeGreaterThanOrEqual(SEUIL_AA_GRAND);
  });
});

describe("② les classes disent la même chose que les valeurs mesurées", () => {
  it("`mango-deep` et `mango` sont bien les deux encres actives", () => {
    // Sinon la fiche mesurerait une couleur que la page n'affiche pas — le
    // défaut de D246 : *une fiche qui fabrique son sujet se vérifie elle-même.*
    expect(ENCRE_ACTIVE.clair.toUpperCase()).toBe(MANGO.profond.toUpperCase());
    expect(ENCRE_ACTIVE.sombre.toUpperCase()).toBe(MANGO.repos.toUpperCase());
    // **R39.3 / D308 — LA RÈGLE S'EST AFFINÉE, ET CETTE FICHE LA SUIT.** D249
    // donnait UNE couleur à l'onglet actif ; mesuré à l'écran, le LIBELLÉ rendait
    // 3,31:1, ce qui suffit à une icône (1.4.11 : 3:1) et pas à un texte
    // (1.4.3 : 4,5:1). L'icône garde donc `mango-deep` et le libellé prend
    // l'encre. *Un libellé et son icône ne sont pas soumis au même seuil.*
    expect(CLASSES_BARRE.actifIcone).toContain("mango-deep");
    expect(CLASSES_BARRE.actifIcone).toContain("dark:text-mango");
    expect(CLASSES_BARRE.actifLibelle).toContain("mango-on-tint");
    expect(CLASSES_BARRE.actifLibelle).toContain("dark:text-mango-on-dark");
    // et l'encre du libellé passe bien le seuil du TEXTE, là où `profond` échoue
    expect(contraste(MANGO.encreSurFondClair, FOND_DE_BARRE.clair)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(ENCRE_ACTIVE.clair, FOND_DE_BARRE.clair)).toBeLessThan(4.5);
  });

  it("le gris FONCÉ est en clair et le CLAIR en sombre — l'ordre est la règle", () => {
    expect(CLASSES_BARRE.repos).toBe("text-slate-500 dark:text-slate-400");
  });
});

describe("③ le composant consomme les jetons et n'écrit plus de couleur", () => {
  const source = readFileSync(NAV, "utf8");
  const sansCommentaires = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  it("il importe la source de vérité", () => {
    expect(sansCommentaires).toContain('from "@/lib/barre-mobile-du-site"');
  });

  it("il ne pose plus aucune couleur lui-même", () => {
    /**
     * Ni hexadécimal, ni style en ligne de couleur, ni classe `text-slate-…`
     * écrite à la main. *Une règle écrite dans le composant qui s'en sert ne
     * protège qu'une page* (D93) — et celle-ci est restée fausse longtemps.
     */
    expect(sansCommentaires).not.toMatch(/#[0-9A-Fa-f]{6}\b/);
    expect(sansCommentaires).not.toMatch(/style=\{\{\s*color:/);
    expect(sansCommentaires).not.toMatch(/text-slate-\d00/);
  });

  it("la garde se garde : le fichier lu est bien la barre", () => {
    expect(source).toContain("MOBILE_TABS");
    expect(source.length).toBeGreaterThan(1000);
  });
});

describe("④ la formule de contraste est celle du téléphone, à la ligne près", () => {
  /**
   * Le site ne peut pas IMPORTER le module du mobile : un import à travers une
   * frontière de projet est une dépendance de build (D93). Les deux fichiers
   * sont donc des copies, et c'est leur CORPS que l'on compare — *une
   * comparaison de sorties ne couvre que les cas qu'on a pensé à écrire*
   * (A224 lot 3).
   */
  const corps = (source: string, nom: string): string => {
    const debut = source.indexOf(`function ${nom}`);
    expect(debut).toBeGreaterThan(-1);
    const fin = source.indexOf("\n}", debut);
    expect(fin).toBeGreaterThan(debut);
    return source.slice(debut, fin).replace(/\s+/g, " ");
  };

  const ICI = readFileSync(resolve(__dirname, "contraste.ts"), "utf8");
  const TELEPHONE = readFileSync(
    resolve(RACINE, "../mobile/src/lib/couleurs.ts"),
    "utf8"
  );

  it.each(["canal", "luminanceRelative", "contraste"])("`%s` a le même corps des deux côtés", (nom) => {
    expect(corps(ICI, nom)).toBe(corps(TELEPHONE, nom));
  });

  it("et les deux seuils sont les mêmes nombres", () => {
    expect(TELEPHONE).toContain("SEUIL_AA_TEXTE = 4.5");
    expect(TELEPHONE).toContain("SEUIL_AA_GRAND = 3");
    expect(SEUIL_AA_TEXTE).toBe(4.5);
    expect(SEUIL_AA_GRAND).toBe(3);
  });
});
