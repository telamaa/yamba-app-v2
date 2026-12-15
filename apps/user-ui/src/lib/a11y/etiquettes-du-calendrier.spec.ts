/**
 * etiquettes-du-calendrier.spec.ts — le calendrier parle la langue du lecteur (R50.2).
 * =====================================================================================
 * Quatre gardes, et la première est celle qui a manqué à R50.1 :
 *
 *   ① **toute instance de `DayPicker` passe `labels`** — sauf une exception qui
 *      **prouve** qu'elle est morte ;
 *   ② **le jeton de format est confronté à la SOURCE installée** — c'est la seule
 *      recopie du lot, et elle est gardée ;
 *   ③ **les trois mots existent dans les deux dictionnaires**, et ne disent pas
 *      la même chose des deux côtés ;
 *   ④ **la composition**, avec ses contre-essais.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fr, enUS } from "date-fns/locale";
import { join, relative, resolve } from "node:path";

import {
  CLES_DU_CALENDRIER,
  FORMAT_DE_LA_BIBLIOTHEQUE,
  etiquettesDuCalendrier,
} from "@/lib/a11y/etiquettes-du-calendrier";

const SRC = resolve(__dirname, "../..");
const RACINE = resolve(__dirname, "../../../../..");
const lire = (c: string) => readFileSync(c, "utf-8");

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return chemin.endsWith(".tsx") ? [chemin] : [];
  });
}

/**
 * La seule instance dispensée, et **sa dispense se vérifie** : le fichier ne doit
 * être importé par personne. *Une exception qui devient fausse doit rougir* — le
 * jour où quelqu'un l'importe, la garde ③ de ce bloc tombe.
 */
const MORTE = "components/ui/Calendar.tsx";

describe("① toute instance de DayPicker passe ses étiquettes", () => {
  const instances = fichiers(join(SRC, "components"))
    .filter((f) => lire(f).includes("<DayPicker"))
    .map((f) => relative(SRC, f).split("\\").join("/"));

  it("il y en a bien plusieurs — un balayage qui n'en trouve aucune est vert pour rien", () => {
    expect(instances.length).toBeGreaterThanOrEqual(3);
  });

  it("chacune passe `labels`, sauf l'exception nommée", () => {
    const sansEtiquettes = instances.filter((f) => !lire(resolve(SRC, f)).includes("labels={"));
    expect(sansEtiquettes).toEqual([MORTE]);
  });

  it("et l'exception est VRAIMENT morte — personne ne l'importe", () => {
    expect(existsSync(resolve(SRC, MORTE))).toBe(true);
    const appelants = fichiers(join(SRC, "components")).filter((f) => {
      const code = lire(f);
      return /from\s+["'](?:@\/components\/ui\/Calendar|\.\/Calendar|\.\.\/ui\/Calendar)["']/.test(code);
    });
    expect(appelants).toEqual([]);
  });
});

describe("② le jeton de format est celui de la bibliothèque, lu chez elle", () => {
  const SOURCE = resolve(
    RACINE,
    "node_modules/react-day-picker/dist/cjs/labels/labelDayButton.js",
  );

  it("la source installée formate toujours avec le même jeton", () => {
    expect(existsSync(SOURCE)).toBe(true);
    const jeton = /format\(date,\s*"([^"]+)"\)/.exec(lire(SOURCE));
    expect(jeton).not.toBeNull();
    expect(jeton?.[1]).toBe(FORMAT_DE_LA_BIBLIOTHEQUE);
  });

  /**
   * Épinglé parce que cela a coûté deux passes de typecheck : `labelGridcell`
   * reçoit un `modifiers` **optionnel** et `labelDayButton` non. Un paramètre
   * partagé non optionnel n'est pas assignable — *le type d'un rappel se lit
   * chez celui qui l'appelle.*
   */
  it("les deux rappels n'ont PAS la même signature, et la nôtre tient les deux", () => {
    const e = etiquettesDuCalendrier(
      { aujourdhui: "A", selectionne: "s", semaine: (n: number) => `S ${n}` },
      fr,
    );
    expect(() => e.labelGridcell(new Date(2026, 11, 15))).not.toThrow();
    expect(e.labelGridcell(new Date(2026, 11, 15))).toContain("décembre");
  });

  it("et elle écrit toujours ses deux mots EN DUR — sinon ce lot n'a plus lieu d'être", () => {
    const source = lire(SOURCE);
    expect(source).toContain("`Today, ${label}`");
    expect(source).toContain("`${label}, selected`");
  });
});

