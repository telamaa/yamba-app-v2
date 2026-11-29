/**
 * lien-public.spec.ts — l'hôte d'une page publique est un fait du serveur (D137).
 * ================================================================================
 * Ce que ces fiches tiennent :
 *   ① la base du site est NORMALISÉE (le `/` final ne produit pas `//track/`) ;
 *   ② son absence est traitée, et DIFFÉREMMENT en production — un lien vers
 *     `localhost` partagé à un destinataire est un lien mort, et un échec franc
 *     se corrige là où un lien mort se constate chez quelqu'un d'autre ;
 *   ③ le droit de partager vient de la règle qui GARDE l'endpoint, pas d'une
 *     liste recopiée — sinon les deux divergent le jour où l'une bouge ;
 *   ④ le jeton n'est pas ré-encodé : il est déjà `base64url`.
 */
import {
  SITE_BASE_URL_FALLBACK,
  TRACKING_ISSUABLE_STATUSES,
  TRACKING_PATH_PREFIX,
  canIssueTrackingLink,
  publicTrackingUrl,
  resolveSiteBaseUrl,
} from "./tracking-link.rules";

describe("D137 ① — la base du site est normalisée", () => {
  it("un slash final ne produit pas une double barre", () => {
    expect(resolveSiteBaseUrl({ raw: "https://yamba.com/" })).toBe("https://yamba.com");
    expect(resolveSiteBaseUrl({ raw: "https://yamba.com///" })).toBe("https://yamba.com");
  });

  it("les espaces d'une variable d'environnement recopiée à la main sont ignorés", () => {
    expect(resolveSiteBaseUrl({ raw: "  https://yamba.com  " })).toBe("https://yamba.com");
  });

  it("une base sans slash passe telle quelle", () => {
    expect(resolveSiteBaseUrl({ raw: "http://192.168.1.155:3000" })).toBe("http://192.168.1.155:3000");
  });
});

describe("D137 ② — l'absence de configuration est traitée, et la production diffère", () => {
  it.each(["", "   ", undefined, null])("hors production, repli sur le poste local (%p)", (raw) => {
    expect(resolveSiteBaseUrl({ raw, nodeEnv: "development" })).toBe(SITE_BASE_URL_FALLBACK);
  });

  it("sans `nodeEnv` du tout, on reste hors production", () => {
    expect(resolveSiteBaseUrl({})).toBe(SITE_BASE_URL_FALLBACK);
  });

  it("EN PRODUCTION, pas de configuration = pas de lien", () => {
    // Précédent A220 : le fournisseur Fake est refusé en production même
    // demandé explicitement. Ici c'est la même forme — on ne fabrique pas un
    // lien que le destinataire ne pourra pas ouvrir.
    expect(resolveSiteBaseUrl({ raw: "", nodeEnv: "production" })).toBeNull();
    expect(resolveSiteBaseUrl({ nodeEnv: "production" })).toBeNull();
  });

  it("en production AVEC configuration, rien ne change", () => {
    expect(resolveSiteBaseUrl({ raw: "https://yamba.com/", nodeEnv: "production" })).toBe("https://yamba.com");
  });

  it("le repli n'est JAMAIS une adresse publique", () => {
    // Un repli vers un domaine réel serait pire que localhost : il répondrait.
    expect(SITE_BASE_URL_FALLBACK).toMatch(/^http:\/\/localhost(:\d+)?$/);
  });
});

describe("D137 ③ — le droit de partager vient de la règle qui garde l'endpoint", () => {
  it("les cinq statuts sont ceux que le service autorise", () => {
    expect([...TRACKING_ISSUABLE_STATUSES]).toEqual(["ACCEPTED", "PICKED_UP", "DELIVERED", "COMPLETED", "DISPUTED"]);
  });

  it("avant l'acceptation il n'y a rien à suivre", () => {
    expect(canIssueTrackingLink("PENDING")).toBe(false);
  });

  it("une fin sans livraison ferme le partage", () => {
    for (const statut of ["DECLINED", "EXPIRED", "CANCELLED"]) {
      expect(canIssueTrackingLink(statut)).toBe(false);
    }
  });

  it("un statut inconnu ne l'ouvre pas", () => {
    expect(canIssueTrackingLink("WHATEVER")).toBe(false);
  });
});

describe("D137 ④ — l'URL publique", () => {
  it("colle la base, le préfixe et le jeton, sans double barre", () => {
    expect(publicTrackingUrl("https://yamba.com", "abc")).toBe("https://yamba.com/track/abc");
    expect(publicTrackingUrl("https://yamba.com/", "abc")).toBe("https://yamba.com/track/abc");
  });

  it("le jeton `base64url` n'est pas ré-encodé", () => {
    // `randomBytes(32).toString("base64url")` ne contient que [A-Za-z0-9_-] :
    // l'encoder transformerait `-` et `_` et produirait une URL qui ne répond
    // plus. La fiche épingle le cas qui l'aurait montré.
    const jeton = "a-b_cDEF123";
    expect(publicTrackingUrl("https://yamba.com", jeton)).toContain(jeton);
  });

  it("le préfixe public n'a qu'un domicile", () => {
    expect(TRACKING_PATH_PREFIX).toBe("/track/");
    expect(publicTrackingUrl("https://yamba.com", "t")).toContain(TRACKING_PATH_PREFIX);
  });
});
