/**
 * cible-tactile.spec.ts — R40.5 / D316
 * ====================================
 * **CE QUE CETTE FICHE PEUT VOIR, ET CE QU'ELLE NE PEUT PAS.** Le harnais est
 * `testEnvironment: node` (A224) : il ne rend rien, donc il ne peut pas mesurer
 * une hauteur. Il peut en revanche vérifier qu'un bouton **déclare** une
 * étendue verticale — et c'est la seule chose qui survive à un changement de
 * mise en page. *Une conformité qui tient à l'absence d'un voisin est une
 * conformité qu'un futur voisin casse sans un mot.*
 *
 * La mesure du RENDU vit dans le cahier navigateur (`apps/e2e`), avec les six
 * corrections d'instrument que ce lot a payées.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  CIBLE_DE_LA_MAISON_PX,
  CIBLE_MINIMALE_PX,
  CIBLE_TACTILE,
  CIBLE_TACTILE_CENTREE,
  classeResolue,
  contenuDonneUneHauteur,
  contientUneIcone,
  estDansUnePhrase,
  MOTIF_DE_HAUTEUR,
  MOTIF_ETIRABLE,
  porteUnLibelle,
} from "@/lib/boutons/cible-tactile";

const SRC = resolve(__dirname, "..", "..");
const lire = (relatif: string) => readFileSync(join(SRC, relatif), "utf-8");

function ecrans(): string[] {
  const trouves: string[] = [];
  const marcher = (dossier: string) => {
    for (const e of readdirSync(join(SRC, dossier), { withFileTypes: true })) {
      const chemin = dossier ? `${dossier}/${e.name}` : e.name;
      if (e.isDirectory()) marcher(chemin);
      else if (/\.tsx$/.test(e.name)) trouves.push(chemin);
    }
  };
  for (const racine of ["app", "components"]) marcher(racine);
  return trouves;
}

/**
 * **LES COMMENTAIRES SONT MASQUÉS, SANS DÉCALER UN SEUL CARACTÈRE.**
 *
 * `BookingFormUi.tsx` porte la ligne `// INSURANCE OPTION (div role="button",
 * nested <button> allowed)` : le balayage y a vu un bouton nu et a rougi pour
 * un commentaire qui explique précisément pourquoi il n'y en a pas. **Sixième
 * fois que ce dépôt paie « la fiche vise une orthographe au lieu d'un usage »**
 * (A224 lot 5, D110, le plancher, le contraste, l'échelle).
 *
 * Le masque remplace chaque caractère par une espace plutôt que de supprimer :
 * *un masque qui ne préserve pas les décalages fait imprimer le mauvais numéro
 * de ligne*, défaut payé dans un script jetable d'un lot précédent.
 */
function sansCommentaires(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/[^\n]*/g, (m, p1) => p1 + " ".repeat(m.length - p1.length));
}

/** Chaque `<button>` d'un source : sa balise ouvrante, son contenu, sa ligne. */
function boutons(brut: string): Array<{ balise: string; contenu: string; ligne: number; avant: string }> {
  const source = sansCommentaires(brut);
  const out: Array<{ balise: string; contenu: string; ligne: number; avant: string }> = [];
  const motif = /<button\b/g;
  let m: RegExpExecArray | null;
  while ((m = motif.exec(source)) !== null) {
    let prof = 0;
    let j = m.index;
    while (j < source.length) {
      const c = source[j];
      if (c === "{") prof += 1;
      else if (c === "}") prof -= 1;
      else if (c === ">" && prof === 0) break;
      j += 1;
    }
    const fin = source.indexOf("</button>", j);
    out.push({
      balise: source.slice(m.index, j + 1),
      contenu: fin > 0 ? source.slice(j + 1, fin) : "",
      ligne: source.slice(0, m.index).split("\n").length,
      avant: source.slice(Math.max(0, m.index - 200), m.index),
    });
  }
  return out;
}

/**
 * **LES BOUTONS EXEMPTÉS, AVEC LEUR RAISON — l'exception « Inline » du critère.**
 *
 * *« The target is in a sentence or its size is otherwise constrained by the
 * line-height of non-target text »* (WCAG 2.5.8). Ces quatre-là sont exactement
 * cela : un lien posé DANS une phrase, précédé d'un `{" "}`. Les grandir à 44 px
 * romprait le texte — *l'exception n'est pas une tolérance, c'est la bonne
 * réponse.*
 *
 * La liste est fermée : un cinquième cas doit être ajouté ici, à la main, avec
 * sa raison. *Une exception sans raison est une omission déguisée* (A224 lot 5).
 */
