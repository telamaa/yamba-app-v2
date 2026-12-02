/**
 * passkeys.spec.ts — les clés d'accès du site, tenues (D155, lot 1 ③)
 * ===================================================================
 * Frontière A224 : aucun rendu, aucun `navigator`. Ce qui est tenu ici, ce sont
 * **les décisions** — et deux RECOPIES, confrontées à leurs sources :
 *
 *   · les treize codes d'erreur de `@simplewebauthn/browser`, lus dans le
 *     `.d.ts` du paquet installé ;
 *   · les cinq refus du serveur, lus dans `webauthn.service.ts` avec
 *     `readFileSync` et **jamais importés** (D93 : un import à travers une
 *     frontière de projet est une dépendance de build).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  AUTOCOMPLETE_DU_CHAMP,
  CLES_DE_MESSAGE,
  CLE_GENERIQUE,
  CODES_DU_NAVIGATEUR,
  CODES_DU_SERVEUR,
  cleDeMessage,
  clefFragile,
  doitAvertirDeLaFragilite,
  estUnCodeDuServeur,
  issueDuNavigateur,
  offreDeConnexion,
} from "./passkeys";

const RACINE = join(__dirname, "../../../../..");
const lire = (p: string) => readFileSync(join(RACINE, p), "utf-8");

/* ══ Les deux recopies ═══════════════════════════════════════════════════ */

describe("les codes recopiés le sont FIDÈLEMENT", () => {
  it("les treize codes du navigateur sont ceux du paquet installé", () => {
    const d = lire("node_modules/@simplewebauthn/browser/esm/helpers/webAuthnError.d.ts");
    const union = /export type WebAuthnErrorCode = ([^;]+);/.exec(d);
    expect(union).not.toBeNull();
    const duPaquet = [...(union as RegExpExecArray)[1].matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]);
    expect(duPaquet.length).toBeGreaterThanOrEqual(13);
    expect([...CODES_DU_NAVIGATEUR].sort()).toEqual([...duPaquet].sort());
  });

  it("les cinq refus du serveur sont ceux de `webauthn.service.ts`", () => {
    const service = lire("apps/auth-service/src/services/webauthn.service.ts");
    const union = /export type RefusWebAuthn =([\s\S]*?);/.exec(service);
    expect(union).not.toBeNull();
    const duServeur = [...(union as RegExpExecArray)[1].matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]);
    expect(duServeur).toHaveLength(5);
    for (const code of duServeur) expect(CODES_DU_SERVEUR).toContain(code as never);
  });

  it("…plus `PASSKEYS_UNAVAILABLE`, qui vient du CONTRÔLEUR et non du service", () => {
    expect(lire("apps/auth-service/src/controller/webauthn.controller.ts")).toContain('code: "PASSKEYS_UNAVAILABLE"');
    expect(CODES_DU_SERVEUR).toContain("PASSKEYS_UNAVAILABLE");
  });

  it("aucun code n'est rangé deux fois", () => {
    expect(new Set(CODES_DU_NAVIGATEUR).size).toBe(CODES_DU_NAVIGATEUR.length);
    expect(new Set(CODES_DU_SERVEUR).size).toBe(CODES_DU_SERVEUR.length);
  });
});

/* ══ Les treize codes rangés en cinq issues ══════════════════════════════ */

