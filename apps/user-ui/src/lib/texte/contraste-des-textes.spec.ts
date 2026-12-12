/**
 * contraste-des-textes.spec.ts — R39 / D306
 * =========================================
 * **LA TABLE N'EST PAS CRUE, ELLE EST RECALCULÉE.** Une constante de contraste
 * recopiée à la main est une constante qui dérive au premier changement de
 * palette : la première fiche confronte le module à `tailwindcss/colors`, avec
 * la formule WCAG 2.1. *Un chiffre qu'une fiche ne recalcule pas est un chiffre
 * qu'on finira par croire à tort.*
 */

import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import couleursDeTailwind from "tailwindcss/colors";

import {
  CONTRASTE_MINIMAL,
  CONTRASTE_MINIMAL_DUN_GRAPHIQUE,
  couleursDeBaseQuiEchouent,
  echoueSurFondClair,
  PAIRE_JUSTE,
  PAIRE_POUR_UNE_BASE_SEULE,
  SUR_FOND_CLAIR,
  SUR_FOND_SOMBRE,
} from "@/lib/texte/contraste-des-textes";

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
  return trouves;
}

/** La luminance relative WCAG 2.1 d'une couleur `#rrggbb`. */
function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const canaux = [0, 2, 4]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * canaux[0] + 0.7152 * canaux[1] + 0.0722 * canaux[2];
}

function contraste(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const BLANC = "#ffffff";
const CARTE_SOMBRE = (couleursDeTailwind as never as Record<string, Record<string, string>>)
  .slate["950"];

function teinte(nom: string): string {
  const [famille, niveau] = nom.split("-");
  const palette = (couleursDeTailwind as never as Record<string, Record<string, string>>)[famille];
  return palette[niveau];
}

describe("① la table de contraste est recalculée, pas recopiée", () => {
  it("chaque valeur sur fond CLAIR vaut ce que Tailwind et WCAG disent", () => {
    for (const [nom, annonce] of Object.entries(SUR_FOND_CLAIR)) {
      const mesure = contraste(teinte(nom), BLANC);
      expect({ nom, mesure: Number(mesure.toFixed(2)) }).toEqual({ nom, mesure: annonce });
    }
  });

  it("et chaque valeur sur fond SOMBRE aussi", () => {
    for (const [nom, annonce] of Object.entries(SUR_FOND_SOMBRE)) {
      const mesure = contraste(teinte(nom), CARTE_SOMBRE);
      expect({ nom, mesure: Number(mesure.toFixed(2)) }).toEqual({ nom, mesure: annonce });
    }
  });

  it("les deux seuils sont ceux de WCAG 2.1 AA", () => {
    expect(CONTRASTE_MINIMAL).toBe(4.5);
    expect(CONTRASTE_MINIMAL_DUN_GRAPHIQUE).toBe(3);
  });

  /** *Toute fiche qui compte doit prouver qu'elle a compté.* */
  it("la table voit bien des couleurs qui échouent, et d’autres qui passent", () => {
    expect(echoueSurFondClair("slate-400")).toBe(true);
    expect(echoueSurFondClair("slate-500")).toBe(false);
    expect(echoueSurFondClair("inconnue-123")).toBe(false);
    expect(Object.keys(SUR_FOND_CLAIR).length).toBeGreaterThan(8);
  });
});

describe("② l’échange : le gris FONCÉ va du côté CLAIR", () => {
  it("chaque paire JUSTE passe AA dans les DEUX thèmes", () => {
    for (const juste of Object.values(PAIRE_JUSTE)) {
      const base = juste.match(/(?<![\w:-])text-([a-z]+-\d00)/)![1];
      const sombre = juste.match(/dark:text-([a-z]+-\d00)/)![1];
      expect({
        juste,
        clair: contraste(teinte(base), BLANC) >= CONTRASTE_MINIMAL,
        sombre: contraste(teinte(sombre), CARTE_SOMBRE) >= CONTRASTE_MINIMAL,
      }).toEqual({ juste, clair: true, sombre: true });
    }
  });

  it("et chaque paire PERMUTÉE échouait, elle — sinon l’échange ne corrigeait rien", () => {
    for (const permutee of Object.keys(PAIRE_JUSTE)) {
      const base = permutee.match(/(?<![\w:-])text-([a-z]+-\d00)/)![1];
      expect(contraste(teinte(base), BLANC)).toBeLessThan(CONTRASTE_MINIMAL);
    }
  });

  it("une base seule reçoit une variante qui LAISSE le sombre intact", () => {
    for (const [base, paire] of Object.entries(PAIRE_POUR_UNE_BASE_SEULE)) {
      const avant = base.match(/text-([a-z]+-\d00)/)![1];
      const sombre = paire.match(/dark:text-([a-z]+-\d00)/)![1];
      // le sombre ne bouge pas : la base d'avant DEVIENT la variante sombre
      expect(sombre).toBe(avant);
      expect(contraste(teinte(sombre), CARTE_SOMBRE)).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL);
    }
  });
});

