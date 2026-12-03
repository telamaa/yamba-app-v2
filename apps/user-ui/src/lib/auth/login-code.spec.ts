/**
 * login-code.spec.ts — les refus de la connexion par code, et la PARITÉ avec le téléphone
 * =========================================================================================
 * Deux sujets, et le second est celui qui coûte quand on l'oublie.
 *
 * ── ① LES RÈGLES DU SITE ───────────────────────────────────────────────────────────────
 * Trois familles de refus qui ne se traitent pas pareil : ce que l'écran de saisie dit
 * déjà, ce qui TERMINE le parcours (compte suspendu — le code était bon, D158 1C), et ce
 * qui vient du RÉSEAU (quota par IP). La liste est **fermée** : un code inconnu ne devient
 * jamais une clé, parce qu'un identifiant technique sous les yeux d'un Expéditeur est le
 * défaut D83.
 *
 * ── ② LA PARITÉ PORTE SUR LA RÈGLE, PAS SUR LE FICHIER ─────────────────────────────────
 * Le téléphone a son `lib/login-code-refus.ts`, le site garde son `auth-error-codes.ts` :
 * deux idiomes, **une seule règle**. La fiche confronte les deux listes en LISANT la source
 * du mobile — jamais un `import` : un import à travers la frontière des projets est une
 * **dépendance de build** (`test.dependsOn = ["^build"]`, 53,6 s mesurées en D93), et il
 * coupler­ait deux contrôles de CI.
 *
 * *Copier ce qui ne sert pas, c'est s'engager à maintenir ce qu'on n'utilise pas* — d'où
 * deux fichiers et non un jumeau à l'octet près. Mais alors il faut une fiche, sinon les
 * deux dérivent : c'est exactement ce qu'A224 a mesuré (D99→D102 ont corrigé le site sans
 * qu'aucune fiche ne le garde autrement que par ricochet).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  LOGIN_CODE_ENTRY_CODES,
  LOGIN_CODE_REFUSAL_CODES,
  isFatalLoginCodeRefusal,
  isLoginCodeEntryRefusal,
  loginCodeRefusalKey,
} from "./auth-error-codes";

describe("① un seul refus termine le parcours", () => {
  it("le compte suspendu, et lui seul", () => {
    expect(isFatalLoginCodeRefusal("ACCOUNT_SUSPENDED")).toBe(true);
    for (const code of [...LOGIN_CODE_ENTRY_CODES, "TOO_MANY_REQUESTS_FROM_IP", "WAT"]) {
      expect(isFatalLoginCodeRefusal(code)).toBe(false);
    }
    expect(isFatalLoginCodeRefusal(null)).toBe(false);
    expect(isFatalLoginCodeRefusal(undefined)).toBe(false);
  });
});

describe("① la liste des refus traduits est FERMÉE", () => {
  it("les deux codes connus rendent une clé du namespace `auth.login`", () => {
    expect(loginCodeRefusalKey("ACCOUNT_SUSPENDED")).toBe("errors.ACCOUNT_SUSPENDED");
    expect(loginCodeRefusalKey("TOO_MANY_REQUESTS_FROM_IP")).toBe("errors.TOO_MANY_REQUESTS_FROM_IP");
  });

  it("un code inconnu ne devient PAS une clé", () => {
    for (const inconnu of ["WAT", "P2002", "", "errors.evil", "INTERNAL_ERROR"]) {
      expect(loginCodeRefusalKey(inconnu)).toBeNull();
    }
    expect(loginCodeRefusalKey(null)).toBeNull();
    expect(loginCodeRefusalKey(undefined)).toBeNull();
    expect(loginCodeRefusalKey(42 as unknown as string)).toBeNull();
  });

  it("et les deux familles sont DISJOINTES : un refus appartient à un seul endroit", () => {
    for (const code of LOGIN_CODE_REFUSAL_CODES) expect(isLoginCodeEntryRefusal(code)).toBe(false);
    for (const code of LOGIN_CODE_ENTRY_CODES) expect(loginCodeRefusalKey(code)).toBeNull();
  });
});

describe("② parité des RÈGLES avec le téléphone", () => {
  const mobile = readFileSync(
    resolve(__dirname, "../../../../mobile/src/lib/login-code-refus.ts"),
    "utf8"
  );

  /** Les chaînes d'un tableau `const X = [...] as const` du fichier mobile. */
  const listeDuMobile = (nom: string): string[] => {
    const bloc = new RegExp(`export const ${nom} = \\[([^\\]]*)\\] as const;`).exec(mobile);
    if (bloc === null) throw new Error(`liste ${nom} introuvable dans le fichier du mobile`);
    return [...bloc[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  };

  it("le fichier du mobile a bien été lu (sinon la fiche compare du vide)", () => {
    expect(mobile).toContain("export function estFatal");
    expect(mobile.length).toBeGreaterThan(500);
  });

  it("les refus TRADUITS sont les mêmes des deux côtés", () => {
    expect(listeDuMobile("CODES_DE_REFUS_TRADUITS").sort()).toEqual([...LOGIN_CODE_REFUSAL_CODES].sort());
  });

  it("les refus laissés à l’écran de saisie sont les mêmes des deux côtés", () => {
    expect(listeDuMobile("CODES_DE_SAISIE").sort()).toEqual([...LOGIN_CODE_ENTRY_CODES].sort());
  });

  it("et le MÊME refus est fatal des deux côtés", () => {
    // La règle, pas le fichier : le mobile écrit `estFatal`, le site
    // `isFatalLoginCodeRefusal`. Ce qui doit coïncider, c'est le verdict.
    const fatalDuMobile = /export function estFatal\([^)]*\): boolean \{\s*return code === '([^']+)';/.exec(mobile);
    expect(fatalDuMobile).not.toBeNull();
    expect(isFatalLoginCodeRefusal(fatalDuMobile?.[1])).toBe(true);
  });
});

