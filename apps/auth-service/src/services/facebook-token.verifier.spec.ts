/**
 * facebook-token.verifier.spec.ts — un jeton valide n'est pas un jeton qui nous est destiné (D144).
 * =================================================================================================
 * La fiche centrale de ce fichier est la troisième : **un access token Facebook
 * parfaitement valide, émis pour une AUTRE application, doit être refusé.** Sans ce
 * contrôle, n'importe quel jeton obtenu par n'importe quelle app ouvrirait un compte ici
 * — et rien, ni la signature ni le profil, ne le signalerait.
 */
import { buildFacebookTokenVerifier } from "./facebook-token.verifier";

const APP_ID = "111222333";
const SECRET = "s3cr3t";

function reponse(corps: unknown, ok = true) {
  return Promise.resolve({ ok, json: () => Promise.resolve(corps) } as Response);
}

describe("buildFacebookTokenVerifier", () => {
  const envOriginal = { ...process.env };
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env.FACEBOOK_APP_ID = APP_ID;
    process.env.FACEBOOK_APP_SECRET = SECRET;
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    process.env = { ...envOriginal };
    jest.restoreAllMocks();
  });

  it("n'existe pas sans configuration — le service répondra 503, jamais 401", () => {
    delete process.env.FACEBOOK_APP_ID;
    expect(buildFacebookTokenVerifier()).toBeNull();
    process.env.FACEBOOK_APP_ID = APP_ID;
    delete process.env.FACEBOOK_APP_SECRET;
    expect(buildFacebookTokenVerifier()).toBeNull();
  });

  it("interroge d'abord `debug_token`, avec le secret d'application", async () => {
    fetchMock.mockReturnValueOnce(reponse({ data: { is_valid: true, app_id: APP_ID, user_id: "u1" } }));
    fetchMock.mockReturnValueOnce(reponse({ id: "u1", email: "a@b.c", first_name: "Ada", last_name: "L" }));
    await buildFacebookTokenVerifier()!("jeton");
    const premiere = String(fetchMock.mock.calls[0][0]);
    expect(premiere).toContain("/debug_token?input_token=jeton");
    expect(premiere).toContain(encodeURIComponent(`${APP_ID}|${SECRET}`));
  });

  it("REFUSE un jeton valide émis pour une AUTRE application", async () => {
    // Le contrôle essentiel. `is_valid` est vrai, le profil serait lisible — et pourtant
    // ce jeton ne nous appartient pas.
    fetchMock.mockReturnValueOnce(reponse({ data: { is_valid: true, app_id: "999999", user_id: "u1" } }));
    await expect(buildFacebookTokenVerifier()!("jeton")).resolves.toBeNull();
    // Et le profil n'a même pas été demandé : on s'arrête au premier refus.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refuse un jeton invalide, et un `debug_token` en erreur HTTP", async () => {
    fetchMock.mockReturnValueOnce(reponse({ data: { is_valid: false, app_id: APP_ID, user_id: "u1" } }));
    await expect(buildFacebookTokenVerifier()!("jeton")).resolves.toBeNull();
    fetchMock.mockReturnValueOnce(reponse({}, false));
    await expect(buildFacebookTokenVerifier()!("jeton")).resolves.toBeNull();
  });

  it("refuse quand `/me` renvoie un AUTRE utilisateur que `debug_token`", async () => {
    // Le `sub` vient de la source confrontée à notre secret ; une divergence entre les
    // deux réponses n'est pas une anomalie bénigne.
    fetchMock.mockReturnValueOnce(reponse({ data: { is_valid: true, app_id: APP_ID, user_id: "u1" } }));
    fetchMock.mockReturnValueOnce(reponse({ id: "u2", email: "a@b.c" }));
    await expect(buildFacebookTokenVerifier()!("jeton")).resolves.toBeNull();
  });

  it("rend le profil, et prend le `sub` de `debug_token`", async () => {
    fetchMock.mockReturnValueOnce(reponse({ data: { is_valid: true, app_id: APP_ID, user_id: "u1" } }));
    fetchMock.mockReturnValueOnce(
      reponse({ id: "u1", email: " ada@b.c ", first_name: " Ada ", last_name: " Lovelace ", picture: { data: { url: "https://img" } } })
    );
    await expect(buildFacebookTokenVerifier()!("jeton")).resolves.toEqual({
      sub: "u1",
      email: "ada@b.c",
      emailVerified: true,
      firstName: "Ada",
      lastName: "Lovelace",
      avatarUrl: "https://img",
    });
  });

  it("sans e-mail partageable, l'adresse n'est pas tenue pour vérifiée", async () => {
    // Le membre a refusé la permission, ou s'est inscrit par téléphone : il n'y a RIEN à
    // rattacher. Le service refusera en FACEBOOK_EMAIL_UNVERIFIED.
    fetchMock.mockReturnValueOnce(reponse({ data: { is_valid: true, app_id: APP_ID, user_id: "u1" } }));
    fetchMock.mockReturnValueOnce(reponse({ id: "u1", first_name: "Ada" }));
    const profil = await buildFacebookTokenVerifier()!("jeton");
    expect(profil?.email).toBe("");
    expect(profil?.emailVerified).toBe(false);
  });

  it("un prénom absent ne casse rien : le compte garde un nom affichable", async () => {
    fetchMock.mockReturnValueOnce(reponse({ data: { is_valid: true, app_id: APP_ID, user_id: "u1" } }));
    fetchMock.mockReturnValueOnce(reponse({ id: "u1", email: "a@b.c" }));
    const profil = await buildFacebookTokenVerifier()!("jeton");
    expect(profil?.firstName).toBe("Yamba");
    expect(profil?.lastName).toBe("");
  });

  it("une panne réseau rend `null` — jamais une exception qui traverserait la route", async () => {
    fetchMock.mockRejectedValueOnce(new Error("réseau"));
    await expect(buildFacebookTokenVerifier()!("jeton")).resolves.toBeNull();
  });
});
