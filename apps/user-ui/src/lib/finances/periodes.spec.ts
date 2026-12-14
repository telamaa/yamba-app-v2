import {
  TOUTES_LES_PERIODES,
  anneeDe,
  estUneAnnee,
  libelleDeLaPeriode,
  periodesAProposer,
} from "./periodes";

/**
 * periodes.spec.ts — ce que le sélecteur de Finances propose (R42 / D328)
 * =======================================================================
 * Le serveur sert les **mois** qui contiennent au moins une ligne ; ce module en
 * déduit la rangée. *Le sélecteur ne propose que des périodes qui ont quelque
 * chose à montrer*, donc une liste vide est impossible — c'est le piège nommé
 * dans la demande qui disparaît.
 */

describe("la rangée du sélecteur", () => {
  it("commence par « tout », puis chaque année suivie de SES mois", () => {
    expect(periodesAProposer(["2026-07", "2026-05", "2025-12"])).toEqual([
      TOUTES_LES_PERIODES,
      "2026",
      "2026-07",
      "2026-05",
      "2025",
      "2025-12",
    ]);
  });

  /**
   * **L'ordre hiérarchique est la moitié de la lisibilité.** Trier à plat
   * mélangerait `2026` et `2025` entre des mois, et la rangée deviendrait
   * illisible — une année apparaîtrait après des mois d'une autre.
   */
  it("l'entrée reçue dans le désordre ressort hiérarchisée", () => {
    expect(periodesAProposer(["2025-12", "2026-05", "2026-07"])).toEqual([
      TOUTES_LES_PERIODES,
      "2026",
      "2026-07",
      "2026-05",
      "2025",
      "2025-12",
    ]);
  });

  it("une année n'apparaît qu'UNE fois, quels que soient ses mois", () => {
    const sortie = periodesAProposer(["2026-01", "2026-02", "2026-03"]);
    expect(sortie.filter((p) => p === "2026")).toHaveLength(1);
  });

  it("les doublons du serveur ne doublent pas la rangée", () => {
    expect(periodesAProposer(["2026-07", "2026-07"])).toEqual([TOUTES_LES_PERIODES, "2026", "2026-07"]);
  });

  /**
   * *Ce qu'on ne sait pas lire, on ne l'affiche pas* — et on ne le devine pas
   * non plus. Une application déjà installée doit survivre à une valeur que le
   * serveur n'a pas encore cessé d'envoyer.
   */
  it.each([["2026"], ["2026-13"], ["2026-00"], ["26-07"], ["2026-7"], [""], ["juillet"]])(
    "écarte sans bruit l'entrée illisible %s",
    (mauvais) => {
      expect(periodesAProposer([mauvais])).toEqual([TOUTES_LES_PERIODES]);
    }
  );

  it("aucun mois : la rangée se réduit à « tout », donc elle ne s'affiche pas", () => {
    // L'écran ne monte la rangée qu'au-delà d'un choix : *une porte qui ne mène
    // qu'à l'endroit où l'on est déjà n'est pas une porte.*
    expect(periodesAProposer([])).toEqual([TOUTES_LES_PERIODES]);
    expect(periodesAProposer([]).length).toBe(1);
  });
});

describe("reconnaître une granularité", () => {
  it("une année a quatre chiffres, un mois en a sept", () => {
    expect(estUneAnnee("2026")).toBe(true);
    expect(estUneAnnee("2026-07")).toBe(false);
    expect(estUneAnnee(TOUTES_LES_PERIODES)).toBe(false);
  });

  it("l'année d'une période est son préfixe", () => {
    expect(anneeDe("2026-07")).toBe("2026");
    expect(anneeDe("2026")).toBe("2026");
  });
});

describe("le libellé est dans la langue du lecteur (D108)", () => {
  it("« tout » reçoit le mot traduit, jamais une chaîne vide", () => {
    expect(libelleDeLaPeriode(TOUTES_LES_PERIODES, "fr", "Tout")).toBe("Tout");
    expect(libelleDeLaPeriode(TOUTES_LES_PERIODES, "en", "All")).toBe("All");
  });

  it("une année s'écrit telle quelle — un millésime n'est pas un nombre à séparer", () => {
    // Sans cette branche, `Intl` écrirait « 2 026 » en français.
    expect(libelleDeLaPeriode("2026", "fr", "Tout")).toBe("2026");
    expect(libelleDeLaPeriode("2026", "en", "All")).toBe("2026");
  });

  it("un mois se nomme dans la langue, et porte son année", () => {
    const fr = libelleDeLaPeriode("2026-07", "fr-FR", "Tout");
    const en = libelleDeLaPeriode("2026-07", "en-GB", "All");
    expect(fr.toLowerCase()).toContain("juil");
    expect(en.toLowerCase()).toContain("jul");
    expect(fr).toContain("2026");
    expect(en).toContain("2026");
    expect(fr).not.toBe(en);
  });

  /**
   * **LA GARDE QUI COMPTE.** `Intl` reçoit le 1ᵉʳ du mois **à midi UTC** : à
   * minuit, un fuseau négatif ferait basculer la date au mois précédent, et le
   * sélecteur afficherait « juin » pour `2026-07`. Les douze mois sont vérifiés,
   * parce que *un bug de bascule ne se montre qu'à une frontière.*
   */
  it.each([
    ["2026-01", "janv"],
    ["2026-02", "févr"],
    ["2026-03", "mars"],
    ["2026-04", "avr"],
    ["2026-05", "mai"],
    ["2026-06", "juin"],
    ["2026-07", "juil"],
    ["2026-08", "août"],
    ["2026-09", "sept"],
    ["2026-10", "oct"],
    ["2026-11", "nov"],
    ["2026-12", "déc"],
  ])("%s ne bascule pas de mois", (periode, attendu) => {
    expect(libelleDeLaPeriode(periode, "fr-FR", "Tout").toLowerCase()).toContain(attendu);
    expect(libelleDeLaPeriode(periode, "fr-FR", "Tout")).toContain("2026");
  });
});