const EXEMPTES_PAR_LA_PHRASE: Readonly<Record<string, string>> = {
  "components/booking/BookingFormUi.tsx|underline underline-offset-2 hover:no-underline":
    "lien « voir la liste » posé dans la dernière puce des conseils, après un RenderBoldText",
  "components/booking/BookingFormUi.tsx|text-emerald-700 underline-offset-2":
    "lien de l'encart vert, dans la phrase qui explique la protection du colis",
  "components/booking/steps/StepParcel.tsx|setShowProhibited(true)":
    "lien « objets interdits » dans la dernière règle d'or, au fil de la phrase",
  "components/dashboard/sections/FinancesSection.tsx|void refetch()":
    "« Réessayer » collé au message d'erreur par une espace — même phrase",
};

describe("① le critère est cité, pas paraphrasé", () => {
  const source = lire("lib/boutons/cible-tactile.ts");

  it("les deux seuils valent ce que leurs sources disent", () => {
    expect(CIBLE_MINIMALE_PX).toBe(24);
    expect(CIBLE_DE_LA_MAISON_PX).toBe(44);
  });

  it("le texte normatif de 2.5.8 et ses cinq exceptions sont dans le module", () => {
    // le commentaire est replié sur 80 colonnes : on compare le texte APLATI,
    // sinon la fiche dépend de l'endroit où la ligne a été coupée
    const plat = source.replace(/\n \* ?/g, " ").replace(/[*>]/g, "").replace(/\s+/g, " ");
    expect(plat).toContain("24 by 24 CSS pixels");
    // **ON VISE LA PHRASE, PAS LE MOT.** Un premier jet cherchait le NOM de
    // chaque exception — et « Spacing » apparaît trois lignes plus bas, dans la
    // phrase qui raconte la mesure. Le contre-essai qui débaptisait l'exception
    // restait donc VERT. *On vise un usage, jamais une orthographe* — septième
    // fois dans ce dépôt, et cette fois le défaut était dans MA fiche.
    const NORMATIF: Readonly<Record<string, string>> = {
      Spacing: "undersized targets are positioned so that if a 24 CSS pixel diameter circle",
      Equivalent: "can be achieved through a different control on the same page",
      Inline: "the target is in a sentence or its size is otherwise constrained",
      "User agent control": "the size of the target is determined by the user agent",
      Essential: "a particular presentation of the target is essential",
    };
    const minuscules = plat.toLowerCase();
    for (const [exception, phrase] of Object.entries(NORMATIF)) {
      expect({ exception, citee: minuscules.includes(phrase.toLowerCase()) })
        .toEqual({ exception, citee: true });
    }
  });

  it("et l’URL de la doc y figure, pour qu’on la relise plutôt que de la croire", () => {
    expect(source).toContain("w3.org/WAI/WCAG22/Understanding/target-size-minimum.html");
  });

  /**
   * **LE SEUIL DE LA MAISON SE RELÈVE, IL NE SE CHOISIT PAS.** 44 px est écrit
   * des dizaines de fois dans les deux fronts : la constante doit rester celle
   * du dépôt, pas un nombre que ce lot aurait inventé.
   */
  it("44 px est bien le nombre que le dépôt employait déjà", () => {
    let occurrences = 0;
    for (const f of ecrans()) {
      occurrences += (lire(f).match(/min-h-\[44px\]/g) ?? []).length;
    }
    expect(occurrences).toBeGreaterThanOrEqual(30);
  });
});

describe("② aucun bouton à libellé n’est nu", () => {
  /**
   * **LA GARDE DU LOT.** Un bouton qui ne déclare aucune étendue verticale a
   * pour cible tactile la boîte de sa ligne de texte — 16 à 20 px. Il ne passe
   * le critère que par l'exception « Spacing », c'est-à-dire **par chance de
   * mise en page**.
   */
  it("chacun déclare une hauteur, ou est étiré, ou est exempté par sa phrase", () => {
    const nus: string[] = [];
    for (const f of ecrans()) {
      const source = lire(f);
      for (const b of boutons(source)) {
        if (!porteUnLibelle(b.contenu)) continue;
        if (contientUneIcone(b.contenu)) continue;
        if (contenuDonneUneHauteur(b.contenu)) continue;
        const classes = classeResolue(source, b.balise);
        // `MOTIF_ETIRABLE` ne s'applique PLUS aux classes du bouton : voir la
        // douzième correction, dans le module.
        if (MOTIF_DE_HAUTEUR.test(classes)) continue;
        if (estDansUnePhrase(b.avant)) {
          // **UN NUMÉRO DE LIGNE N'EST PAS UNE CLÉ STABLE** : l'import que ce
          // lot a posé dans `BookingFormUi.tsx` a décalé chacun de ses boutons
          // d'un cran, et la liste d'exemptions est devenue fausse le temps
          // d'un commit. On la clé donc sur le GESTE du bouton — `onClick` —
          // qui survit à toute insertion. *Une clé qui bouge quand on édite le
          // fichier est une clé qui ment.*
          const geste = Object.keys(EXEMPTES_PAR_LA_PHRASE)
            .filter((k) => k.startsWith(`${f}|`))
            .find((k) => b.balise.includes(k.split("|")[1]));
          expect({ bouton: `${f}:${b.ligne}`, exempte: Boolean(geste) })
            .toEqual({ bouton: `${f}:${b.ligne}`, exempte: true });
          continue;
        }
        nus.push(`${f}:${b.ligne}`);
      }
    }
    expect(nus).toEqual([]);
  });

  /** *Un balayage qui ne balaye rien est vert pour la pire des raisons.* */
  it("et le balayage a bien vu des boutons", () => {
    let vus = 0;
    for (const f of ecrans()) vus += boutons(lire(f)).length;
    expect(vus).toBeGreaterThan(300);
  });

  /** Une exception qui survit à son objet devient un mensonge silencieux. */
  it("chaque exemption nomme un bouton qui existe encore, et dit pourquoi", () => {
    for (const [cle, raison] of Object.entries(EXEMPTES_PAR_LA_PHRASE)) {
      const [fichier, geste] = cle.split("|");
      const existe = boutons(lire(fichier)).some((b) => b.balise.includes(geste));
      expect({ cle, existe }).toEqual({ cle, existe: true });
      expect({ cle, motivee: raison.length >= 20 }).toEqual({ cle, motivee: true });
    }
  });
});

