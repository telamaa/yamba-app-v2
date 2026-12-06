/**
 * places.rules.spec.ts — la projection de la réponse Google (A211).
 */
import { mapGoogleDetails, mapGoogleSuggestions, placeDetailsCacheKey, placesCacheKey, TYPES_DE_LIEUX } from "./places.rules";

describe("mapGoogleSuggestions", () => {
  it("garde la ville et son contexte depuis structuredFormat", () => {
    expect(
      mapGoogleSuggestions({
        suggestions: [
          {
            placePrediction: {
              structuredFormat: {
                mainText: { text: "Paris" },
                secondaryText: { text: "France" },
              },
            },
          },
        ],
      })
      // D111 ter — la projection porte aussi l'identifiant du lieu, vide
      // quand Google n'en donne pas.
    ).toEqual([{ main: "Paris", secondary: "France", placeId: "" }]);
  });

  it("retombe sur `text` quand Google n'a pas structuré la prédiction", () => {
    expect(
      mapGoogleSuggestions({ suggestions: [{ placePrediction: { text: { text: "Brazzaville" } } }] })
    ).toEqual([{ main: "Brazzaville", secondary: "", placeId: "" }]);
  });

  it("jette les propositions sans nom plutôt que d'afficher une ligne vide", () => {
    expect(mapGoogleSuggestions({ suggestions: [{ placePrediction: {} }, {}] })).toEqual([]);
  });

  it("plafonne à huit, comme le site", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      placePrediction: { structuredFormat: { mainText: { text: `Ville ${i}` } } },
    }));
    expect(mapGoogleSuggestions({ suggestions: many })).toHaveLength(8);
  });

  it("supporte une réponse vide ou sans le champ `suggestions`", () => {
    expect(mapGoogleSuggestions({})).toEqual([]);
    expect(mapGoogleSuggestions({ suggestions: [] })).toEqual([]);
  });
});

describe("placesCacheKey", () => {
  it("une même frappe, à la casse et aux espaces près, n'est qu'une seule clé", () => {
    expect(placesCacheKey("  Paris ", "fr")).toBe(placesCacheKey("paris", "fr"));
  });

  it("sépare les langues : la réponse de Google en dépend", () => {
    expect(placesCacheKey("paris", "fr")).not.toBe(placesCacheKey("paris", "en"));
  });
});

/* ── Détail d'un lieu (D111 ter) ──────────────────────────────────────── */

describe("l'identifiant du lieu voyage avec la proposition", () => {
  it("il est repris tel quel", () => {
    const projection = mapGoogleSuggestions({
      suggestions: [
        {
          placePrediction: {
            placeId: "ChIJD7fiBh9u5kcRYJSMaMOCCwQ",
            structuredFormat: { mainText: { text: "Paris" }, secondaryText: { text: "France" } },
          },
        },
      ],
    });
    expect(projection[0].placeId).toBe("ChIJD7fiBh9u5kcRYJSMaMOCCwQ");
  });

  it("absent chez Google, il vaut la chaîne VIDE — jamais `undefined`", () => {
    // Le client lit « pas de détail disponible » ; un `undefined` traverserait
    // le contrat strict et casserait la réponse entière.
    const projection = mapGoogleSuggestions({
      suggestions: [{ placePrediction: { text: { text: "Paris" } } }],
    });
    expect(projection[0].placeId).toBe("");
  });
});

