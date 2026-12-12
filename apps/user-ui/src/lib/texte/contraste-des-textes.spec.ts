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

import { JETONS_DU_MANGUE, MANGO, NOTATION } from "@/lib/charte-de-couleurs";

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
  /**
   * **ELLE EST VIDE, ET C'EST LE POINT D'ARRIVÉE DE LA SÉRIE (R39.5, D309).**
   *
   * Elle portait **16 occurrences** sémantiques, renvoyées par D306 à « un autre
   * arbitrage ». Mesuré : l'arbitrage était **déjà rendu** — `ton-du-statut.ts`
   * (D133, sur le téléphone, miroité des tables du SITE) écrit que l'encre d'un
   * statut est le **-700/-800** de sa famille, le -400/-500 étant une couleur
   * d'**aplat**. Les 16 ont donc été corrigées sans qu'aucune décision nouvelle
   * soit prise.
   *
   * *Une liste d'exceptions vide n'est pas une liste inutile : c'est la preuve
   * qu'on l'a vidée plutôt que de l'oublier* — et la fiche « aucune exception
   * n'est déjà réglée » est exactement ce qui a forcé à la vider.
   */
  const SEMANTIQUES: Readonly<Record<string, number>> = {};
  const TOTAL_AU_12_12 = 0;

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