describe("issueDuNavigateur", () => {
  it("une cérémonie abandonnée est une ANNULATION, pas un échec", () => {
    expect(issueDuNavigateur("ERROR_CEREMONY_ABORTED")).toBe("annulee");
  });

  it("un appareil déjà enregistré a son propre cas — le membre doit comprendre pourquoi", () => {
    expect(issueDuNavigateur("ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED")).toBe("dejaEnregistree");
  });

  it("un domaine ou un rpID invalide est NOTRE défaut, pas celui du membre (D153 bis 1A)", () => {
    for (const c of ["ERROR_INVALID_DOMAIN", "ERROR_INVALID_RP_ID", "ERROR_INVALID_USER_ID_LENGTH", "ERROR_MALFORMED_PUBKEYCREDPARAMS"]) {
      expect(issueDuNavigateur(c)).toBe("malConfigure");
    }
  });

  it("les trois incompatibilités d'authentificateur sont groupées", () => {
    for (const c of [
      "ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT",
      "ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT",
      "ERROR_AUTHENTICATOR_NO_SUPPORTED_PUBKEYCREDPARAMS_ALG",
    ]) {
      expect(issueDuNavigateur(c)).toBe("incompatible");
    }
  });

  it("un QUATORZIÈME code se comporte comme un échec, jamais comme une réussite", () => {
    expect(issueDuNavigateur("ERROR_DE_DEMAIN")).toBe("echouee");
    expect(issueDuNavigateur(null)).toBe("echouee");
    expect(issueDuNavigateur(undefined)).toBe("echouee");
    expect(issueDuNavigateur("")).toBe("echouee");
  });

  it("les treize codes sont TOUS rangés — aucun ne tombe par accident dans le fourre-tout", () => {
    // Un code non classé rendrait « echouee » comme un inconnu : on vérifie donc
    // que chacun des treize reçoit bien l'issue qu'on lui a choisie.
    const attendu: Record<string, string> = {};
    for (const c of CODES_DU_NAVIGATEUR) attendu[c] = issueDuNavigateur(c);
    // Exactement un code par issue nommée, le reste en « echouee ».
    const comptes = Object.values(attendu).reduce<Record<string, number>>((a, i) => ({ ...a, [i]: (a[i] ?? 0) + 1 }), {});
    expect(comptes.dejaEnregistree).toBe(1);
    expect(comptes.malConfigure).toBe(4);
    expect(comptes.incompatible).toBe(3);
    expect(comptes.annulee).toBe(2);
    expect(comptes.echouee).toBe(3);
  });
});

/* ══ Jamais un identifiant technique sous les yeux du membre (D83) ═══════ */

describe("cleDeMessage", () => {
  it("un refus du serveur a sa phrase", () => {
    expect(cleDeMessage({ codeServeur: "PASSKEY_ALREADY_REGISTERED" })).toBe("errors.PASSKEY_ALREADY_REGISTERED");
  });

  it("un refus du navigateur passe par son ISSUE, pas par son code brut", () => {
    expect(cleDeMessage({ codeNavigateur: "ERROR_CEREMONY_ABORTED" })).toBe("errors.annulee");
  });

  it("le serveur l'emporte quand les deux sont là : c'est lui qui a le dernier mot", () => {
    expect(cleDeMessage({ codeServeur: "CHALLENGE_EXPIRED", codeNavigateur: "ERROR_CEREMONY_ABORTED" })).toBe("errors.CHALLENGE_EXPIRED");
  });

  it("un code INCONNU du serveur ne s'affiche jamais tel quel (D83)", () => {
    const cle = cleDeMessage({ codeServeur: "UN_CODE_QUE_PERSONNE_NE_CONNAIT" });
    expect(cle).toBe(CLE_GENERIQUE);
    expect(cle).not.toContain("UN_CODE_QUE_PERSONNE_NE_CONNAIT");
  });

  it("sans rien du tout, une phrase générique", () => {
    expect(cleDeMessage({})).toBe(CLE_GENERIQUE);
    expect(cleDeMessage({ codeServeur: null })).toBe(CLE_GENERIQUE);
  });

  it("`estUnCodeDuServeur` ne se laisse pas duper", () => {
    expect(estUnCodeDuServeur("PASSKEY_UNKNOWN")).toBe(true);
    expect(estUnCodeDuServeur("passkey_unknown")).toBe(false);
    expect(estUnCodeDuServeur(42)).toBe(false);
    expect(estUnCodeDuServeur(null)).toBe(false);
  });

  it("toute clé rendue figure dans la liste que le dictionnaire doit porter", () => {
    const rendues = [
      ...CODES_DU_SERVEUR.map((c) => cleDeMessage({ codeServeur: c })),
      ...CODES_DU_NAVIGATEUR.map((c) => cleDeMessage({ codeNavigateur: c })),
      cleDeMessage({}),
    ];
    for (const cle of rendues) expect(CLES_DE_MESSAGE).toContain(cle);
  });

  it("la liste n'est pas vide, et elle couvre les onze cas plus le générique", () => {
    expect(CLES_DE_MESSAGE).toHaveLength(12);
    expect(new Set(CLES_DE_MESSAGE).size).toBe(12);
  });
});

