/**
 * completer-les-codes-pays.spec.ts — le serveur remplit, le client n'a plus à bien faire (D140 1A).
 * ====================================================================================================
 * Ce que ces fiches tiennent :
 *   ① un code présent n'est jamais écrasé — il est la source ;
 *   ② un nom seul produit le code : c'est la moitié du défaut mesuré (17
 *     trajets sur 45 n'avaient que le nom) ;
 *   ③ un côté ABSENT du patch n'est pas réveillé — règle des mises à jour
 *     partielles : on ne touche pas ce que l'appelant n'a pas nommé ;
 *   ④ un nom inconnu ne fabrique rien : la porte de publication tranchera.
 */
import { completerLesCodesPays } from "./trip.schema";

describe("D140 ① — un code présent gagne", () => {
  it("il n'est pas écrasé par le nom", () => {
    const sortie = completerLesCodesPays({ originCountryCode: "FR", originCountry: "Canada" });
    expect(sortie.originCountryCode).toBe("FR");
  });

  it("et il est normalisé (casse, espaces)", () => {
    expect(completerLesCodesPays({ originCountryCode: " fr " }).originCountryCode).toBe("FR");
  });
});

describe("D140 ② — un nom seul produit le code", () => {
  it("les deux côtés, indépendamment", () => {
    const sortie = completerLesCodesPays({
      originCountry: "République du Congo",
      destinationCountry: "Côte d'Ivoire",
    });
    expect(sortie.originCountryCode).toBe("CG");
    expect(sortie.destinationCountryCode).toBe("CI");
  });

  it("un côté complet et l'autre pas : seul le manquant est rempli", () => {
    const sortie = completerLesCodesPays({
      originCountryCode: "FR",
      destinationCountry: "Canada",
    });
    expect(sortie.originCountryCode).toBe("FR");
    expect(sortie.destinationCountryCode).toBe("CA");
  });
});

describe("D140 ③ — un côté absent du patch n'est pas réveillé", () => {
  it("aucune clé n'apparaît pour un côté que l'appelant n'a pas nommé", () => {
    // Sinon une mise à jour du seul prix écrirait un pays, et l'écriture
    // partielle cesserait d'être partielle.
    const sortie = completerLesCodesPays({ pricePerKgCents: 1200 });
    expect(sortie).not.toHaveProperty("originCountryCode");
    expect(sortie).not.toHaveProperty("destinationCountryCode");
  });

  it("l'entrée n'est pas mutée : on rend une copie", () => {
    const entree = { originCountry: "France" };
    const sortie = completerLesCodesPays(entree);
    expect(entree).not.toHaveProperty("originCountryCode");
    expect(sortie.originCountryCode).toBe("FR");
  });
});

describe("D140 ④ — un nom inconnu ne fabrique rien", () => {
  it("pas de code inventé", () => {
    const sortie = completerLesCodesPays({ originCountry: "Atlantide" });
    expect(sortie.originCountryCode).toBeUndefined();
  });

  it("un code null explicite reste null quand le nom ne dit rien", () => {
    const sortie = completerLesCodesPays({ originCountryCode: null, originCountry: null });
    expect(sortie.originCountryCode).toBeNull();
  });
});
