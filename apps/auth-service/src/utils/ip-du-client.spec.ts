/**
 * ip-du-client.spec.ts — quelle IP le limiteur voit (D158 1F)
 * ===========================================================
 * La fiche qui compte est la DERNIÈRE : derrière le gateway, `req.ip` vaut la même valeur
 * pour tout le monde, et un limiteur « par IP » monté là-dessus est un limiteur GLOBAL.
 * C'est le défaut que ce module existe pour empêcher, et il ne se voit pas à la lecture :
 * le code a l'air juste, seul le déploiement le contredit.
 */
import { ipDuClient } from "./ip-du-client";

describe("ipDuClient — trois sources, et l'ordre EST la sécurité", () => {
  it("l'en-tête posé par notre gateway gagne : c'est la seule qu'un client ne choisit pas", () => {
    expect(
      ipDuClient({
        headers: { "x-client-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.9" },
        ip: "127.0.0.1",
      })
    ).toBe("203.0.113.7");
  });
  it("à défaut, le PREMIER maillon de x-forwarded-for (le proxy Next, D48)", () => {
    expect(ipDuClient({ headers: { "x-forwarded-for": "198.51.100.9, 10.0.0.1, 10.0.0.2" }, ip: "127.0.0.1" })).toBe("198.51.100.9");
    expect(ipDuClient({ headers: { "x-forwarded-for": ["198.51.100.9"] }, ip: "127.0.0.1" })).toBe("198.51.100.9");
  });
  it("à défaut encore, l'adresse de la socket — juste en appel direct sur :6001", () => {
    expect(ipDuClient({ headers: {}, ip: "203.0.113.7" })).toBe("203.0.113.7");
  });
});

describe("ipDuClient — ce qui ne doit JAMAIS être rendu", () => {
  it("rien de lisible rend null, jamais une chaîne vide : une clé vide rangerait tout le monde dans le même seau", () => {
    expect(ipDuClient({ headers: {} })).toBeNull();
    expect(ipDuClient({ headers: { "x-client-ip": "" }, ip: "" })).toBeNull();
    expect(ipDuClient({ headers: { "x-client-ip": "   " }, ip: null })).toBeNull();
    expect(ipDuClient({ headers: { "x-forwarded-for": " , 10.0.0.1" } })).toBeNull();
  });
  it("un en-tête qui n'est pas une chaîne ne décide de rien", () => {
    expect(ipDuClient({ headers: { "x-client-ip": 42 }, ip: "203.0.113.7" })).toBe("203.0.113.7");
    expect(ipDuClient({ headers: { "x-forwarded-for": { nope: true } }, ip: "203.0.113.7" })).toBe("203.0.113.7");
  });
  it("les espaces sont retirés : « 203.0.113.7 » et « 203.0.113.7 » sont le MÊME seau", () => {
    expect(ipDuClient({ headers: { "x-forwarded-for": "  203.0.113.7  , 10.0.0.1" } })).toBe("203.0.113.7");
    expect(ipDuClient({ headers: { "x-client-ip": " 203.0.113.7 " } })).toBe("203.0.113.7");
  });
});

describe("le défaut que ce module empêche, écrit noir sur blanc", () => {
  it("derrière le gateway, DEUX visiteurs différents ne partagent pas une clé", () => {
    // Avant ce module : les deux requêtes arrivaient avec `req.ip = "127.0.0.1"` (la
    // socket du gateway) et tombaient dans le même seau. Vingt demandes de code dans
    // l'heure, toutes adresses confondues, et le vingt-et-unième visiteur était refusé.
    const unVisiteur = { headers: { "x-client-ip": "203.0.113.7" }, ip: "127.0.0.1" };
    const unAutre = { headers: { "x-client-ip": "198.51.100.9" }, ip: "127.0.0.1" };
    expect(ipDuClient(unVisiteur)).not.toBe(ipDuClient(unAutre));
    expect([unVisiteur, unAutre].map((r) => r.ip)).toEqual(["127.0.0.1", "127.0.0.1"]); // la preuve du défaut
  });
});