describe("③ la cible a UN domicile", () => {
  it("les deux variantes portent le seuil de la maison", () => {
    expect(CIBLE_TACTILE).toContain(`min-h-[${CIBLE_DE_LA_MAISON_PX}px]`);
    expect(CIBLE_TACTILE_CENTREE).toContain(`min-h-[${CIBLE_DE_LA_MAISON_PX}px]`);
    // l'une aligne en ligne, l'autre centre : deux raisons, pas deux goûts
    expect(CIBLE_TACTILE).toContain("inline-flex");
    expect(CIBLE_TACTILE_CENTREE).toContain("justify-center");
  });

  it("et les écrans l’importent au lieu de la recopier", () => {
    const importateurs = ecrans().filter((f) => lire(f).includes("@/lib/boutons/cible-tactile"));
    expect(importateurs.length).toBeGreaterThanOrEqual(15);
  });
});

describe("④ l’instrument sait ce qu’il a appris", () => {
  /**
   * **Cinquième correction : un `className={ctaBtn}` ne dit rien.** Sans la
   * résolution des variables locales, le balayage annonçait 46 boutons nus là
   * où il y en avait 30 — quatorze faux positifs, dont la hauteur vivait dans
   * une variable à vingt lignes de là.
   */
  it("il lit à travers une variable locale", () => {
    const faux = `const ctaBtn = "w-full min-h-[46px] rounded-xl";`;
    expect(MOTIF_DE_HAUTEUR.test(classeResolue(faux, `<button className={ctaBtn}>`))).toBe(true);
    // et sans la déclaration, il ne voit rien : c'est bien la variable qui parle
    expect(MOTIF_DE_HAUTEUR.test(classeResolue("", `<button className={ctaBtn}>`))).toBe(false);
  });

  /** **Sixième correction : un `style` en ligne porte aussi une hauteur.** */
  it("il lit un padding posé en style, là où Tailwind n’existe pas", () => {
    const balise = `<button style={{ padding: "11px 22px" }}>`;
    expect(MOTIF_DE_HAUTEUR.test(classeResolue("", balise))).toBe(true);
  });

  /** L'exception « Inline » se reconnaît au `{" "}` qui colle le lien au texte. */
  it("il reconnaît un lien posé dans une phrase", () => {
    expect(estDansUnePhrase(`{t("error")}{" "}`)).toBe(true);
    expect(estDansUnePhrase(`<div className="mt-4">`)).toBe(false);
  });

  /**
   * **Douzième correction : `inline-flex` sur le bouton n'est pas une hauteur.**
   *
   * Le motif existe toujours — il sert à lire le CONTENU, où `flex` empile des
   * enfants — mais il ne doit plus absoudre un bouton qui le porte lui-même.
   * Mesuré : « ⚑ Signaler cette annonce » porte `inline-flex items-center` et
   * est rendu à **16 px**. *Une classe ne dit pas ce qu'un parent fait au nœud
   * qui la porte.*
   */
  it("il ne prend plus `inline-flex` sur un bouton pour une hauteur", () => {
    const classes = "inline-flex items-center gap-1.5 text-xs text-slate-500";
    expect(MOTIF_ETIRABLE.test(classes)).toBe(true); // le motif reconnaît bien la mise en page
    expect(MOTIF_DE_HAUTEUR.test(classes)).toBe(false); // mais ce n'est PAS une hauteur
    // et dans un CONTENU, la même classe vaut bien dimensionnement
    expect(contenuDonneUneHauteur(`<div className="${classes}">…</div>`)).toBe(true);
  });

  /** Un voile de fermeture couvre l'écran : c'est la plus GRANDE cible. */
  it("il ne confond pas un voile plein écran avec une cible minuscule", () => {
    expect(MOTIF_DE_HAUTEUR.test("absolute inset-0 bg-slate-900/50")).toBe(true);
  });
});
