/**
 * webauthn.service.spec.ts — les cinq cérémonies, sans navigateur ni Mongo
 * ========================================================================
 * **La bibliothèque est simulée, et c'est le sujet.** Produire une vraie
 * signature WebAuthn demanderait un authentificateur : ces fiches ne vérifient
 * donc PAS la cryptographie (`@simplewebauthn/server` est éprouvé, et sa règle
 * de compteur est confrontée à la nôtre dans `webauthn.rules.spec.ts`). Elles
 * vérifient **l'orchestration que ce dépôt a écrite**, et qui est exactement
 * là où un défaut passerait inaperçu :
 *
 *   · le défi est consommé **même quand la vérification échoue** ;
 *   · le nouveau compteur est **ÉCRIT** (un garde-fou non persisté ne garde rien) ;
 *   · les appareils déjà enregistrés sont **exclus** de l'enregistrement ;
 *   · un geste biométrique est **exigé** des deux côtés (`userVerification`) ;
 *   · une clé qui n'est pas la sienne est **introuvable**, pas interdite ;
 *   · la dernière clé se retire, et cela se **dit**.
 */
jest.mock("@simplewebauthn/server", () => ({
  generateRegistrationOptions: jest.fn(),
  generateAuthenticationOptions: jest.fn(),
  verifyRegistrationResponse: jest.fn(),
  verifyAuthenticationResponse: jest.fn(),
}));

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import {
  ErreurWebAuthn,
  listerLesClefs,
  optionsDAuthentification,
  optionsDEnregistrement,
  renommerUneClef,
  revoquerUneClef,
  verifierLAuthentification,
  verifierLEnregistrement,
  type ClefEnBase,
  type DepsWebAuthn,
} from "./webauthn.service";

const genReg = generateRegistrationOptions as jest.Mock;
const genAuth = generateAuthenticationOptions as jest.Mock;
const verReg = verifyRegistrationResponse as jest.Mock;
const verAuth = verifyAuthenticationResponse as jest.Mock;

const MEMBRE = { id: "507f1f77bcf86cd799439011", email: "jo@yamba.app", firstName: "Joséphine", lastName: "Mabiala" };
const MAINTENANT = new Date("2026-12-02T22:00:00.000Z");

function clefEnBase(over: Partial<ClefEnBase> = {}): ClefEnBase {
  return {
    id: "c1",
    userId: MEMBRE.id,
    credentialId: "AQIDBA",
    publicKey: "BQYHCA",
    counter: 4,
    transports: ["internal", "hybrid"],
    deviceType: "multiDevice",
    backedUp: true,
    name: "iPhone de Joséphine",
    aaguid: "adce0002-35bc-c60a-648b-0b25f1f05503",
    createdAt: new Date("2026-11-01T00:00:00.000Z"),
    lastUsedAt: null,
    ...over,
  };
}

/** Un faux dépôt + un faux Redis : tout est en mémoire, rien n'est lent. */
function faireDeps(clefs: ClefEnBase[] = []) {
  const table = [...clefs];
  const defis = new Map<string, string>();
  const ecrits: Array<{ id: string; data: Record<string, unknown> }> = [];
  const supprimes: string[] = [];

  const deps: DepsWebAuthn = {
    hote: { rpID: "yamba.app", origin: "https://yamba.app" },
    rpName: "Yamba",
    maintenant: () => MAINTENANT,
    defis: {
      set: async (k, v) => void defis.set(k, v),
      get: async (k) => defis.get(k) ?? null,
      del: async (k) => void defis.delete(k),
    },
    clefs: {
      findMany: async ({ where }) => table.filter((c) => c.userId === where.userId),
      findUnique: async ({ where }) => table.find((c) => c.credentialId === where.credentialId) ?? null,
      findFirst: async ({ where }) => table.find((c) => c.id === where.id && c.userId === where.userId) ?? null,
      create: async ({ data }) => {
        const creee = { ...(data as Omit<ClefEnBase, "id" | "createdAt">), id: `c${table.length + 1}`, createdAt: MAINTENANT };
        table.push(creee);
        return creee;
      },
      update: async ({ where, data }) => {
        ecrits.push({ id: where.id, data: data as Record<string, unknown> });
        const clef = table.find((c) => c.id === where.id)!;
        Object.assign(clef, data);
        return clef;
      },
      delete: async ({ where }) => void supprimes.push(where.id),
      count: async ({ where }) => table.filter((c) => c.userId === where.userId).length,
    },
  };
  return { deps, defis, ecrits, supprimes, table };
}

