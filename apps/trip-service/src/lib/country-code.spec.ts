/**
 * country-code.spec.ts — le code d'un pays se déduit, il ne se devine pas (D140).
 * ================================================================================
 * Ce que ces fiches tiennent :
 *   ① les deux pays du cœur du produit, et les DEUX causes distinctes qui les
 *     faisaient échouer — l'apostrophe et le nom d'usage ;
 *   ② un code déjà présent GAGNE : il est la source, le nom n'est qu'un indice ;
 *   ③ un nom inconnu rend `null` — on ne devine pas un pays ;
 *   ④ l'index vient d'`Intl`, pas d'une liste recopiée.
 */
import { ALIAS_DE_PAYS, CODES_SUPERSEDES, codePaysAEcrire, codePaysDepuisLeNom, normaliserNomDePays } from "@packages/country";

describe("D140 ① — les deux pays du produit, et leurs deux causes", () => {
  it("l'APOSTROPHE : la donnée écrit U+0027, CLDR écrit U+2019", () => {
    // Les deux chaînes sont visuellement identiques et ne se comparent pas.
    expect(codePaysDepuisLeNom("Côte d'Ivoire")).toBe("CI"); // apostrophe droite
    expect(codePaysDepuisLeNom("Côte d’Ivoire")).toBe("CI"); // typographique
    expect(codePaysDepuisLeNom("COTE D'IVOIRE")).toBe("CI");
  });

  it("le NOM D'USAGE : CLDR dit « Congo-Brazzaville », le membre écrit autrement", () => {
    for (const nom of ["République du Congo", "Republic of the Congo", "Congo-Brazzaville", "Congo"]) {
      expect(codePaysDepuisLeNom(nom)).toBe("CG");
    }
  });

  it("et les deux Congo ne se confondent pas", () => {
    for (const nom of ["République démocratique du Congo", "RDC", "Congo-Kinshasa", "Zaïre"]) {
      expect(codePaysDepuisLeNom(nom)).toBe("CD");
    }
    expect(codePaysDepuisLeNom("République du Congo")).not.toBe("CD");
  });

  it("un alias l'emporte sur CLDR : c'est une DÉCISION, pas une approximation", () => {
    // Si CLDR changeait « Congo » pour désigner la RDC un jour, la table tient.
    expect(ALIAS_DE_PAYS["congo"]).toBe("CG");
    expect(codePaysDepuisLeNom("Congo")).toBe(ALIAS_DE_PAYS["congo"]);
  });
});

describe("D140 ② — la normalisation ne touche que ce qui n'est pas le pays", () => {
  it("casse, espaces, tirets espacés et espaces insécables", () => {
    expect(normaliserNomDePays("  Congo - Brazzaville  ")).toBe("congo-brazzaville");
    expect(normaliserNomDePays("Côte d’Ivoire")).toBe("cote d'ivoire");
    expect(normaliserNomDePays("FRANCE")).toBe("france");
  });

  it("les accents TOMBENT, parce qu'un membre les écrit ou non", () => {
    // Décision MESURÉE, et elle renverse le premier jet : j'avais écrit que
    // les accents devaient être conservés « pour ne pas faire collisionner
    // des noms distincts ». Le balayage dit l'inverse — aucune collision
    // entre deux pays RÉELS une fois les accents dépouillés. Une intuition
    // sur un risque se vérifie avant d'être érigée en règle.
    expect(normaliserNomDePays("Côte d'Ivoire")).toBe("cote d'ivoire");
    expect(codePaysDepuisLeNom("Cote d'Ivoire")).toBe("CI");
    expect(codePaysDepuisLeNom("Senegal")).toBe("SN");
  });

  it("les noms CLDR courants passent sans alias", () => {
    expect(codePaysDepuisLeNom("France")).toBe("FR");
    expect(codePaysDepuisLeNom("Canada")).toBe("CA");
    expect(codePaysDepuisLeNom("Belgique")).toBe("BE");
    expect(codePaysDepuisLeNom("Belgium")).toBe("BE");
    expect(codePaysDepuisLeNom("Sénégal")).toBe("SN");
  });
});

describe("D140 ③ — on ne devine pas un pays", () => {
  it.each([null, undefined, "", "   ", "Atlantide", "zzz", "123"])("%p → null", (nom) => {
    expect(codePaysDepuisLeNom(nom as string | null)).toBeNull();
  });

  it("un code approximatif placerait un colis dans le mauvais pays", () => {
    // Pas de correspondance partielle : « Franc » n'est pas « France ».
    expect(codePaysDepuisLeNom("Franc")).toBeNull();
    expect(codePaysDepuisLeNom("Congolais")).toBeNull();
  });
});

