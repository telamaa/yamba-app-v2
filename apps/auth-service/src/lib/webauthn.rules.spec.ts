/**
 * webauthn.rules.spec.ts — les règles des clés d'accès, tenues (D153, lot 1 ①)
 * ============================================================================
 * Ces fiches ne vérifient pas la cryptographie : `@simplewebauthn/server` s'en
 * charge et il est éprouvé. Elles tiennent **ce que Yamba a décidé autour** — le
 * domaine qui lie une clé, la fenêtre d'un défi, le refus d'un compteur qui
 * recule, et surtout **ce qu'une réponse ne doit jamais porter**.
 */
import {
  CHAMPS_INTERDITS_AU_CLIENT,
  DUREE_DU_DEFI_S,
  LONGUEUR_MAX_DU_NOM,
  cleDuDefi,
  compteurAcceptable,
  estUneAdresseIp,
  nomDeLaClef,
  projeterLaClef,
  resoudreLHote,
  restePlusAucuneClef,
} from "./webauthn.rules";

describe("resoudreLHote — le domaine qui lie une clé d'accès", () => {
  it("sépare le DOMAINE de l'ORIGINE : deux sorties, pas une base d'URL", () => {
    expect(resoudreLHote({ raw: "https://yamba.app" })).toEqual({ rpID: "yamba.app", origin: "https://yamba.app" });
  });

  it("le PORT ne fait jamais partie du rpID (sinon le navigateur refuse sans rien dire)", () => {
    expect(resoudreLHote({ raw: "http://localhost:3000" })).toEqual({ rpID: "localhost", origin: "http://localhost:3000" });
  });

  it("un chemin de trop ne contamine ni le domaine ni l'origine", () => {
    expect(resoudreLHote({ raw: "https://yamba.app/fr/login?x=1" })).toEqual({ rpID: "yamba.app", origin: "https://yamba.app" });
  });

  it("tolère les espaces autour de la valeur d'environnement", () => {
    expect(resoudreLHote({ raw: "  https://yamba.app  " })?.rpID).toBe("yamba.app");
  });

  it("en développement SANS configuration, retombe sur localhost", () => {
    expect(resoudreLHote({ raw: null, nodeEnv: "development" })).toEqual({ rpID: "localhost", origin: "http://localhost:3000" });
    expect(resoudreLHote({})).toEqual({ rpID: "localhost", origin: "http://localhost:3000" });
  });

  it("EN PRODUCTION sans configuration, refuse — jamais une clé signée pour localhost (A220, D137)", () => {
    expect(resoudreLHote({ raw: null, nodeEnv: "production" })).toBeNull();
    expect(resoudreLHote({ raw: "   ", nodeEnv: "production" })).toBeNull();
  });

  it("REFUSE une adresse IP — mesuré sur ce poste, où USER_APP_URL en sert une (D48)", () => {
    // Une clé d'accès posée sur `192.168.1.155` n'a aucun sens : la
    // spécification exige du rp.id une *valid domain string*. Mieux vaut que
    // l'API dise « indisponible » que de proposer un réglage qui échouera dans
    // le navigateur avec un message illisible.
    expect(resoudreLHote({ raw: "http://192.168.1.155:3000" })).toBeNull();
    expect(resoudreLHote({ raw: "https://10.0.0.1" })).toBeNull();
    expect(resoudreLHote({ raw: "http://[::1]:3000" })).toBeNull();
  });

  it("mais `localhost` reste accepté : la spécification le prévoit pour le développement", () => {
    expect(resoudreLHote({ raw: "http://localhost:3000" })?.rpID).toBe("localhost");
  });

  it("et un domaine qui RESSEMBLE à une IP sans en être une passe (1a.2.3.4)", () => {
    expect(estUneAdresseIp("1a.2.3.4")).toBe(false);
    expect(estUneAdresseIp("192.168.1.155")).toBe(true);
    expect(estUneAdresseIp("yamba.app")).toBe(false);
  });

  it("une URL illisible ne vaut pas mieux qu'une absence", () => {
    expect(resoudreLHote({ raw: "pas-une-url" })).toBeNull();
    expect(resoudreLHote({ raw: "https://" })).toBeNull();
  });
});

describe("cleDuDefi — un défi d'enregistrement n'est pas un défi de connexion", () => {
  it("porte l'USAGE : les deux cérémonies ne partagent jamais une clé", () => {
    expect(cleDuDefi("u1", "registration")).not.toBe(cleDuDefi("u1", "authentication"));
  });

  it("porte le SUJET : deux membres ne se volent pas leur défi", () => {
    expect(cleDuDefi("u1", "registration")).not.toBe(cleDuDefi("u2", "registration"));
  });

  it("garde le préfixe de famille, lisible dans un `redis-cli keys`", () => {
    expect(cleDuDefi("u1", "registration")).toBe("webauthn_chal:registration:u1");
  });

  it("la fenêtre est celle du code à usage unique : cinq minutes", () => {
    expect(DUREE_DU_DEFI_S).toBe(300);
  });
});