beforeEach(() => {
  jest.clearAllMocks();
  genReg.mockResolvedValue({ challenge: "DEFI-ENREG", rp: { id: "yamba.app" } });
  genAuth.mockResolvedValue({ challenge: "DEFI-CNX", rpId: "yamba.app" });
});

/* ══ Enregistrement : les options ════════════════════════════════════════ */

describe("optionsDEnregistrement", () => {
  it("exige un geste vérifié ET une clé résidente — c'est ce qui fait de Face ID une ACTIVATION", async () => {
    const { deps } = faireDeps();
    await optionsDEnregistrement(deps, MEMBRE);
    expect(genReg.mock.calls[0][0].authenticatorSelection).toEqual({ residentKey: "required", userVerification: "required" });
  });

  it("ne demande AUCUNE attestation : Yamba n'a pas à savoir qui fabrique la clé", async () => {
    const { deps } = faireDeps();
    await optionsDEnregistrement(deps, MEMBRE);
    expect(genReg.mock.calls[0][0].attestationType).toBe("none");
  });

  it("EXCLUT les appareils déjà enregistrés, avec leurs transports", async () => {
    const { deps } = faireDeps([clefEnBase(), clefEnBase({ id: "c2", credentialId: "ZZZZ", transports: ["usb"] })]);
    await optionsDEnregistrement(deps, MEMBRE);
    expect(genReg.mock.calls[0][0].excludeCredentials).toEqual([
      { id: "AQIDBA", transports: ["internal", "hybrid"] },
      { id: "ZZZZ", transports: ["usb"] },
    ]);
  });

  it("pose le défi en Redis sous la clé d'ENREGISTREMENT du membre", async () => {
    const { deps, defis } = faireDeps();
    await optionsDEnregistrement(deps, MEMBRE);
    expect(defis.get(`webauthn_chal:registration:${MEMBRE.id}`)).toBe("DEFI-ENREG");
    expect(defis.get(`webauthn_chal:authentication:${MEMBRE.id}`)).toBeUndefined();
  });

  it("passe le domaine, pas l'origine : un rpID avec protocole est refusé par le navigateur", async () => {
    const { deps } = faireDeps();
    await optionsDEnregistrement(deps, MEMBRE);
    expect(genReg.mock.calls[0][0].rpID).toBe("yamba.app");
  });
});

/* ══ Enregistrement : la vérification ════════════════════════════════════ */

const INFO_ENREG = {
  verified: true,
  registrationInfo: {
    aaguid: "adce0002-35bc-c60a-648b-0b25f1f05503",
    credential: { id: "NOUVELLE", publicKey: new Uint8Array([9, 9, 9]), counter: 0, transports: ["internal"] },
    credentialDeviceType: "multiDevice",
    credentialBackedUp: true,
  },
};