describe("② parité des LIBELLÉS : les deux fronts disent la même phrase", () => {
  const dico = (app: string, locale: string): Record<string, unknown> =>
    JSON.parse(
      readFileSync(resolve(__dirname, `../../../../${app}/messages/${locale}/auth.json`), "utf8")
    ) as Record<string, unknown>;
  const valeur = (racine: unknown, chemin: string): unknown =>
    chemin.split(".").reduce<unknown>((o, k) => (typeof o === "object" && o !== null ? (o as Record<string, unknown>)[k] : undefined), racine);

  it.each(["fr", "en"])("%s : le titre de l’écran de code est le MÊME mot pour mot", (locale) => {
    // **Vu à l'écran le 03/12** : le site affichait « Plus qu'une étape ! », le titre
    // générique écrit pour l'INSCRIPTION, là où le téléphone disait « Saisis ton code de
    // connexion ». Deux fronts corrigés dans la même passe avaient déjà divergé ainsi
    // (D99 bis) — et une fiche qui compare des RÈGLES sans comparer les MOTS ne l'attrape
    // pas. D102 avait pris deux chaînes anglaises inventées de la même façon.
    const site = valeur(dico("user-ui", locale), "login.codeTitle");
    const telephone = valeur(dico("mobile", locale), "loginCode.title");
    expect(typeof site).toBe("string");
    expect(site).toBe(telephone);
  });

  it.each(["fr", "en"])("%s : le libellé du geste d’entrée est le MÊME", (locale) => {
    expect(valeur(dico("user-ui", locale), "login.codeEntry")).toBe(
      valeur(dico("mobile", locale), "loginCode.entry")
    );
  });

  it.each(["fr", "en"])("%s : le refus de quota réseau dit la même chose", (locale) => {
    expect(valeur(dico("user-ui", locale), "login.errors.TOO_MANY_REQUESTS_FROM_IP")).toBe(
      valeur(dico("mobile", locale), "loginCode.errors.TOO_MANY_REQUESTS_FROM_IP")
    );
  });
});

describe("② parité du CONTRAT : les deux fronts appellent les mêmes routes", () => {
  const routeur = readFileSync(
    resolve(__dirname, "../../../../auth-service/src/routes/auth.router.ts"),
    "utf8"
  );
  const site = readFileSync(resolve(__dirname, "../../services/auth.api.ts"), "utf8");
  const mobileApi = readFileSync(resolve(__dirname, "../../../../mobile/src/lib/api/auth.api.ts"), "utf8");
  const routesMontees = new Set([...routeur.matchAll(/router\.post\("([^"]+)"/g)].map((m) => m[1]));

  it.each(["/auth/login/code/request", "/auth/login/code/verify", "/auth/login/code/resend"])(
    "%s : montée par le serveur, appelée par le SITE et par le TÉLÉPHONE",
    (route) => {
      expect(routesMontees.has(route)).toBe(true);
      expect(site).toContain(`"${route}"`);
      expect(mobileApi).toContain(`'${route}'`);
    }
  );

  it("mais la LIVRAISON des jetons diffère, et c'est voulu (A201)", () => {
    // Le site vit de cookies httpOnly, qu'un XSS ne peut pas lire. L'app n'a pas de magasin
    // de cookies et demande le corps. *Le même parcours, deux livraisons — décidées par un
    // en-tête, pas par le hasard.*
    const blocSite = /export async function verifyLoginCode\([\s\S]*?\n}/.exec(site)?.[0] ?? "";
    const blocMobile = /export async function verifyLoginCode\([\s\S]*?\n}/.exec(mobileApi)?.[0] ?? "";
    expect(blocSite).not.toContain("x-token-delivery");
    expect(blocMobile).toContain("'x-token-delivery': 'body'");
  });
});
