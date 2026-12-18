/**
 * noms-accessibles.spec.ts — aucun nom accessible n'échappe aux dictionnaires (R50.1).
 * =====================================================================================
 * Quatre gardes, et chacune répond à une façon précise dont le défaut est revenu :
 *
 *   ① **le balayage** — plus un seul `aria-label` littéral, hors exception nommée ;
 *   ② **les clés existaient déjà** — six des onze défauts étaient des recopies,
 *      donc la fiche vérifie que les clés sont là, **dans les deux langues** ;
 *   ③ **le téléphone, pour mémoire** — 150 noms accessibles, zéro littéral : le
 *      front le plus jeune est le plus propre, et il faut que ça le reste ;
 *   ④ **les contre-essais** — dont celui qui vérifie que le détecteur VOIT
 *      quelque chose, parce qu'*une absence conclue sans contre-mesure est une
 *      absence de mesure*.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

import {
  CLES_DE_NOM_ACCESSIBLE,
  NOM_LITTERAL,
  NOMS_EXIGES_PAR_LA_SIGNATURE,
  NOMS_LITTERAUX_TOLERES,
  SURFACES_HERITEES,
} from "@/lib/a11y/noms-accessibles";

const SRC = resolve(__dirname, "../..");
const MOBILE = resolve(__dirname, "../../../../..", "apps/mobile/src");

const lire = (chemin: string) => readFileSync(chemin, "utf-8");

/** *On vise le code, jamais la prose qui l'entoure* (A224 lot 5, puis D110). */

function fichiers(dossier: string, extension: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin, extension);
    return chemin.endsWith(extension) ? [chemin] : [];
  });
}

describe("① le balayage : aucun nom accessible littéral", () => {
  const ecrans = fichiers(join(SRC, "components"), ".tsx");

  it("il balaie quelque chose — sinon il est vert pour rien", () => {
    expect(ecrans.length).toBeGreaterThan(100);
  });

  it("aucun `aria-label=\"…\"`, hors exceptions nommées", () => {
    const fautifs = ecrans
      .filter((f) => NOM_LITTERAL.test(sansCommentaires(lire(f))))
      .map((f) => relative(SRC, f).split("\\").join("/"));
    expect(fautifs.sort()).toEqual(Object.keys(NOMS_LITTERAUX_TOLERES).sort());
  });

  it("chaque exception existe encore, et porte une RAISON", () => {
    for (const [chemin, raison] of Object.entries(NOMS_LITTERAUX_TOLERES)) {
      expect(existsSync(resolve(SRC, chemin))).toBe(true);
      expect(raison.length).toBeGreaterThan(20);
    }
  });

  it("le nom accessible est exigé par la SIGNATURE là où il n'y a qu'un glyphe", () => {
    for (const [chemin, prop] of Object.entries(NOMS_EXIGES_PAR_LA_SIGNATURE)) {
      const source = lire(resolve(SRC, chemin));
      expect(source).toMatch(new RegExp(`\\b${prop}: string;`));
      expect(source).not.toMatch(new RegExp(`\\b${prop}\\?:`));
    }
  });

  it("les cinq surfaces de R48.2 restent balayées — un lot n'en défait pas un autre", () => {
    for (const surface of SURFACES_HERITEES) {
      expect(NOM_LITTERAL.test(sansCommentaires(lire(resolve(SRC, surface))))).toBe(false);
    }
  });
});

describe("② les clés partagées existent, dans les DEUX langues", () => {
  const dicos = Object.fromEntries(
    ["fr", "en"].map((l) => [l, JSON.parse(lire(resolve(SRC, `../messages/${l}/common.json`)))]),
  );

  it.each(CLES_DE_NOM_ACCESSIBLE)("%s", (cle) => {
    const [groupe, nom] = cle.split(".");
    for (const langue of ["fr", "en"]) {
      const valeur = dicos[langue][groupe]?.[nom];
      expect(typeof valeur).toBe("string");
      expect(valeur.length).toBeGreaterThan(2);
    }
  });

  it("et les deux langues ne disent PAS la même chose — sauf à le vouloir", () => {
    // `remove` est « Retirer » / « Remove » : un mot différent de chaque côté.
    expect(dicos.fr.actions.remove).not.toBe(dicos.en.actions.remove);
    expect(dicos.fr.datePicker.prevMonth).not.toBe(dicos.en.datePicker.prevMonth);
  });

  /**
   * ⚠️ **R72 ③ — CETTE FICHE A CHANGÉ DE SOURCE, ET ELLE Y GAGNE.**
   *
   * Elle lisait le FICHIER `create-trip.copy.ts` et y cherchait le littéral,
   * parce que le libellé y était recopié dans un ternaire `isFr`. Depuis R72 ③
   * il vit dans `messages/{fr,en}/createTrip.json` : la fiche confronte
   * désormais **deux dictionnaires**, c'est-à-dire **ce que le lecteur reçoit**
   * — et non ce qu'un fichier source contient. Même transformation que R68 sur
   * l'embarquement du Voyageur.
   */
  it("le libellé du tunnel est MOT POUR MOT celui du dictionnaire partagé", () => {
    const createTrip = {
      fr: JSON.parse(lire(resolve(SRC, "../messages/fr/createTrip.json"))) as Record<string, string>,
      en: JSON.parse(lire(resolve(SRC, "../messages/en/createTrip.json"))) as Record<string, string>,
    };
    expect(createTrip.fr.swapAriaLabel).toBe(dicos.fr.actions.swap);
    expect(createTrip.en.swapAriaLabel).toBe(dicos.en.actions.swap);
    // Et le libellé n'est pas vide : une égalité entre deux vides passerait.
    expect(createTrip.fr.swapAriaLabel.trim().length).toBeGreaterThan(5);
  });
});

describe("③ le téléphone est propre, et doit le rester", () => {
  const natifs = fichiers(MOBILE, ".tsx").map((f) => sansCommentaires(lire(f)));

  it("il porte BEAUCOUP de noms accessibles — la contre-mesure du zéro", () => {
    const total = natifs.reduce(
      (n, s) => n + (s.match(/accessibilityLabel/g)?.length ?? 0),
      0,
    );
    expect(total).toBeGreaterThan(100);
  });

  it("et aucun n'est écrit comme chaîne littérale", () => {
    const fautifs = natifs.filter((s) => /accessibilityLabel="[^"{]*"/.test(s));
    expect(fautifs).toHaveLength(0);
  });
});

describe("④ les contre-essais : la fiche sait rougir", () => {
  it("une chaîne littérale est prise, dans l'une OU l'autre langue", () => {
    expect(sansCommentaires('<button aria-label="Remove" />')).toMatch(NOM_LITTERAL);
    expect(sansCommentaires('<button aria-label="Retirer" />')).toMatch(NOM_LITTERAL);
  });

  it("une expression ne rougit pas", () => {
    expect('<button aria-label={t("actions.remove")} />').not.toMatch(NOM_LITTERAL);
    expect("<button aria-label={ariaLabel} />").not.toMatch(NOM_LITTERAL);
  });

  it("un littéral dans un COMMENTAIRE ne rougit pas", () => {
    expect(sansCommentaires('/* disait aria-label="Swap" */\nconst x = 1;')).not.toMatch(
      NOM_LITTERAL,
    );
  });

  it("une prop de nom rendue optionnelle serait prise", () => {
    expect("  ariaLabel?: string;").not.toMatch(/\bariaLabel: string;/);
  });
});