describe("verifierLEnregistrement", () => {
  async function avecDefi(clefs: ClefEnBase[] = []) {
    const d = faireDeps(clefs);
    await optionsDEnregistrement(d.deps, MEMBRE);
    return d;
  }

  it("refuse sans défi en cours — et ne va même pas voir la bibliothèque", async () => {
    const { deps } = faireDeps();
    await expect(
      verifierLEnregistrement(deps, MEMBRE, { response: {} as never, name: null, nomParDefaut: "x" })
    ).rejects.toMatchObject({ code: "CHALLENGE_EXPIRED" });
    expect(verReg).not.toHaveBeenCalled();
  });

  it("confronte le défi, l'origine ET le domaine, et exige le geste vérifié", async () => {
    const { deps } = await avecDefi();
    verReg.mockResolvedValue(INFO_ENREG);
    await verifierLEnregistrement(deps, MEMBRE, { response: {} as never, name: "Mon iPhone", nomParDefaut: "x" });
    expect(verReg.mock.calls[0][0]).toMatchObject({
      expectedChallenge: "DEFI-ENREG",
      expectedOrigin: "https://yamba.app",
      expectedRPID: "yamba.app",
      requireUserVerification: true,
    });
  });

  it("CONSOMME le défi même quand la vérification échoue — sinon il est rejouable", async () => {
    const { deps, defis } = await avecDefi();
    verReg.mockRejectedValue(new Error("signature invalide"));
    await expect(verifierLEnregistrement(deps, MEMBRE, { response: {} as never, name: null, nomParDefaut: "x" })).rejects.toBeInstanceOf(ErreurWebAuthn);
    expect(defis.size).toBe(0);
  });

  it("ne laisse pas sortir le motif technique du refus vers le client", async () => {
    const { deps } = await avecDefi();
    verReg.mockRejectedValue(new Error("Unexpected authenticator attachment"));
    await expect(verifierLEnregistrement(deps, MEMBRE, { response: {} as never, name: null, nomParDefaut: "x" })).rejects.toMatchObject({
      code: "PASSKEY_VERIFICATION_FAILED",
    });
  });

  it("refuse aussi un `verified: false` silencieux (la bibliothèque ne lève pas toujours)", async () => {
    const { deps } = await avecDefi();
    verReg.mockResolvedValue({ verified: false });
    await expect(verifierLEnregistrement(deps, MEMBRE, { response: {} as never, name: null, nomParDefaut: "x" })).rejects.toMatchObject({
      code: "PASSKEY_VERIFICATION_FAILED",
    });
  });

  it("écrit la clé publique en base64url, le compteur, le type d'appareil et la sauvegarde", async () => {
    const { deps, table } = await avecDefi();
    verReg.mockResolvedValue(INFO_ENREG);
    await verifierLEnregistrement(deps, MEMBRE, { response: {} as never, name: null, nomParDefaut: "Chrome · macOS" });
    const creee = table.find((c) => c.credentialId === "NOUVELLE")!;
    expect(creee.publicKey).toBe("CQkJ"); // [9,9,9] en base64url
    expect(creee).toMatchObject({ counter: 0, deviceType: "multiDevice", backedUp: true, transports: ["internal"] });
  });

  it("écrit `lastUsedAt: null` EXPLICITEMENT — un champ absent n'est filtrable par aucune requête Mongo", async () => {
    const { deps, table } = await avecDefi();
    verReg.mockResolvedValue(INFO_ENREG);
    await verifierLEnregistrement(deps, MEMBRE, { response: {} as never, name: null, nomParDefaut: "x" });
    const creee = table.find((c) => c.credentialId === "NOUVELLE")!;
    expect("lastUsedAt" in creee).toBe(true);
    expect(creee.lastUsedAt).toBeNull();
  });

  it("nomme la clé d'après l'appareil quand le membre ne la nomme pas", async () => {
    const { deps } = await avecDefi();
    verReg.mockResolvedValue(INFO_ENREG);
    const { clef } = await verifierLEnregistrement(deps, MEMBRE, { response: {} as never, name: "   ", nomParDefaut: "Chrome · macOS" });
    expect(clef.name).toBe("Chrome · macOS");
  });

  it("refuse une clé que la base connaît déjà, sans écrire un doublon", async () => {
    const { deps, table } = await avecDefi([clefEnBase({ credentialId: "NOUVELLE" })]);
    verReg.mockResolvedValue(INFO_ENREG);
    await expect(verifierLEnregistrement(deps, MEMBRE, { response: {} as never, name: null, nomParDefaut: "x" })).rejects.toMatchObject({
      code: "PASSKEY_ALREADY_REGISTERED",
    });
    expect(table).toHaveLength(1);
  });

  it("ne rend JAMAIS la clé publique ni le compteur au client", async () => {
    const { deps } = await avecDefi();
    verReg.mockResolvedValue(INFO_ENREG);
    const { clef } = await verifierLEnregistrement(deps, MEMBRE, { response: {} as never, name: null, nomParDefaut: "x" });
    expect(Object.keys(clef).sort()).toEqual(["backedUp", "createdAt", "deviceType", "id", "lastUsedAt", "name"]);
  });
});