describe("le détail d'un lieu", () => {
  const paris = {
    location: { latitude: 48.8566, longitude: 2.3522 },
    displayName: { text: "Paris" },
    addressComponents: [
      { longText: "Paris", shortText: "Paris", types: ["locality", "political"] },
      { longText: "France", shortText: "FR", types: ["country", "political"] },
    ],
  };

  it("rend la ville, le pays, son code et les coordonnées", () => {
    expect(mapGoogleDetails(paris)).toEqual({
      city: "Paris",
      country: "France",
      countryCode: "FR",
      lat: 48.8566,
      lng: 2.3522,
      // D233 (3d) — une VILLE n'a pas d'adresse formatée : `null`, jamais une
      // chaîne vide. *Un champ absent se rend `null`, il ne se devine pas.*
      formattedAddress: null,
    });
  });

  it("D233 — un LIEU D'ÉCHANGE rend son adresse formatée", () => {
    expect(
      mapGoogleDetails({
        ...paris,
        displayName: { text: "Gare de Lyon" },
        formattedAddress: "  20 bd Diderot, 75012 Paris, France  ",
      }).formattedAddress
    ).toBe("20 bd Diderot, 75012 Paris, France");
  });

  it("D233 — une adresse VIDE ou absente rend `null`, pas une chaîne vide", () => {
    // Une chaîne vide s'affiche comme une ligne blanche sous le nom du lieu :
    // *ce qui n'existe pas rend `null`, pour que l'écran puisse se taire.*
    for (const brut of [undefined, "", "   "]) {
      expect(mapGoogleDetails({ ...paris, formattedAddress: brut }).formattedAddress).toBeNull();
    }
  });

  it("une proposition d'AÉROPORT n'a pas toujours de `locality` : le nom affiché prend le relais", () => {
    const roissy = {
      location: { latitude: 49.0097, longitude: 2.5479 },
      displayName: { text: "Aéroport de Paris-Charles-de-Gaulle" },
      addressComponents: [{ longText: "France", shortText: "FR", types: ["country"] }],
    };
    expect(mapGoogleDetails(roissy).city).toBe("Aéroport de Paris-Charles-de-Gaulle");
    expect(mapGoogleDetails(roissy).countryCode).toBe("FR");
  });

  it("le code pays est mis en MAJUSCULES, et refusé s'il ne fait pas deux lettres", () => {
    // Il voyage ensuite jusqu'à une table de zones : un « fr » minuscule y
    // tomberait dans le repli sans que rien ne le dise.
    const minuscule = { addressComponents: [{ shortText: "fr", longText: "France", types: ["country"] }] };
    expect(mapGoogleDetails(minuscule).countryCode).toBe("FR");

    const bizarre = { addressComponents: [{ shortText: "FRA", longText: "France", types: ["country"] }] };
    expect(mapGoogleDetails(bizarre).countryCode).toBeNull();
  });

  it("une coordonnée absente ou non finie devient `null`, jamais `NaN`", () => {
    // `NaN` traverse toutes les comparaisons sans en déclencher une seule :
    // une distance calculée dessus rend `NaN` et la fourchette suit.
    expect(mapGoogleDetails({}).lat).toBeNull();
    expect(mapGoogleDetails({ location: { latitude: Number.NaN, longitude: 2 } }).lat).toBeNull();
    expect(mapGoogleDetails({ location: { latitude: Number.NaN, longitude: 2 } }).lng).toBe(2);
  });

  it("sans composant pays, le pays et son code sont NULS — on n'invente pas", () => {
    const details = mapGoogleDetails({ displayName: { text: "Quelque part" } });
    expect(details.country).toBeNull();
    expect(details.countryCode).toBeNull();
    expect(details.city).toBe("Quelque part");
  });
});

describe("la clé de cache d'un détail", () => {
  it("inclut la LANGUE : la ville et le pays en dépendent", () => {
    expect(placeDetailsCacheKey("abc", "fr")).not.toBe(placeDetailsCacheKey("abc", "en"));
  });

  it("n'inclut PAS le jeton de session — deux sessions partagent la réponse", () => {
    // Google facture la session, pas la lecture : un cache par session ne
    // servirait personne.
    expect(placeDetailsCacheKey("abc", "fr")).toBe("places:det:fr:abc");
  });

  it("ignore les espaces de bord de l'identifiant", () => {
    expect(placeDetailsCacheKey("  abc  ", "fr")).toBe(placeDetailsCacheKey("abc", "fr"));
  });
});