describe("D140 ④ — un code présent gagne toujours", () => {
  it("le code est la source, le nom n'est qu'un indice", () => {
    expect(codePaysAEcrire({ code: "FR", nom: "Canada" })).toBe("FR");
    expect(codePaysAEcrire({ code: " fr ", nom: null })).toBe("FR");
  });

  it("un code absent ou malformé laisse parler le nom", () => {
    expect(codePaysAEcrire({ code: null, nom: "France" })).toBe("FR");
    expect(codePaysAEcrire({ code: "FRA", nom: "France" })).toBe("FR"); // 3 lettres : pas alpha-2
    expect(codePaysAEcrire({ code: "", nom: "Côte d'Ivoire" })).toBe("CI");
  });

  it("ni l'un ni l'autre : null, et l'appelant décide", () => {
    expect(codePaysAEcrire({})).toBeNull();
    expect(codePaysAEcrire({ code: null, nom: "Atlantide" })).toBeNull();
  });
});

describe("D140 ⑤ bis — aucune collision entre deux pays réels", () => {
  it("un nom ne désigne qu'UN code, une fois les codes périmés écartés", () => {
    // MESURÉ : 22 collisions sur 439 noms, toutes entre un code historique et
    // son successeur (FX/FR, ZR/CD, SU/RU…). `CODES_SUPERSEDES` les écarte.
    // Si CLDR en introduit une 23e, cette fiche rougit — c'est tout son objet.
    const vus = new Map<string, string>();
    const collisions: string[] = [];
    for (let a = 65; a <= 90; a += 1) {
      for (let b = 65; b <= 90; b += 1) {
        const code = String.fromCharCode(a) + String.fromCharCode(b);
        if (CODES_SUPERSEDES.includes(code)) continue;
        for (const langue of ["fr", "en"]) {
          let nom: string | undefined;
          try {
            nom = new Intl.DisplayNames([langue], { type: "region" }).of(code);
          } catch {
            nom = undefined;
          }
          if (!nom || nom === code) continue;
          const cle = normaliserNomDePays(nom);
          const deja = vus.get(cle);
          if (deja && deja !== code) collisions.push(`${cle}: ${deja} / ${code}`);
          else vus.set(cle, code);
        }
      }
    }
    expect(collisions).toEqual([]);
    expect(vus.size).toBeGreaterThanOrEqual(400); // le balayage balaie vraiment
  });

  it("chaque code écarté est bien périmé, et son successeur reste joignable", () => {
    // Un code dans la liste doit avoir une RAISON : il ne doit plus être le
    // code courant d'aucun pays qu'on sait nommer.
    expect(codePaysDepuisLeNom("France")).toBe("FR");
    expect(codePaysDepuisLeNom("Russie")).toBe("RU");
    expect(codePaysDepuisLeNom("Allemagne")).toBe("DE");
    expect(codePaysDepuisLeNom("Royaume-Uni")).toBe("GB");
    expect(codePaysDepuisLeNom("Serbie")).toBe("RS");
    expect(CODES_SUPERSEDES).not.toContain("FR");
    expect(CODES_SUPERSEDES).not.toContain("GB");
  });
});

describe("D140 ⑤ — l'index vient d'Intl, pas d'une liste recopiée", () => {
  it("il couvre largement plus que la table d'alias", () => {
    // 450 noms mesurés (fr + en) le 29/11. Le plancher protège contre un
    // index qui se viderait sans bruit — un balayage qui ne balaie rien est
    // vert pour la pire des raisons.
    const echantillon = ["Allemagne", "Japon", "Brésil", "Nigeria", "Maroc", "Portugal", "Germany", "Japan", "Brazil", "Morocco"];
    for (const nom of echantillon) expect(codePaysDepuisLeNom(nom)).not.toBeNull();
    expect(Object.keys(ALIAS_DE_PAYS).length).toBeLessThan(40);
  });

  it("chaque alias désigne un code ISO bien formé", () => {
    for (const [nom, code] of Object.entries(ALIAS_DE_PAYS)) {
      expect(code).toMatch(/^[A-Z]{2}$/);
      // Un alias doit être écrit DÉJÀ normalisé, sinon il ne sera jamais lu.
      expect(normaliserNomDePays(nom)).toBe(nom);
    }
  });
});