describe("compteurAcceptable — un compteur qui recule trahit une copie", () => {
  it("accepte une progression", () => {
    expect(compteurAcceptable(4, 5)).toBe(true);
    expect(compteurAcceptable(0, 1)).toBe(true);
  });

  it("refuse l'égalité et le recul (rejeu)", () => {
    expect(compteurAcceptable(5, 5)).toBe(false);
    expect(compteurAcceptable(5, 4)).toBe(false);
  });

  it("ACCEPTE zéro contre zéro : c'est le cas des clés synchronisées, et il est MAJORITAIRE", () => {
    expect(compteurAcceptable(0, 0)).toBe(true);
  });

  it("une clé qui comptait puis annonce zéro est refusée (la spécification le dit)", () => {
    expect(compteurAcceptable(5, 0)).toBe(false);
  });

  it("refuse ce qui n'est pas un nombre fini — un NaN ne passe aucune comparaison (défaut A224 lot 3)", () => {
    expect(compteurAcceptable(Number.NaN, 5)).toBe(false);
    expect(compteurAcceptable(5, Number.NaN)).toBe(false);
    expect(compteurAcceptable(5, Number.POSITIVE_INFINITY)).toBe(false);
  });

  it("énonce la MÊME règle que la bibliothèque installée (mesurée : counter > 0 || stocké > 0, puis strictement supérieur)", () => {
    // Table de vérité de `verifyAuthenticationResponse.js` lignes 177-183.
    const bibliotheque = (precedent: number, nouveau: number) => !((nouveau > 0 || precedent > 0) && nouveau <= precedent);
    for (const precedent of [0, 1, 5, 42]) {
      for (const nouveau of [0, 1, 5, 42, 43]) {
        expect(compteurAcceptable(precedent, nouveau)).toBe(bibliotheque(precedent, nouveau));
      }
    }
  });
});

describe("nomDeLaClef — le seul texte de cet objet que le membre lira", () => {
  it("garde le nom donné par le membre", () => {
    expect(nomDeLaClef("iPhone de Marven", "Cet appareil")).toBe("iPhone de Marven");
  });

  it("pose un nom lisible quand le membre n'en donne pas — JAMAIS un identifiant technique (D83)", () => {
    expect(nomDeLaClef(null, "Cet appareil")).toBe("Cet appareil");
    expect(nomDeLaClef(undefined, "Cet appareil")).toBe("Cet appareil");
    expect(nomDeLaClef("   ", "Cet appareil")).toBe("Cet appareil");
  });

  it("normalise les espaces plutôt que de les afficher", () => {
    expect(nomDeLaClef("  iPhone   de   Marven ", "x")).toBe("iPhone de Marven");
  });

  it("tronque : un nom de clé n'est pas un champ libre illimité", () => {
    expect(nomDeLaClef("a".repeat(200), "x")).toHaveLength(LONGUEUR_MAX_DU_NOM);
  });
});

describe("projeterLaClef — liste blanche, jamais un spread", () => {
  const clef = {
    id: "c1",
    name: "iPhone",
    deviceType: "multiDevice",
    backedUp: true,
    createdAt: new Date("2026-12-02T10:00:00.000Z"),
    lastUsedAt: null,
  };

  it("rend exactement les six champs du contrat", () => {
    expect(Object.keys(projeterLaClef(clef)).sort()).toEqual(["backedUp", "createdAt", "deviceType", "id", "lastUsedAt", "name"]);
  });

  it("écrit les dates en ISO (une Date dans un JSON dépend de l'implémentation)", () => {
    expect(projeterLaClef(clef).createdAt).toBe("2026-12-02T10:00:00.000Z");
    expect(projeterLaClef({ ...clef, lastUsedAt: new Date("2026-12-02T11:00:00.000Z") }).lastUsedAt).toBe("2026-12-02T11:00:00.000Z");
  });

  it("une clé jamais utilisée rend null, pas une date inventée", () => {
    expect(projeterLaClef(clef).lastUsedAt).toBeNull();
  });

  it("NE LAISSE SORTIR aucun des champs interdits, même si l'objet source les porte", () => {
    const avecDuTrop = { ...clef, publicKey: new Uint8Array([1, 2, 3]), counter: 7, credentialId: "AAAA", userId: "u1" };
    const projete = projeterLaClef(avecDuTrop) as Record<string, unknown>;
    for (const champ of CHAMPS_INTERDITS_AU_CLIENT) {
      expect(projete[champ]).toBeUndefined();
    }
  });

  it("la liste des champs interdits n'est pas vide — un balayage qui ne balaye rien est vert pour la pire raison", () => {
    expect(CHAMPS_INTERDITS_AU_CLIENT.length).toBeGreaterThanOrEqual(4);
  });
});

describe("restePlusAucuneClef — retirer sa dernière clé ne se REFUSE pas, il se DIT", () => {
  it("dit qu'il n'en reste aucune quand on retire la seule", () => {
    expect(restePlusAucuneClef(1)).toBe(true);
  });

  it("ne dit rien quand il en reste", () => {
    expect(restePlusAucuneClef(2)).toBe(false);
    expect(restePlusAucuneClef(7)).toBe(false);
  });

  it("une liste déjà vide est tolérée sans exploser (concurrence : deux révocations en vol)", () => {
    expect(restePlusAucuneClef(0)).toBe(true);
  });
});
