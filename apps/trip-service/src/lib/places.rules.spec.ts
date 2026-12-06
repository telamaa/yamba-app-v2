import { readFileSync } from "node:fs";
import { resolve } from "node:path";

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
      // D239 — et rien d'inventé pour une ville : ni rue, ni code postal, ni
      // région. `toEqual` sur l'objet ENTIER est le sujet de cette fiche : il
      // rougit si un champ apparaît sans décision, ce qui est exactement ce
      // qu'on veut d'une projection servie à un client.
      streetLine1: null,
      postalCode: null,
      region: null,
      regionCode: null,
    });
  });

  describe("D239 — l'adresse STRUCTURÉE, depuis des composants déjà demandés", () => {
    /** Une vraie réponse de lieu d'échange, composants compris. */
    const gareDeLyon = {
      location: { latitude: 48.8443, longitude: 2.3744 },
      displayName: { text: "Gare de Lyon" },
      formattedAddress: "20 bd Diderot, 75012 Paris, France",
      addressComponents: [
        { longText: "20", shortText: "20", types: ["street_number"] },
        { longText: "Boulevard Diderot", shortText: "Bd Diderot", types: ["route"] },
        { longText: "Paris", shortText: "Paris", types: ["locality", "political"] },
        { longText: "75012", shortText: "75012", types: ["postal_code"] },
        {
          longText: "Île-de-France",
          shortText: "IDF",
          types: ["administrative_area_level_1", "political"],
        },
        { longText: "France", shortText: "FR", types: ["country", "political"] },
      ],
    };

    it("le numéro précède la rue", () => {
      expect(mapGoogleDetails(gareDeLyon).streetLine1).toBe("20 Boulevard Diderot");
    });

    it("la RUE SEULE suffit — « 20 » tout seul n'est pas une adresse", () => {
      const sansNumero = {
        ...gareDeLyon,
        addressComponents: gareDeLyon.addressComponents.filter(
          (c) => !c.types.includes("street_number")
        ),
      };
      expect(mapGoogleDetails(sansNumero).streetLine1).toBe("Boulevard Diderot");

      const sansRue = {
        ...gareDeLyon,
        addressComponents: gareDeLyon.addressComponents.filter((c) => !c.types.includes("route")),
      };
      expect(mapGoogleDetails(sansRue).streetLine1).toBeNull();
    });

    it("le code postal et la région en toutes lettres", () => {
      expect(mapGoogleDetails(gareDeLyon).postalCode).toBe("75012");
      expect(mapGoogleDetails(gareDeLyon).region).toBe("Île-de-France");
    });

    it("le code région est PRÉFIXÉ du pays, et seulement s'il ne l'est pas déjà", () => {
      expect(mapGoogleDetails(gareDeLyon).regionCode).toBe("FR-IDF");
      const dejaPrefixe = {
        ...gareDeLyon,
        addressComponents: gareDeLyon.addressComponents.map((c) =>
          c.types.includes("administrative_area_level_1") ? { ...c, shortText: "fr-idf" } : c
        ),
      };
      expect(mapGoogleDetails(dejaPrefixe).regionCode).toBe("FR-IDF");
    });

    it("SANS code pays, aucun code région — « -IDF » a l'air d'un code et n'en est pas un", () => {
      const sansPays = {
        ...gareDeLyon,
        addressComponents: gareDeLyon.addressComponents.filter(
          (c) => !c.types.includes("country")
        ),
      };
      expect(mapGoogleDetails(sansPays).regionCode).toBeNull();
      expect(mapGoogleDetails(sansPays).region).toBe("Île-de-France");
    });

    it("un composant VIDE ou absent rend `null`, jamais une chaîne vide", () => {
      // Une chaîne vide remplit un champ de formulaire d'un espace invisible,
      // et fait croire à une saisie.
      const vides = {
        addressComponents: [
          { longText: "   ", shortText: "", types: ["route"] },
          { longText: "", shortText: "", types: ["postal_code"] },
        ],
      };
      const projete = mapGoogleDetails(vides);
      expect(projete.streetLine1).toBeNull();
      expect(projete.postalCode).toBeNull();
      expect(projete.region).toBeNull();
      expect(projete.regionCode).toBeNull();
    });

    it("LA VILLE A TROIS REPLIS, et chacun a sa raison", () => {
      // Le relais lisait `locality` puis le nom affiché ; le site lisait
      // `locality` puis `administrative_area_level_2`. Deux fronts, deux villes
      // possibles pour le même lieu — on garde les deux replis.
      const commune = {
        displayName: { text: "Un point d'intérêt" },
        addressComponents: [
          { longText: "Montreuil", shortText: "Montreuil", types: ["administrative_area_level_2"] },
        ],
      };
      expect(mapGoogleDetails(commune).city).toBe("Montreuil");
      expect(mapGoogleDetails(gareDeLyon).city).toBe("Paris");
    });

    it("AUCUN CHAMP N'A ÉTÉ AJOUTÉ AU MASQUE GOOGLE — c'est tout l'intérêt du lot", () => {
      /**
       * `addressComponents` y figurait depuis A211 : ces composants
       * traversaient le réseau à chaque appel et étaient abandonnés au mapping.
       * *C'est le défaut de D102 un étage plus bas.*
       *
       * La fiche lit le service sur le disque : si quelqu'un ajoute un champ
       * au masque, il doit le justifier au TARIF, et cette ligne le lui
       * rappellera.
       */
      const service = readFileSync(resolve(__dirname, "../services/places.service.ts"), "utf8");
      expect(service).toMatch(
        /DETAILS_FIELD_MASK = "location,displayName,addressComponents,formattedAddress"/
      );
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