/* ══ Lister, renommer, révoquer ══════════════════════════════════════════ */

describe("listerLesClefs / renommerUneClef / revoquerUneClef", () => {
  it("projette chaque clé sans ses secrets", async () => {
    const { deps } = faireDeps([clefEnBase()]);
    const items = await listerLesClefs(deps, MEMBRE.id);
    expect(items).toEqual([
      { id: "c1", name: "iPhone de Joséphine", deviceType: "multiDevice", backedUp: true, createdAt: "2026-11-01T00:00:00.000Z", lastUsedAt: null },
    ]);
  });

  it("une clé qui n'est pas la sienne est INTROUVABLE (404), pas interdite (403)", async () => {
    const { deps } = faireDeps([clefEnBase({ userId: "unAutreMembre" })]);
    await expect(revoquerUneClef(deps, MEMBRE.id, "c1")).rejects.toMatchObject({ code: "PASSKEY_UNKNOWN" });
    await expect(renommerUneClef(deps, MEMBRE.id, "c1", "Pirate")).rejects.toMatchObject({ code: "PASSKEY_UNKNOWN" });
  });

  it("retirer la DERNIÈRE clé est permis, et le dit", async () => {
    const { deps, supprimes } = faireDeps([clefEnBase()]);
    await expect(revoquerUneClef(deps, MEMBRE.id, "c1")).resolves.toEqual({ plusAucuneClef: true });
    expect(supprimes).toEqual(["c1"]);
  });

  it("ne dit rien quand il en reste une autre", async () => {
    const { deps } = faireDeps([clefEnBase(), clefEnBase({ id: "c2", credentialId: "ZZZZ" })]);
    await expect(revoquerUneClef(deps, MEMBRE.id, "c1")).resolves.toEqual({ plusAucuneClef: false });
  });

  it("un nom vide garde le nom précédent plutôt que d'effacer le seul texte lisible", async () => {
    const { deps } = faireDeps([clefEnBase()]);
    await expect(renommerUneClef(deps, MEMBRE.id, "c1", "   ")).resolves.toMatchObject({ name: "iPhone de Joséphine" });
  });
});

/* ══ Connexion ═══════════════════════════════════════════════════════════ */

describe("optionsDAuthentification", () => {
  it("ne passe AUCUN allowCredentials : pas d'adresse demandée, pas de compte révélé", async () => {
    const { deps } = faireDeps([clefEnBase()]);
    await optionsDAuthentification(deps);
    expect(genAuth.mock.calls[0][0].allowCredentials).toBeUndefined();
  });

  it("exige le geste vérifié à la connexion aussi", async () => {
    const { deps } = faireDeps();
    await optionsDAuthentification(deps);
    expect(genAuth.mock.calls[0][0].userVerification).toBe("required");
  });

  it("porte le défi par un identifiant de cérémonie, jamais par un membre encore inconnu", async () => {
    const { deps, defis } = faireDeps();
    const { ceremonyId } = await optionsDAuthentification(deps);
    expect(ceremonyId).toMatch(/^[0-9a-f-]{36}$/);
    expect(defis.get(`webauthn_chal:authentication:${ceremonyId}`)).toBe("DEFI-CNX");
  });

  it("deux cérémonies ne partagent pas leur identifiant", async () => {
    const { deps } = faireDeps();
    const a = await optionsDAuthentification(deps);
    const b = await optionsDAuthentification(deps);
    expect(a.ceremonyId).not.toBe(b.ceremonyId);
  });
});

