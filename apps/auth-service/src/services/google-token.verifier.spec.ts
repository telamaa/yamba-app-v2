/**
 * google-token.verifier.spec.ts — une audience par plateforme (D144).
 * ===================================================================
 * Google exige un identifiant client PAR PLATEFORME et l'`aud` du jeton est celui qui
 * l'a demandé. Avec une seule audience attendue, tout jeton venant du téléphone serait
 * refusé — et refusé en `GOOGLE_TOKEN_INVALID`, c'est-à-dire avec le diagnostic « ton
 * jeton est mauvais » alors que c'est la configuration qui est incomplète.
 */
import { audiencesGoogle, buildGoogleTokenVerifier } from "./google-token.verifier";

describe("audiencesGoogle", () => {
  it("lit une liste séparée par des virgules, en rognant les espaces", () => {
    expect(audiencesGoogle("web.apps.googleusercontent.com, ios.apps.googleusercontent.com")).toEqual([
      "web.apps.googleusercontent.com",
      "ios.apps.googleusercontent.com",
    ]);
  });

  it("accepte un identifiant seul — la configuration du site n'a pas changé", () => {
    // D47 posait UNE valeur ; elle reste valide, sinon la généralisation aurait cassé
    // la connexion Google du site.
    expect(audiencesGoogle("web.apps.googleusercontent.com")).toEqual(["web.apps.googleusercontent.com"]);
  });

  it("écarte le vide, les virgules seules et les espaces", () => {
    for (const brut of [undefined, "", " ", ",", " , , "]) {
      expect(audiencesGoogle(brut)).toEqual([]);
    }
  });
});

describe("buildGoogleTokenVerifier", () => {
  const envOriginal = { ...process.env };
  afterEach(() => {
    process.env = { ...envOriginal };
  });

  it("n'existe pas sans configuration — 503, jamais 401", () => {
    delete process.env.GOOGLE_CLIENT_ID;
    expect(buildGoogleTokenVerifier()).toBeNull();
    // Une valeur qui ne contient aucune audience utile vaut une absence.
    process.env.GOOGLE_CLIENT_ID = " , ";
    expect(buildGoogleTokenVerifier()).toBeNull();
  });

  it("existe dès qu'une audience est déclarée", () => {
    process.env.GOOGLE_CLIENT_ID = "web.apps.googleusercontent.com";
    expect(buildGoogleTokenVerifier()).not.toBeNull();
  });
});