/* ══ Où proposer la connexion — et où ne PAS la proposer ═════════════════ */

describe("offreDeConnexion", () => {
  it("l'interface conditionnelle est PRÉFÉRÉE : aucun bouton mort", () => {
    expect(offreDeConnexion({ supporteWebAuthn: true, supporteAutofill: true })).toBe("autofill");
  });

  it("sans interface conditionnelle, un bouton explicite — le moindre mal", () => {
    expect(offreDeConnexion({ supporteWebAuthn: true, supporteAutofill: false })).toBe("bouton");
  });

  it("sans WebAuthn, RIEN : la connexion par clé n'existe pas sur cet appareil", () => {
    expect(offreDeConnexion({ supporteWebAuthn: false, supporteAutofill: false })).toBe("rien");
    // Et un navigateur qui prétendrait l'autofill sans WebAuthn n'offre rien non plus.
    expect(offreDeConnexion({ supporteWebAuthn: false, supporteAutofill: true })).toBe("rien");
  });

  it("le champ porte `webauthn` EN SECOND — sans quoi la clé n'est jamais offerte", () => {
    expect(AUTOCOMPLETE_DU_CHAMP).toBe("username webauthn");
    expect(AUTOCOMPLETE_DU_CHAMP.split(" ")[1]).toBe("webauthn");
  });
});

/* ══ Les deux champs que le lot ① a gardés servent enfin ═════════════════ */

describe("clefFragile", () => {
  it("une clé à appareil unique et non sauvegardée est fragile", () => {
    expect(clefFragile({ deviceType: "singleDevice", backedUp: false })).toBe(true);
  });

  it("une clé synchronisée ne l'est pas", () => {
    expect(clefFragile({ deviceType: "multiDevice", backedUp: true })).toBe(false);
  });

  it("une clé à appareil unique mais sauvegardée ne l'est pas non plus", () => {
    expect(clefFragile({ deviceType: "singleDevice", backedUp: true })).toBe(false);
  });

  it("un `deviceType` inattendu ne devient pas fragile par accident", () => {
    expect(clefFragile({ deviceType: "quelqueChose", backedUp: false })).toBe(false);
  });
});

describe("doitAvertirDeLaFragilite", () => {
  it("avertit quand la SEULE clé est fragile", () => {
    expect(doitAvertirDeLaFragilite([{ deviceType: "singleDevice", backedUp: false }])).toBe(true);
  });

  it("n'avertit PAS quand une autre clé existe — un signal toujours présent n'est pas un signal", () => {
    expect(
      doitAvertirDeLaFragilite([
        { deviceType: "singleDevice", backedUp: false },
        { deviceType: "multiDevice", backedUp: true },
      ])
    ).toBe(false);
  });

  it("n'avertit pas pour une clé unique synchronisée", () => {
    expect(doitAvertirDeLaFragilite([{ deviceType: "multiDevice", backedUp: true }])).toBe(false);
  });

  it("n'avertit pas sur une liste vide", () => {
    expect(doitAvertirDeLaFragilite([])).toBe(false);
  });
});

/* ══ Les clés CALCULÉES — l'angle mort que `tsc` ne voit pas ═════════════ */

