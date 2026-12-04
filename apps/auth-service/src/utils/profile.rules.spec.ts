/** profile.rules.spec.ts — D67 : une erreur par champ, une date de naissance plausible, une URL ImageKit vérifiée. */
import { isImageKitUrl, normalizeProfileUpdate, validateBirthDate } from "./profile.rules";

const now = new Date("2026-09-05T12:00:00.000Z");

describe("validateBirthDate", () => {
  it("passée et 16 ans au moins → ok ; futur, trop jeune, invalide, trop vieux → code", () => {
    expect(validateBirthDate("1990-05-20", now)).toBeNull();
    expect(validateBirthDate("2010-09-05", now)).toBeNull(); // 16 ans jour pour jour
    expect(validateBirthDate("2010-09-06", now)).toBe("TOO_YOUNG");
    expect(validateBirthDate("2027-01-01", now)).toBe("IN_THE_FUTURE");
    expect(validateBirthDate("2026-02-30", now)).toBe("INVALID_DATE");
    expect(validateBirthDate("1890-01-01", now)).toBe("INVALID_DATE");
  });
});

describe("normalizeProfileUpdate", () => {
  it("sépare User et CarrierPage, nettoie les noms, refuse la présentation sans page Voyageur", () => {
    const r = normalizeProfileUpdate({ firstName: "  Awa   Marie ", lastName: "Diop", displayName: "Awa D.", bio: "  Je voyage souvent.  ", birthDate: "1990-05-20", profilePublic: false, showCity: true }, { hasCarrierPage: true, now });
    expect(r.errors).toEqual({});
    expect(r.user).toMatchObject({ firstName: "Awa Marie", lastName: "Diop", profilePublic: false, showCity: true });
    expect((r.user.birthDate as Date).toISOString()).toBe("1990-05-20T00:00:00.000Z");
    expect(r.carrier).toEqual({ name: "Awa D.", bio: "Je voyage souvent." });
    const noPage = normalizeProfileUpdate({ displayName: "X", bio: "y" }, { hasCarrierPage: false, now });
    expect(noPage.errors).toEqual({ displayName: "NO_CARRIER_PAGE", bio: "NO_CARRIER_PAGE" });
    expect(noPage.carrier).toEqual({});
  });
  it("bio vide → null ; date null → effacée ; date trop jeune → erreur sans écriture", () => {
    expect(normalizeProfileUpdate({ bio: "   " }, { hasCarrierPage: true, now }).carrier).toEqual({ bio: null });
    expect(normalizeProfileUpdate({ birthDate: null }, { hasCarrierPage: false, now }).user).toEqual({ birthDate: null });
    const r = normalizeProfileUpdate({ birthDate: "2020-01-01" }, { hasCarrierPage: false, now });
    expect(r.errors.birthDate).toBe("TOO_YOUNG");
    expect(r.user).toEqual({});
  });
});

describe("isImageKitUrl (D42)", () => {
  it("n'accepte que notre endpoint, sans remontée de chemin", () => {
    expect(isImageKitUrl("https://ik.imagekit.io/yamba/avatars/a.jpg", "https://ik.imagekit.io/yamba")).toBe(true);
    expect(isImageKitUrl("https://ik.imagekit.io/yamba/avatars/a.jpg", "https://ik.imagekit.io/yamba/")).toBe(true);
    expect(isImageKitUrl("https://ik.imagekit.io/other/a.jpg", "https://ik.imagekit.io/yamba")).toBe(false);
    expect(isImageKitUrl("https://evil.example/x.jpg", "https://ik.imagekit.io/yamba")).toBe(false);
    expect(isImageKitUrl("https://ik.imagekit.io/yamba/../x.jpg", "https://ik.imagekit.io/yamba")).toBe(false);
    expect(isImageKitUrl("https://ik.imagekit.io/yamba/a.jpg", undefined)).toBe(false);
  });
});


describe("D178 — le lieu déclaré est un TOUT", () => {
  const ctx = { hasCarrierPage: false, now: new Date("2026-12-04T10:00:00.000Z") };

  it("un pays et une ville sont écrits ensemble, le code en MAJUSCULES", () => {
    const r = normalizeProfileUpdate(
      { countryCode: "cg", country: "Congo-Brazzaville", city: "Pointe-Noire", cityPlaceId: "abc" },
      ctx
    );
    expect(r.errors).toEqual({});
    expect(r.user).toMatchObject({
      countryCode: "CG",
      country: "Congo-Brazzaville",
      city: "Pointe-Noire",
      cityPlaceId: "abc",
    });
  });

  it("une ville SANS pays est refusée, et le refus porte sur le pays", () => {
    /**
     * *Une ville sans son code pays ne se retraduit pas pour le lecteur* (règle
     * D131 : le code est la source, le texte stocké n'est qu'un repli dans la
     * langue de celui qui a saisi).
     */
    const r = normalizeProfileUpdate({ city: "Pointe-Noire" }, ctx);
    expect(r.errors.countryCode).toBe("COUNTRY_REQUIRED");
    expect(r.user).toEqual({});
  });

  it("un pays SANS ville est refusé : c'est un état qu'aucun écran ne peut montrer", () => {
    const r = normalizeProfileUpdate({ countryCode: "FR", country: "France" }, ctx);
    expect(r.errors.city).toBe("CITY_REQUIRED");
    expect(r.user).toEqual({});
  });

  it("`countryCode: null` efface le lieu ENTIER, et c'est le seul geste d'effacement", () => {
    const r = normalizeProfileUpdate({ countryCode: null }, ctx);
    expect(r.errors).toEqual({});
    expect(r.user).toEqual({ countryCode: null, country: null, city: null, cityPlaceId: null });
  });

  it("ne rien envoyer ne touche à RIEN — pas même pour effacer", () => {
    // Le piège inverse : un formulaire qui n'affiche pas le lieu ne doit pas
    // l'effacer en enregistrant autre chose.
    const r = normalizeProfileUpdate({ firstName: "Enrique" }, ctx);
    expect(r.user).not.toHaveProperty("city");
    expect(r.user).not.toHaveProperty("countryCode");
  });

  it("le nom du pays est un REPLI : son absence ne refuse pas", () => {
    // `countryName(code, locale)` sait retraduire ; le texte stocké ne sert
    // qu'en dernier recours.
    const r = normalizeProfileUpdate({ countryCode: "PT", city: "Lisboa" }, ctx);
    expect(r.errors).toEqual({});
    expect(r.user).toMatchObject({ countryCode: "PT", city: "Lisboa", country: null });
  });

  it("les espaces de bord ne créent pas une ville", () => {
    const r = normalizeProfileUpdate({ countryCode: "FR", city: "   " }, ctx);
    expect(r.errors.city).toBe("CITY_REQUIRED");
  });

  it("et le lieu ne se mélange pas aux autres champs du même envoi", () => {
    const r = normalizeProfileUpdate(
      { firstName: "enrique", countryCode: "fr", city: "Paris", showCity: true },
      ctx
    );
    expect(r.user).toMatchObject({
      firstName: "Enrique",
      countryCode: "FR",
      city: "Paris",
      showCity: true,
    });
  });
});