describe("⑤ le mangue est un aplat, pas une encre (R39.2, D307)", () => {
  const BLANC_ = "#ffffff";
  const SOMBRE_ = (couleursDeTailwind as never as Record<string, Record<string, string>>).slate["950"];

  it("l’encre d’un texte en mangue passe AA dans les DEUX thèmes", () => {
    // Le côté clair : `text-mango-on-tint` (#92400E).
    expect(Number(contraste(MANGO.encreSurFondClair, BLANC_).toFixed(2))).toBe(7.09);
    expect(contraste(MANGO.encreSurFondClair, BLANC_)).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL);
    // Le côté sombre : `dark:text-mango-on-dark` (#FFB84D). **La variante est
    // OBLIGATOIRE** — l'encre claire ne rend que 2,85 sur une carte sombre.
    expect(contraste(MANGO.encreSurFondClair, SOMBRE_)).toBeLessThan(CONTRASTE_MINIMAL);
    expect(contraste(MANGO.surSombre, SOMBRE_)).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL);
  });

  it("le jeton des ICÔNES passe le seuil des graphiques des deux côtés", () => {
    // `text-mango-deep` (#CC7A00) — créé par D186 « pour une petite icône sur
    // fond clair ». 3,31 et 6,10 : au-dessus de 3:1 (WCAG 1.4.11), en dessous de
    // 4,5 — c'est pourquoi il ne sert QU'aux graphiques.
    expect(contraste(MANGO.profond, BLANC_)).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL_DUN_GRAPHIQUE);
    expect(contraste(MANGO.profond, SOMBRE_)).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL_DUN_GRAPHIQUE);
    expect(contraste(MANGO.profond, BLANC_)).toBeLessThan(CONTRASTE_MINIMAL);
  });

  it("et le mangue AU REPOS échouait bien — sinon le lot ne corrigeait rien", () => {
    expect(Number(contraste(MANGO.repos, BLANC_).toFixed(2))).toBe(2.14);
  });

  /**
   * **UNE CLASSE QUI N'EXISTE PAS NE PEINT RIEN, ET RIEN RESSEMBLE À UN CHOIX.**
   * `text-mango-on-light` était employé deux fois ; `on-light` n'est pas une clé
   * de `JETONS_DU_MANGUE`, donc Tailwind ne générait aucune règle et ces deux
   * libellés héritaient de la couleur du parent. La fiche compare les classes
   * EMPLOYÉES aux jetons DÉCLARÉS — *on vise un usage, jamais une orthographe.*
   */
  it("toute classe `text-mango-*` correspond à un jeton DÉCLARÉ", () => {
    const declares = new Set(
      Object.keys(JETONS_DU_MANGUE).map((c) => (c === "DEFAULT" ? "" : `-${c}`))
    );
    const fantomes: string[] = [];
    for (const fichier of sources()) {
      const net = lire(fichier)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      for (const m of net.matchAll(/(?:dark:|hover:|focus:|group-hover:)?text-mango(-[a-z-]+)?(?![\w-])/g)) {
        const suffixe = m[1] ?? "";
        if (!declares.has(suffixe)) fantomes.push(`${fichier} · text-mango${suffixe}`);
      }
    }
    expect(fantomes).toEqual([]);
    // et la liste des jetons est bien peuplée : une garde qui compare à un
    // ensemble vide est verte pour la pire des raisons.
    expect(declares.size).toBeGreaterThan(8);
  });

  /**
   * **R39.5 / D309 — `text-etoile` EST UNE CLASSE, DONC ELLE PEUT ÊTRE UNE
   * CLASSE FANTÔME.** C'est exactement le défaut de `text-mango-on-light`
   * (D307) : une classe dont le jeton n'est pas déclaré ne peint rien, et *rien
   * ressemble à un choix*. Le jeton est entré dans `tailwind.config.ts` avec
   * cette classe ; la fiche lie les deux.
   */
  it("la couleur de la notation a un jeton, une classe, et le contraste d’un graphique", () => {
    const config = lire("../tailwind.config.ts");
    expect(config).toContain("etoile: NOTATION.etoile");
    // le jeton vaut bien la valeur arbitrée par D213…
    expect(NOTATION.etoile.toUpperCase()).toBe("#BA7517");
    // …et il passe le seuil d'un GRAPHIQUE sur blanc comme sur la teinte ambre
    const ambre50 = (couleursDeTailwind as never as Record<string, Record<string, string>>).amber["50"];
    expect(contraste(NOTATION.etoile, "#ffffff")).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL_DUN_GRAPHIQUE);
    expect(contraste(NOTATION.etoile, ambre50)).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL_DUN_GRAPHIQUE);
    // et les étoiles l'emploient, elles ne repeignent pas une teinte de palette
    const etoiles = lire("components/rating/RatingStars.tsx");
    expect(etoiles).toContain("text-etoile");
    expect(etoiles).not.toMatch(/(?<![\w:-])text-amber-500(?![\w-])/);
  });

  it("le mangue AU REPOS ne sert plus d’encre — ni en classe, ni en ligne", () => {
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      if (fichier === "lib/charte-de-couleurs.ts") continue; // le domicile PORTE les valeurs
      const net = lire(fichier)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      if (/(?<![\w:-])text-mango(?![\w-])/.test(net)) fautifs.push(`${fichier} · classe text-mango`);
      if (/color:\s*MANGO\.(repos|survol)/.test(net)) fautifs.push(`${fichier} · couleur en ligne`);
    }
    expect(fautifs).toEqual([]);
  });

  /**
   * **ET UNE COULEUR EN LIGNE NE PEUT PAS PORTER DE VARIANTE SOMBRE** — c'est ce
   * qui a rendu le passage en classe OBLIGATOIRE, et non préférable : 23 textes
   * peignaient leur couleur dans un `style`, où aucun `dark:` n'existe. *La règle
   * par défaut de la charte (D185) retrouvée par nécessité.*
   */
  it("aucun texte du site ne peint sa couleur dans un style en ligne", () => {
    /**
     * **UNE EXCEPTION NOMMÉE, ET SA RAISON EST UNE PROPRIÉTÉ DU COUPLE.**
     * `DashboardUI` peint son fond teinté **en ligne** (`backgroundColor:
     * MANGO.fondClair`) : ce fond ne change donc PAS avec le thème, et l'encre
     * posée dessus rend **6,62:1 dans les deux**. *Une couleur n'a besoin d'une
     * variante sombre que si son FOND en a une* — c'est le couple qui se mesure,
     * jamais la couleur seule (D306 RG-306.3).
     *
     * Et on ne rend pas le détecteur plus malin pour l'avaler : remonter au fond
     * effectif depuis une fiche, c'est refaire le navigateur, et D303 a mesuré ce
     * que coûte un détecteur trop malin (20 désaccords, dont des faux positifs).
     */
    const EXCEPTIONS: Record<string, string> = {
      "components/dashboard/DashboardUI.tsx":
        "le bloc peint son fond teinté EN LIGNE, donc le couple ne change pas avec le thème : 6,62:1 des deux côtés",
    };
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      if (fichier in EXCEPTIONS) continue;
      const net = lire(fichier)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      for (const m of net.matchAll(/style=\{\{[^{}]*\bcolor:\s*MANGO\./g)) {
        fautifs.push(`${fichier} · ${m[0].slice(0, 40)}`);
      }
    }
    expect(fautifs).toEqual([]);
    // *Une exception qui survit à son objet devient un mensonge* (A224 lot 5).
    for (const [fichier, raison] of Object.entries(EXCEPTIONS)) {
      expect(lire(fichier)).toMatch(/backgroundColor:\s*(MANGO\.fondClair|COLORS\.mangoTint)/);
      expect(raison.length).toBeGreaterThan(40);
    }
  });
});