describe("verifierLAuthentification", () => {
  async function avecCeremonie(clefs: ClefEnBase[] = [clefEnBase()]) {
    const d = faireDeps(clefs);
    const { ceremonyId } = await optionsDAuthentification(d.deps);
    return { ...d, ceremonyId };
  }

  it("refuse une cérémonie inconnue ou expirée", async () => {
    const { deps } = faireDeps([clefEnBase()]);
    await expect(
      verifierLAuthentification(deps, { ceremonyId: "jamais-vu", response: { id: "AQIDBA" } as never })
    ).rejects.toMatchObject({ code: "CHALLENGE_EXPIRED" });
  });

  it("une clé inconnue répond EXACTEMENT comme une signature fausse", async () => {
    const { deps, ceremonyId } = await avecCeremonie([]);
    await expect(
      verifierLAuthentification(deps, { ceremonyId, response: { id: "INCONNUE" } as never })
    ).rejects.toMatchObject({ code: "PASSKEY_VERIFICATION_FAILED" });
  });

  it("consomme la cérémonie même en cas d'échec", async () => {
    const { deps, defis, ceremonyId } = await avecCeremonie();
    verAuth.mockRejectedValue(new Error("mauvaise origine"));
    await expect(verifierLAuthentification(deps, { ceremonyId, response: { id: "AQIDBA" } as never })).rejects.toBeInstanceOf(ErreurWebAuthn);
    expect(defis.size).toBe(0);
  });

  it("donne à la bibliothèque la clé publique DÉCODÉE et le compteur stocké", async () => {
    const { deps, ceremonyId } = await avecCeremonie();
    verAuth.mockResolvedValue({ verified: true, authenticationInfo: { newCounter: 5 } });
    await verifierLAuthentification(deps, { ceremonyId, response: { id: "AQIDBA" } as never });
    const passe = verAuth.mock.calls[0][0];
    expect(passe).toMatchObject({ expectedChallenge: "DEFI-CNX", expectedOrigin: "https://yamba.app", expectedRPID: "yamba.app", requireUserVerification: true });
    expect(passe.credential.counter).toBe(4);
    expect(passe.credential.publicKey).toBeInstanceOf(Uint8Array);
  });

  it("ÉCRIT le nouveau compteur et la date d'usage — un garde-fou non persisté ne garde rien", async () => {
    const { deps, ecrits, ceremonyId } = await avecCeremonie();
    verAuth.mockResolvedValue({ verified: true, authenticationInfo: { newCounter: 7 } });
    await verifierLAuthentification(deps, { ceremonyId, response: { id: "AQIDBA" } as never });
    expect(ecrits).toEqual([{ id: "c1", data: { counter: 7, lastUsedAt: MAINTENANT } }]);
  });

  it("REFUSE un compteur en recul et n'écrit RIEN (clonage présumé)", async () => {
    const { deps, ecrits, ceremonyId } = await avecCeremonie();
    verAuth.mockResolvedValue({ verified: true, authenticationInfo: { newCounter: 3 } });
    await expect(verifierLAuthentification(deps, { ceremonyId, response: { id: "AQIDBA" } as never })).rejects.toMatchObject({
      code: "PASSKEY_COUNTER_REGRESSION",
    });
    expect(ecrits).toEqual([]);
  });

  it("accepte 0 → 0 d'une clé synchronisée, et n'écrit pas un compteur qui recule pour autant", async () => {
    const { deps, ecrits, ceremonyId } = await avecCeremonie([clefEnBase({ counter: 0 })]);
    verAuth.mockResolvedValue({ verified: true, authenticationInfo: { newCounter: 0 } });
    await expect(verifierLAuthentification(deps, { ceremonyId, response: { id: "AQIDBA" } as never })).resolves.toEqual({ userId: MEMBRE.id, clefId: "c1" });
    expect(ecrits).toEqual([{ id: "c1", data: { counter: 0, lastUsedAt: MAINTENANT } }]);
  });

  it("rend le membre de la clé — c'est l'APPAREIL qui a désigné le compte, pas une adresse saisie", async () => {
    const { deps, ceremonyId } = await avecCeremonie();
    verAuth.mockResolvedValue({ verified: true, authenticationInfo: { newCounter: 5 } });
    await expect(verifierLAuthentification(deps, { ceremonyId, response: { id: "AQIDBA" } as never })).resolves.toEqual({ userId: MEMBRE.id, clefId: "c1" });
  });
});
