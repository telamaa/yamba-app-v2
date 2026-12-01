/**
 * apple-token.verifier.spec.ts — la signature d'Apple, éprouvée pour de bon (D144).
 * =================================================================================
 * Ces fiches ne SIMULENT pas la vérification : elles fabriquent une vraie paire RS256,
 * signent un vrai JWT et servent la vraie clé publique en JWKS. Seul le réseau est
 * remplacé. C'est la ligne de `packages/libs/totp`, éprouvé sur les vecteurs de la
 * RFC 6238 plutôt que sur une imitation — *une vérification cryptographique testée avec
 * un faux vérificateur ne teste rien*.
 *
 * La fiche centrale est l'AUDIENCE : un jeton Apple parfaitement signé, émis pour une
 * autre application, doit être refusé. C'est le pendant exact du contrôle `app_id` côté
 * Facebook, et c'est celui que l'on oublie.
 */
import { generateKeyPairSync, type KeyObject } from "node:crypto";
import jwt from "jsonwebtoken";

import { _viderLeCacheDesClefs, buildAppleTokenVerifier } from "./apple-token.verifier";

const CLIENT_ID = "com.telama.yamba";
const KID = "yamba-test-key";

let privee: KeyObject;
let jwkPublique: Record<string, unknown>;

beforeAll(() => {
  const paire = generateKeyPairSync("rsa", { modulusLength: 2048 });
  privee = paire.privateKey;
  jwkPublique = { ...paire.publicKey.export({ format: "jwk" }), kid: KID, alg: "RS256", use: "sig" };
});

function signer(charge: Record<string, unknown>, options: jwt.SignOptions = {}) {
  return jwt.sign(charge, privee, {
    algorithm: "RS256",
    keyid: KID,
    issuer: "https://appleid.apple.com",
    audience: CLIENT_ID,
    expiresIn: "10m",
    ...options,
  });
}

function servirLeJwks(clefs: unknown[] = [jwkPublique]) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ keys: clefs }),
  } as Response) as unknown as typeof fetch;
}

describe("buildAppleTokenVerifier", () => {
  const envOriginal = { ...process.env };

  beforeEach(() => {
    process.env.APPLE_CLIENT_ID = CLIENT_ID;
    _viderLeCacheDesClefs();
    servirLeJwks();
  });

  afterEach(() => {
    process.env = { ...envOriginal };
    jest.restoreAllMocks();
  });

  it("n'existe pas sans configuration — le service répondra 503, jamais 401", () => {
    delete process.env.APPLE_CLIENT_ID;
    expect(buildAppleTokenVerifier()).toBeNull();
  });

  it("accepte un jeton correctement signé et rend le `sub`", async () => {
    const jeton = signer({ sub: "001.abc", email: "ada@privaterelay.appleid.com", email_verified: true });
    await expect(buildAppleTokenVerifier()!(jeton)).resolves.toMatchObject({
      sub: "001.abc",
      email: "ada@privaterelay.appleid.com",
      emailVerified: true,
    });
  });

  it("une adresse de RELAIS PRIVÉ est utilisable — Apple y achemine le courrier", async () => {
    const jeton = signer({ sub: "001.abc", email: "x@privaterelay.appleid.com", email_verified: "true" });
    const profil = await buildAppleTokenVerifier()!(jeton);
    expect(profil?.emailVerified).toBe(true);
  });

  it("`email_verified` sérialisé en CHAÎNE « true » est accepté", async () => {
    // Apple alterne entre booléen et chaîne. Ne tester que le booléen refuserait la
    // moitié des jetons, sans rien dire à personne.
    const jeton = signer({ sub: "001.abc", email: "a@b.c", email_verified: "true" });
    await expect(buildAppleTokenVerifier()!(jeton)).resolves.toMatchObject({ emailVerified: true });
  });

  it("REFUSE un jeton signé pour une AUTRE application (audience)", async () => {
    const jeton = signer({ sub: "001.abc", email: "a@b.c", email_verified: true }, { audience: "com.autre.app" });
    await expect(buildAppleTokenVerifier()!(jeton)).resolves.toBeNull();
  });

  it("REFUSE un jeton d'un autre émetteur", async () => {
    const jeton = signer({ sub: "001.abc", email: "a@b.c" }, { issuer: "https://evil.example" });
    await expect(buildAppleTokenVerifier()!(jeton)).resolves.toBeNull();
  });

  it("REFUSE une signature faite avec une autre clé", async () => {
    const autre = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jeton = jwt.sign({ sub: "001.abc", email: "a@b.c" }, autre.privateKey, {
      algorithm: "RS256",
      keyid: KID,
      issuer: "https://appleid.apple.com",
      audience: CLIENT_ID,
      expiresIn: "10m",
    });
    await expect(buildAppleTokenVerifier()!(jeton)).resolves.toBeNull();
  });

  it("REFUSE `alg: none` — l'attaque la plus connue sur les JWT", async () => {
    const jeton = jwt.sign({ sub: "001.abc" }, "", { algorithm: "none", keyid: KID });
    await expect(buildAppleTokenVerifier()!(jeton)).resolves.toBeNull();
  });

  it("REFUSE un jeton expiré", async () => {
    const jeton = signer({ sub: "001.abc", email: "a@b.c" }, { expiresIn: "-1m" });
    await expect(buildAppleTokenVerifier()!(jeton)).resolves.toBeNull();
  });

  it("ne porte NI prénom NI nom : le service les comblera", async () => {
    const jeton = signer({ sub: "001.abc", email: "a@b.c", email_verified: true });
    const profil = await buildAppleTokenVerifier()!(jeton);
    expect(profil?.firstName).toBe("Yamba");
    expect(profil?.lastName).toBe("");
  });

  it("met les clés en cache : deux connexions, un seul aller-retour", async () => {
    const jeton = signer({ sub: "001.abc", email: "a@b.c", email_verified: true });
    const verifier = buildAppleTokenVerifier()!;
    await verifier(jeton);
    await verifier(jeton);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it("une clé inconnue fait RELIRE le JWKS — sinon une rotation d'Apple refuserait tout pendant une heure", async () => {
    const verifier = buildAppleTokenVerifier()!;
    // Premier appel : le cache se remplit avec une clé qui ne correspond pas.
    servirLeJwks([{ ...jwkPublique, kid: "ancienne" }]);
    await expect(verifier(signer({ sub: "001.abc", email: "a@b.c" }))).resolves.toBeNull();
    // Apple a tourné : le second appel doit redemander, et réussir.
    servirLeJwks([jwkPublique]);
    await expect(
      verifier(signer({ sub: "001.abc", email: "a@b.c", email_verified: true }))
    ).resolves.toMatchObject({ sub: "001.abc" });
  });

  it("un JWKS injoignable rend `null`, jamais une exception qui traverserait la route", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false } as Response) as unknown as typeof fetch;
    await expect(buildAppleTokenVerifier()!(signer({ sub: "001.abc" }))).resolves.toBeNull();
  });
});