describe("⑥ le COUPLE décide, pas la couleur (R39.3, D308)", () => {
  const BLANC_ = "#ffffff";
  const palette = couleursDeTailwind as never as Record<string, Record<string, string>>;

  /**
   * **UNE COULEUR JUSTE SUR BLANC DEVIENT FAUSSE SUR UN FOND TEINTÉ.** C'est
   * l'arithmétique du lot, et elle est recalculée ici plutôt que citée.
   */
  it("`slate-500` passe sur blanc et ÉCHOUE sur une piste teintée", () => {
    expect(contraste(palette.slate["500"], BLANC_)).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL);
    expect(contraste(palette.slate["500"], palette.slate["100"])).toBeLessThan(CONTRASTE_MINIMAL);
    // et le cran plus foncé passe, lui — c'est le remède du lot
    expect(contraste(palette.slate["600"], palette.slate["100"])).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL);
  });

  it("un fond de pastille se choisit avec l’encre qu’il portera", () => {
    // « 99+ » écrit du blanc : `red-500` échoue, `red-600` passe.
    expect(contraste(BLANC_, palette.red["500"])).toBeLessThan(CONTRASTE_MINIMAL);
    expect(contraste(BLANC_, palette.red["600"])).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL);
    expect(lire("components/layout/header/header.constants.ts")).toContain('danger: "#DC2626"');
  });

  /**
   * **ET LE LIBELLÉ D'UN ONGLET N'A PAS LE MÊME SEUIL QUE SON ICÔNE.** D249
   * donnait une seule couleur aux deux ; mesuré à l'écran, le libellé rendait
   * 3,31:1 — assez pour un graphique (1.4.11), pas pour un texte (1.4.3).
   */
  it("l’icône et le libellé de l’onglet actif portent chacun leur seuil", () => {
    const barre = lire("lib/barre-mobile-du-site.ts");
    expect(barre).toContain("actifIcone: 'text-mango-deep dark:text-mango'");
    expect(barre).toContain("actifLibelle: 'text-mango-on-tint dark:text-mango-on-dark'");
    // le consommateur les emploie SÉPARÉMENT — sinon le partage ne sert à rien
    const nav = lire("components/dashboard/mobile/DashboardMobileNav.tsx");
    expect(nav).toContain("CLASSES_BARRE.actifIcone");
    expect(nav).toContain("CLASSES_BARRE.actifLibelle");
    expect(nav).not.toContain("CLASSES_BARRE.actif ");
  });

  /**
   * **ET UNE VARIANTE ARBITRAIRE EST UNE PORTE QUE MON EXPRESSION LAISSAIT
   * OUVERTE.** Le jour sélectionné du calendrier était peint par
   * `[&>button]:text-mango` : mon balayage de R39.2 excluait tout `text-mango`
   * précédé d'un `:`, pour épargner `dark:text-mango-…`, et il a épargné aussi
   * celui-là. *On vise un usage, jamais une orthographe.*
   */
  it("le mangue au repos ne se cache pas derrière une variante arbitraire", () => {
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      const net = lire(fichier)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      for (const m of net.matchAll(/\[&[^\]]*\]:text-mango(?![\w-])/g)) {
        fautifs.push(`${fichier} · ${m[0]}`);
      }
    }
    expect(fautifs).toEqual([]);
  });

  /**
   * **LES CINQ PISTES SEGMENTÉES DU SITE, NOMMÉES.** Leur libellé INACTIF repose
   * sur `bg-slate-100` : il porte donc `slate-600`, pas `slate-500`. *Une liste
   * qui ne dit pas ce qui en est sorti ne prouve pas qu'on en est sorti* (D297).
   */
  it("aucune piste segmentée ne garde un libellé inactif en `slate-500`", () => {
    const PISTES = [
      "components/layout/header/HeaderLocaleSwitcher.tsx",
      "components/layout/header/HeaderThemeToggle.tsx",
      "components/search/MobileSmartDatePicker.tsx",
      "components/search/TransportModeTabs.tsx",
      "components/trips/create/TripFormUi.tsx",
    ];
    for (const fichier of PISTES) {
      const net = lire(fichier)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      // La piste existe bien — **une piste TEINTÉE, quelle que soit sa teinte**.
      // Épingler `bg-slate-100` interdirait l'autre remède légitime (éclaircir le
      // fond : `slate-600` sur `slate-50` rend 7,24). *Une fiche qui épingle la
      // teinte du fond interdit la moitié des corrections possibles* — trouvé par
      // le contre-essai qui attendait du VERT.
      expect({ fichier, piste: /bg-slate-(50|100|200)/.test(net) }).toEqual({ fichier, piste: true });
      // et son libellé inactif est au cran foncé
      expect({ fichier, inactif: /text-slate-600/.test(net) }).toEqual({ fichier, inactif: true });
    }
    expect(PISTES).toHaveLength(5);
  });
});