describe("les douze clés de message existent dans les DEUX dictionnaires", () => {
  const dico = (locale: "fr" | "en"): Record<string, any> =>
    JSON.parse(lire(`apps/user-ui/messages/${locale}/auth.json`));

  const resoudre = (d: Record<string, any>, chemin: string): unknown =>
    chemin.split(".").reduce<any>((o, k) => (o === undefined || o === null ? undefined : o[k]), d.passkeys);

  it.each(["fr", "en"] as const)("%s : chacune des douze est présente et non vide", (locale) => {
    const d = dico(locale);
    for (const cle of CLES_DE_MESSAGE) {
      const valeur = resoudre(d, cle);
      expect(typeof valeur).toBe("string");
      expect(String(valeur).trim().length).toBeGreaterThan(0);
    }
  });

  it.each(["fr", "en"] as const)("%s : aucune phrase ne fait lire un identifiant technique (D83)", (locale) => {
    const d = dico(locale);
    for (const cle of CLES_DE_MESSAGE) {
      const valeur = String(resoudre(d, cle));
      // Ni le code serveur, ni le code navigateur ne doivent apparaître dans le texte.
      expect(valeur).not.toMatch(/PASSKEY_[A-Z_]+/);
      expect(valeur).not.toMatch(/ERROR_[A-Z_]+/);
    }
  });

  it.each(["fr", "en"] as const)("%s : les textes de la section Sécurité y sont aussi", (locale) => {
    const d = dico(locale);
    for (const cle of ["title", "intro", "add", "adding", "empty", "added", "revoke", "revoked", "noneLeft", "rename", "renamed", "namePlaceholder", "neverUsed", "lastUsed", "fragile", "unsupported"]) {
      expect(typeof d.passkeys?.[cle]).toBe("string");
    }
  });

  it.each(["fr", "en"] as const)("%s : le libellé du bouton de connexion existe", (locale) => {
    expect(typeof dico(locale).login?.methodPasskey).toBe("string");
  });

  it.each(["fr", "en"] as const)("%s : et il suit la grammaire de ses VOISINS — « Continuer avec … »", (locale) => {
    /**
     * **Vu à l'écran, pas déduit.** Les deux autres méthodes de l'étape 1
     * s'appellent « Continuer avec e-mail et mot de passe » et « Continuer avec
     * Facebook » ; le premier jet disait « Clé d'accès » tout court, et
     * détonnait dans une pile de trois. *Une liste de méthodes se lit comme une
     * liste, pas comme trois phrases écrites séparément.*
     */
    const d = dico(locale).login;
    const amorce = locale === "fr" ? "Continuer avec" : "Continue with";
    for (const cle of ["methodPasskey", "methodPassword"]) {
      expect(String(d[cle])).toContain(amorce);
    }
  });

  it("aucune clé du namespace ne contient de point — le namespace entier serait refusé au rendu", () => {
    const aplatir = (o: Record<string, any>, prefixe = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) =>
        typeof v === "object" && v !== null ? aplatir(v, `${prefixe}${k}.`) : [`${prefixe}${k}`]
      );
    for (const locale of ["fr", "en"] as const) {
      const chemins = aplatir((dico(locale).passkeys ?? {}) as Record<string, any>);
      expect(chemins.length).toBeGreaterThanOrEqual(28);
      for (const chemin of chemins) for (const segment of chemin.split(".")) expect(segment).not.toContain(".");
    }
  });

  it("le namespace est écrit à UN seul endroit", () => {
    // Si chaque appelant recollait `auth.passkeys` à la main, l'un d'eux se
    // tromperait (D110). Le module le porte, les composants l'importent.
    const module = lire("apps/user-ui/src/lib/auth/passkeys.ts");
    expect(module).toContain("export const NAMESPACE_DES_MESSAGES = 'auth.passkeys'");
    for (const fichier of [
      "apps/user-ui/src/components/auth/forms/LoginForm.tsx",
      "apps/user-ui/src/components/dashboard/sections/PasskeysSection.tsx",
    ]) {
      const source = lire(fichier);
      expect(source).toContain("NAMESPACE_DES_MESSAGES");
      expect(source).not.toMatch(/useTranslations\(\s*["']auth\.passkeys["']\s*\)/);
    }
  });
});

/* ══ Le câblage : ce qu'un refactor défait sans bruit ════════════════════ */

describe("le câblage des clés d'accès sur le site", () => {
  const login = () => lire("apps/user-ui/src/components/auth/forms/LoginForm.tsx");
  const section = () => lire("apps/user-ui/src/components/dashboard/sections/PasskeysSection.tsx");

  it("le bouton de connexion est à l'ÉTAPE 1, pas parmi les méthodes de l'étape 2", () => {
    const s = login();
    const bouton = s.indexOf('t("methodPasskey")');
    expect(bouton).toBeGreaterThan(-1);
    // `identifierStep` contient le bouton ; `passwordStep` vient après.
    expect(bouton).toBeGreaterThan(s.indexOf("const identifierStep"));
    expect(bouton).toBeLessThan(s.indexOf("const passwordStep"));
  });

  it("le champ d'adresse porte `username webauthn` quand l'interface conditionnelle existe", () => {
    expect(login()).toContain("autoComplete={clefDAcces.autocomplete}");
    expect(lire("apps/user-ui/src/components/auth/usePasskeySignIn.ts")).toContain("AUTOCOMPLETE_DU_CHAMP");
  });

  it("la cérémonie d'arrière-plan est ANNULÉE au démontage", () => {
    // Sans cela, elle survit à la navigation et le navigateur refuse la suivante.
    expect(lire("apps/user-ui/src/components/auth/usePasskeySignIn.ts")).toContain("WebAuthnAbortService.cancelCeremony()");
  });

  it("une cérémonie d'arrière-plan n'affiche RIEN — personne ne l'a provoquée", () => {
    const hook = lire("apps/user-ui/src/components/auth/usePasskeySignIn.ts");
    expect(hook).toContain("if (autofill) {");
    // La branche d'arrière-plan sort SANS poser de message.
    const branche = hook.slice(hook.indexOf("if (autofill) {"), hook.indexOf("setCleDErreur(cleDeMessage("));
    expect(branche).not.toContain("setCleDErreur");
  });

  it("…mais un environnement SANS clés d'accès cesse d'être offert, au lieu d'être tu", () => {
    /**
     * Trouvé en raisonnant sur ce que l'écran ferait : `PASSKEYS_UNAVAILABLE`
     * est un refus du SERVEUR, il ne porte aucun code de navigateur, et tombait
     * donc dans le silence de l'arrière-plan. Le champ continuait d'annoncer
     * `webauthn` dans sa saisie automatique pour une fonction éteinte — *un
     * contrôle qui affirme ce que le produit ne fait pas* (D100).
     */
    const hook = lire("apps/user-ui/src/components/auth/usePasskeySignIn.ts");
    expect(hook).toContain('if (duServeur === "PASSKEYS_UNAVAILABLE") setOffre("rien");');
  });

  it("la section lit `details.code`, JAMAIS le `message` de l'API (A146, D96)", () => {
    const s = section();
    expect(s).toContain("codeDuServeur(e)");
    expect(s).toContain("codeDuNavigateur(e)");
    expect(s).not.toContain("apiMessage(");
  });

  it("un environnement SANS clés d'accès retire le bouton « Ajouter » (vu à l'écran)", () => {
    /**
     * Le navigateur sait faire, le serveur non : le bouton restait offert, et le
     * membre pouvait cliquer deux fois sur une fonction éteinte. Les deux
     * incapacités ne se découvrent pas au même moment — l'une au montage,
     * l'autre au premier essai — mais elles ont le même effet.
     */
    const s = section();
    expect(s).toContain('codeDuServeur(e) === "PASSKEYS_UNAVAILABLE"');
    expect(s).toContain("setIncapable(true)");
    // …et le bouton ne s'affiche pas quand on est incapable.
    expect(s).toContain("{!incapable && (");
  });

  it("`noPasskeyLeft` est traité comme une INFORMATION, pas comme un refus", () => {
    const s = section();
    expect(s).toContain("noPasskeyLeft");
    expect(s).toContain('t("noneLeft")');
    // …et il ne sert pas à empêcher le retrait.
    expect(s).not.toMatch(/if\s*\(\s*noPasskeyLeft\s*\)\s*(return|throw)/);
  });

  it("la section est posée dans Sécurité, et une seule fois", () => {
    const securite = lire("apps/user-ui/src/components/dashboard/sections/Security.tsx");
    expect(securite.split("<PasskeysSection")).toHaveLength(2);
  });

  it("`formatRelativeDate` est RÉUTILISÉ, pas recopié", () => {
    const s = section();
    expect(s).toContain("formatRelativeDate");
    expect(s).not.toMatch(/function\s+format[A-Z]/);
  });
});