describe("③ les trois mots vivent dans les deux dictionnaires", () => {
  const dicos = Object.fromEntries(
    ["fr", "en"].map((l) => [l, JSON.parse(lire(resolve(SRC, `../messages/${l}/common.json`)))]),
  );

  it.each(CLES_DU_CALENDRIER)("%s", (cle) => {
    const [groupe, nom] = cle.split(".");
    for (const langue of ["fr", "en"]) {
      expect(typeof dicos[langue][groupe]?.[nom]).toBe("string");
      expect(dicos[langue][groupe][nom].length).toBeGreaterThan(2);
    }
  });

  it("et le français ne dit pas l'anglais — c'est tout l'objet du lot", () => {
    expect(dicos.fr.datePicker.today).toBe("Aujourd'hui");
    expect(dicos.fr.datePicker.today).not.toBe(dicos.en.datePicker.today);
    expect(dicos.fr.datePicker.week).not.toBe(dicos.en.datePicker.week);
  });

  /**
   * R54.1 — le gabarit porte son trou, **et c'est l'APPELANT qui le remplit**.
   * Le premier jet passait ce gabarit brut au module, qui faisait le `.replace` :
   * impossible, `next-intl` valide et formate à l'APPEL, donc `t("datePicker.week")`
   * sans son paramètre jette `FORMATTING_ERROR`. Le crash est arrivé jusqu'à la
   * page de recherche du site.
   */
  it("le gabarit de la semaine porte son trou, que l'appelant remplit", () => {
    for (const langue of ["fr", "en"]) {
      expect(dicos[langue].datePicker.week).toContain("{n}");
    }
  });
});

describe("④ la composition, et ses contre-essais", () => {
  const mots = {
    aujourdhui: "Aujourd'hui",
    selectionne: "sélectionné",
    // R54.1 — une FONCTION : `next-intl` interpole à l'appel, pas après.
    semaine: (n: number) => `Semaine ${n}`,
  };
  const e = etiquettesDuCalendrier(mots, fr);
  const quinzeDecembre = new Date(2026, 11, 15);

  it("un jour ordinaire n'est que sa date, dans la langue", () => {
    const nom = e.labelDayButton(quinzeDecembre, {});
    expect(nom).toContain("décembre");
    expect(nom).not.toContain("Aujourd'hui");
    expect(nom).not.toMatch(/Today/);
  });

  it("le jour même porte son préfixe, et en français", () => {
    expect(e.labelDayButton(quinzeDecembre, { today: true })).toMatch(/^Aujourd'hui, /);
  });

  it("le jour choisi porte son suffixe", () => {
    expect(e.labelDayButton(quinzeDecembre, { selected: true })).toMatch(/, sélectionné$/);
  });

  it("les deux ensemble, dans l'ordre de la bibliothèque", () => {
    const nom = e.labelDayButton(quinzeDecembre, { today: true, selected: true });
    expect(nom).toMatch(/^Aujourd'hui, .*, sélectionné$/);
  });

  it("la cellule de grille dit la MÊME chose que le bouton", () => {
    expect(e.labelGridcell(quinzeDecembre, { today: true })).toBe(
      e.labelDayButton(quinzeDecembre, { today: true }),
    );
  });

  it("le numéro de semaine remplit son trou", () => {
    expect(e.labelWeekNumber(51)).toBe("Semaine 51");
  });

  it("et en anglais, le format change AUSSI — la locale est bien transmise", () => {
    const anglais = etiquettesDuCalendrier(
      { aujourdhui: "Today", selectionne: "selected", semaine: (n: number) => `Week ${n}` },
      enUS,
    );
    expect(anglais.labelDayButton(quinzeDecembre, {})).toContain("December");
    expect(e.labelDayButton(quinzeDecembre, {})).toContain("décembre");
  });
});