describe("⑦ la table des pastilles de statut se MESURE, couple par couple (R39.5, D309)", () => {
  /**
   * **LE CONTRE-ESSAI A TROUVÉ LE TROU.** Remettre `text-slate-500` sur
   * `bg-slate-100` dans `BADGE_CLASSES` ne rougissait **aucune** fiche : le
   * recensement de D306 ne connaît que la COULEUR (`slate-500` passe sur blanc),
   * et la liste de D308 nommait cinq pistes segmentées, pas cette table.
   *
   * *Une table de couleurs sans fiche de contraste est une table dont on sait
   * seulement qu'elle est cohérente* — la même garde vient d'être ajoutée au
   * module natif (`ton-du-statut.spec.ts`), dont cette table est le miroir.
   */
  const palette = couleursDeTailwind as never as Record<string, Record<string, string>>;
  const teinte = (nom: string) => {
    const [famille, niveau] = nom.split("-");
    return palette[famille][niveau];
  };

  /** Les couples `bg-… text-…` d'un source, à l'état de base. */
  function couples(source: string): { fond: string; encre: string }[] {
    const trouves: { fond: string; encre: string }[] = [];
    // `\d00` ne couvrirait pas `-50` : les teintes de FOND d'une pastille sont
    // justement les plus claires. *Mon premier motif a rougi sur le code juste.*
    for (const m of source.matchAll(/"bg-([a-z]+-\d{2,3})\s+text-([a-z]+-\d{2,3})/g)) {
      trouves.push({ fond: m[1], encre: m[2] });
    }
    return trouves;
  }

  it("les cinq tons de la pastille d’un envoi passent AA sur leur propre fond", () => {
    const table = lire("components/dashboard/shipments/ShipmentRow.tsx");
    const bloc = table.slice(table.indexOf("const BADGE_CLASSES"), table.indexOf("const CTA_CLASSES"));
    const mesures = couples(bloc).map(({ fond, encre }) => ({
      couple: `${encre} sur ${fond}`,
      passe: contraste(teinte(encre), teinte(fond)) >= CONTRASTE_MINIMAL,
    }));
    // la sonde a VU les cinq tons — sinon elle serait verte pour la pire des raisons
    expect(mesures).toHaveLength(5);
    expect(mesures.filter((m) => !m.passe)).toEqual([]);
  });

  it("et le ton NEUTRE est au cran foncé, comme sur le téléphone", () => {
    const table = lire("components/dashboard/shipments/ShipmentRow.tsx");
    expect(table).toContain("bg-slate-100 text-slate-600");
    // `slate-500` rendrait 4,34 sur cette teinte : c'est le défaut corrigé.
    expect(contraste(teinte("slate-500"), teinte("slate-100"))).toBeLessThan(CONTRASTE_MINIMAL);
    expect(contraste(teinte("slate-600"), teinte("slate-100"))).toBeGreaterThanOrEqual(CONTRASTE_MINIMAL);
  });
});