describe("D178 — les FILTRES entrent dans la clé de cache, et c'est le sujet", () => {
  /**
   * **LE DÉFAUT A ÉTÉ NOMMÉ AVANT D'EXISTER.** La clé valait
   * `places:ac:${langue}:${saisie}`. Lui ajouter un filtre de pays sans
   * l'ajouter ICI ferait servir à un membre les propositions filtrées d'un
   * autre : un Expéditeur à Brazzaville tapant « Pointe » recevrait les villes
   * de France parce qu'un autre membre a tapé la même chose une minute plus tôt.
   *
   * *Un cache dont la clé ignore un paramètre de la requête n'est pas un cache,
   * c'est un mélange* — et il serait indétectable à la relecture du code qui
   * ajoute le filtre, puisque ce code-là est juste.
   */
  it("deux pays différents ne partagent JAMAIS une entrée", () => {
    expect(placesCacheKey("pointe", "fr", { pays: "CG" })).not.toBe(
      placesCacheKey("pointe", "fr", { pays: "FR" })
    );
  });

  it("et « pas de pays » n'est pas la même chose qu'un pays", () => {
    // Le monde entier et la France ne rendent pas la même liste : les
    // confondre servirait la liste mondiale à un champ filtré.
    expect(placesCacheKey("pointe", "fr")).not.toBe(placesCacheKey("pointe", "fr", { pays: "FR" }));
  });

  it("deux genres de lieux ne partagent pas une entrée non plus", () => {
    // `villes` exclut les aéroports : servir la liste de l'un à l'autre
    // proposerait « Roissy-CDG » comme lieu de vie.
    expect(placesCacheKey("paris", "fr", { genre: "villes" })).not.toBe(
      placesCacheKey("paris", "fr", { genre: "villesEtAeroports" })
    );
    expect(placesCacheKey("france", "fr", { genre: "pays" })).not.toBe(
      placesCacheKey("france", "fr", { genre: "villes" })
    );
  });

  it("le pays est normalisé : « fr », « FR » et «  fr  » sont un seul filtre", () => {
    const attendu = placesCacheKey("paris", "fr", { pays: "FR" });
    expect(placesCacheKey("paris", "fr", { pays: "fr" })).toBe(attendu);
    expect(placesCacheKey("paris", "fr", { pays: "  fr  " })).toBe(attendu);
  });

  it("l'absence de filtres rend la MÊME clé qu'un appel sans argument", () => {
    // Le défaut par défaut : la recherche de trajets ne change pas de clé.
    expect(placesCacheKey("paris", "fr")).toBe(
      placesCacheKey("paris", "fr", { genre: "villesEtAeroports", pays: null })
    );
  });
});

describe("D178 — les types de lieux, vérifiés dans la doc officielle", () => {
  it("un lieu de VIE n'est jamais un aéroport", () => {
    expect(TYPES_DE_LIEUX.villes).not.toContain("airport");
    expect(TYPES_DE_LIEUX.villes).toEqual(["locality"]);
  });

  it("la recherche de trajets garde ses aéroports — on part d'un terminal", () => {
    expect(TYPES_DE_LIEUX.villesEtAeroports).toEqual(["locality", "airport"]);
  });

  it("le pays emploie le type `country` et PAS la collection `(regions)`", () => {
    /**
     * Doc des types de lieux, consultée le 04/12/2026 : `country` est en
     * table A, et une collection *« can't be specified with any other type
     * values »* — `(regions)` ramènerait en plus les quartiers et les codes
     * postaux.
     */
    expect(TYPES_DE_LIEUX.pays).toEqual(["country"]);
    for (const types of Object.values(TYPES_DE_LIEUX)) {
      for (const t of types) expect(t).not.toMatch(/^\(/);
    }
  });
});