describe("③ plus aucune paire de gris n’est posée du mauvais côté", () => {
  const DOMICILE = "lib/texte/contraste-des-textes.ts";

  it("les quatre paires permutées ont disparu du site", () => {
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      if (fichier === DOMICILE) continue; // le domicile CITE les paires qu'il interdit
      const net = lire(fichier)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      for (const permutee of Object.keys(PAIRE_JUSTE)) {
        const [b, d] = [permutee.match(/text-([a-z]+-\d00)/)![1], permutee.match(/dark:text-([a-z]+-\d00)/)![1]];
        // la paire compte même SÉPARÉE par d'autres classes : on vise un usage,
        // jamais une orthographe — c'est ce qui a manqué au premier balayage.
        const tranches = net.match(/class(Name)?=\{?[`"'][^`"']*[`"']/g) || [];
        for (const t of tranches) {
          if (new RegExp(`(?<![\\w:-])text-${b}\\b`).test(t) && t.includes(`dark:text-${d}`)) {
            fautifs.push(`${fichier} · ${permutee}`);
          }
        }
      }
    }
    expect(fautifs).toEqual([]);
  });
});

describe("④ aucune couleur de texte n’échoue AA à l’état de base", () => {
  /**
   * **LES SEIZE EXCEPTIONS SONT SÉMANTIQUES, ET LEUR RAISON EST STRUCTURELLE.**
   * Ambre, émeraude et vert ne se corrigent pas par un échange : ils disent un
   * STATUT, leur domicile est `ton-du-statut.ts`, et choisir leur teinte est un
   * arbitrage de design — pas une permutation à remettre d'aplomb. *Une raison
   * qui est une propriété du texte est une exception ; une raison qui est un coût
   * est une dette déguisée* (D109).
   */
  const SEMANTIQUES: Readonly<Record<string, number>> = {
    "components/carrier/CarrierOnboardingWizard.tsx": 1,
    "components/dashboard/home/HomeClient.tsx": 1,
    "components/dashboard/sections/BecomeYamber.tsx": 3,
    "components/rating/RatingStars.tsx": 3,
    "components/trips/create/DocumentUpload.tsx": 1,
    "components/trips/create/TripDocumentsManager.tsx": 3,
    "components/trips/create/TripPublicPreview.tsx": 1,
    "components/trips/list/MyTripsShared.tsx": 2,
    "components/ui/Toast.tsx": 1,
  };
  const TOTAL_AU_12_12 = 16;

  function mesuree(): Record<string, number> {
    const carte: Record<string, number> = {};
    for (const fichier of sources()) {
      if (fichier === "lib/texte/contraste-des-textes.ts") continue;
      const n = couleursDeBaseQuiEchouent(lire(fichier)).length;
      if (n > 0) carte[fichier] = n;
    }
    return carte;
  }

  it("aucun fichier NOUVEAU n’écrit un texte sous AA", () => {
    expect(Object.keys(mesuree()).filter((f) => !(f in SEMANTIQUES))).toEqual([]);
  });

  it("aucun fichier n’en GAGNE", () => {
    expect(
      Object.entries(mesuree())
        .filter(([f, n]) => f in SEMANTIQUES && n > SEMANTIQUES[f])
        .map(([f, n]) => `${f} : ${SEMANTIQUES[f]} → ${n}`)
    ).toEqual([]);
  });

  it("aucune exception n’est déjà réglée — la liste ne survit pas à son objet", () => {
    const carte = mesuree();
    expect(Object.keys(SEMANTIQUES).filter((f) => !(f in carte))).toEqual([]);
  });

  it("le balayage a VU la dette, et elle ne grossit pas", () => {
    const total = Object.values(mesuree()).reduce((a, b) => a + b, 0);
    expect(Object.values(SEMANTIQUES).reduce((a, b) => a + b, 0)).toBe(TOTAL_AU_12_12);
    expect(total).toBeLessThanOrEqual(TOTAL_AU_12_12);
    // et ce qui reste est bien SÉMANTIQUE : ni slate, ni gray, ni zinc.
    for (const fichier of Object.keys(SEMANTIQUES)) {
      for (const couleur of couleursDeBaseQuiEchouent(lire(fichier))) {
        expect(couleur).not.toMatch(/^(slate|gray|zinc)-/);
      }
    }
  });
});
