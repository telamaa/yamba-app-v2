/**
 * otp-empreinte.spec.ts — un code à usage unique est un secret, et cela se tient (D157)
 * ==================================================================================
 * Ces fiches ne vérifient pas SHA-256 : `node:crypto` est éprouvé. Elles tiennent
 * **les propriétés que ce dépôt a décidées** — et surtout celles qui
 * disparaîtraient dans un refactor « cohérent » :
 *
 *   · le code NU ne sort jamais du module ;
 *   · l'empreinte est liée à SA demande, pas seulement au code ;
 *   · la comparaison ne LÈVE jamais, même sur une valeur corrompue ;
 *   · le poivre REFUSE de retomber sur une constante ;
 *   · l'expiration est décidée par le serveur, en UTC.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  OTP_DIGITS,
  empreindreLeCode,
  empreintesEgales,
  expirationEnIso,
  resoudreLePoivre,
  secondesRestantes,
  tirerUnCode,
} from "./otp-empreinte";

/**
 * **TOUT DÉTECTEUR DE SOURCE PASSE PAR ICI, ET CE N'EST PAS UNE PRÉCAUTION.**
 *
 * La première version de ce fichier interdisait `Math.random` dans
 * `otp-empreinte.ts` — et a rougi sur le commentaire qui explique *pourquoi* on ne
 * l'utilise pas. C'est la **huitième** occurrence ce mois-ci de « viser une
 * orthographe au lieu d'un usage », et la deuxième en trois heures (D156 l'avait
 * trouvée sur `WebView`, et la leçon était écrite).
 *
 * *Écrire la leçon ne l'a pas empêchée.* Ce qui l'empêche, c'est que lire une
 * source SANS la dépouiller ne soit plus possible dans ce fichier : il n'y a
 * qu'une fonction de lecture, et elle dépouille. Une vérification qui veut
 * justement lire un commentaire le dit en nommant `lireAvecCommentaires`.
 */
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");

const lireLeCode = (chemin: string) => sansCommentaires(readFileSync(join(__dirname, chemin), "utf-8"));
const lireAvecCommentaires = (chemin: string) => readFileSync(join(__dirname, chemin), "utf-8");

const POIVRE = Buffer.from("poivre-de-fiche-32-octets-exactement", "utf8");
const AUTRE_POIVRE = Buffer.from("un-poivre-different-pour-la-fiche-ab", "utf8");

/* ══ Le tirage ═══════════════════════════════════════════════════════════ */

describe("tirerUnCode", () => {
  it("rend six chiffres, et le contrat le dit", () => {
    expect(OTP_DIGITS).toBe(6);
    for (let i = 0; i < 200; i += 1) {
      expect(tirerUnCode()).toMatch(/^[0-9]{6}$/);
    }
  });

  it("ne rend JAMAIS un code à zéro de tête", () => {
    // Un zéro de tête, c'est un code à cinq chiffres pour qui le recopie — et un
    // dixième d'espace de tirage en moins.
    for (let i = 0; i < 500; i += 1) {
      expect(tirerUnCode().startsWith("0")).toBe(false);
    }
  });

  it("couvre l'espace : 500 tirages ne donnent pas deux fois la même valeur en majorité", () => {
    // Un générateur cassé (constante, compteur, Math.random mal semé) se voit ici.
    const vus = new Set<string>();
    for (let i = 0; i < 500; i += 1) vus.add(tirerUnCode());
    // 500 tirages dans 900 000 valeurs : les collisions sont quasi impossibles.
    expect(vus.size).toBeGreaterThan(495);
  });

  it("s'appuie sur le CSPRNG du système, pas sur `Math.random`", () => {
    const source = lireLeCode("otp-empreinte.ts");
    expect(source).toContain("crypto.randomInt(");
    expect(source).not.toContain("Math.random");
  });

  it("…et la RAISON est écrite — ce qui se cherche dans les commentaires, pas dans le code", () => {
    /**
     * Les deux vérifications ci-dessus et celle-ci visent deux choses
     * différentes dans deux sources différentes : *un détecteur cherche dans le
     * CODE, une vérification « la raison est écrite » cherche dans les
     * COMMENTAIRES.* Les mélanger est le défaut qui a rougi ce fichier.
     */
    const avecCommentaires = lireAvecCommentaires("otp-empreinte.ts");
    expect(avecCommentaires).toContain("Math.random");
    expect(avecCommentaires).toMatch(/cryptographiquement s[ûu]r/i);
  });
});

/* ══ Le poivre ═══════════════════════════════════════════════════════════ */

describe("resoudreLePoivre", () => {
  it("préfère `OTP_PEPPER` quand il existe", () => {
    const p = resoudreLePoivre({ OTP_PEPPER: "mon-poivre", ACCESS_TOKEN_SECRET: "autre" });
    expect(p.toString("utf8")).toBe("mon-poivre");
  });

  it("tolère les espaces autour de la valeur d'environnement", () => {
    expect(resoudreLePoivre({ OTP_PEPPER: "  mon-poivre  " }).toString("utf8")).toBe("mon-poivre");
  });

  it("à défaut, DÉRIVE d'`ACCESS_TOKEN_SECRET` — et la dérivation est stable", () => {
    const a = resoudreLePoivre({ ACCESS_TOKEN_SECRET: "secret-maitre" });
    const b = resoudreLePoivre({ ACCESS_TOKEN_SECRET: "secret-maitre" });
    expect(a.equals(b)).toBe(true);
    expect(a).toHaveLength(32);
    // …et ce n'est PAS le secret maître recopié : un poivre égal au secret
    // maître ferait d'une fuite de Redis une fuite de la signature des jetons.
    expect(a.toString("utf8")).not.toBe("secret-maitre");
  });

  it("deux secrets maîtres différents donnent deux poivres différents", () => {
    const a = resoudreLePoivre({ ACCESS_TOKEN_SECRET: "maitre-a" });
    const b = resoudreLePoivre({ ACCESS_TOKEN_SECRET: "maitre-b" });
    expect(a.equals(b)).toBe(false);
  });

  it("REFUSE de retomber sur une constante quand il n'y a ni l'un ni l'autre (A220)", () => {
    // Un poivre constant n'est pas un poivre, c'est un mot de passe public.
    expect(() => resoudreLePoivre({})).toThrow(/poivre/i);
    expect(() => resoudreLePoivre({ OTP_PEPPER: "   ", ACCESS_TOKEN_SECRET: "" })).toThrow();
  });
});

/* ══ L'empreinte ═════════════════════════════════════════════════════════ */

describe("empreindreLeCode", () => {
  const base = { scope: "login", sujet: "jo@yamba.app", code: "123456", poivre: POIVRE };

  it("ne contient PAS le code — c'est tout l'objet du lot", () => {
    const e = empreindreLeCode(base);
    expect(e).not.toContain("123456");
    expect(e).toMatch(/^[0-9a-f]{64}$/); // SHA-256, hexadécimal
  });

  it("est stable : même entrée, même empreinte", () => {
    expect(empreindreLeCode(base)).toBe(empreindreLeCode({ ...base }));
  });

  it("CHANGE avec le code", () => {
    expect(empreindreLeCode({ ...base, code: "123457" })).not.toBe(empreindreLeCode(base));
  });

  it("CHANGE avec le scope — un code d'inscription ne vérifie pas une connexion", () => {
    expect(empreindreLeCode({ ...base, scope: "register" })).not.toBe(empreindreLeCode(base));
  });

  it("CHANGE avec le sujet — un code ne vaut que pour SON adresse", () => {
    expect(empreindreLeCode({ ...base, sujet: "autre@yamba.app" })).not.toBe(empreindreLeCode(base));
  });

  it("CHANGE avec le poivre — un condensat volé sans le poivre ne sert à rien", () => {
    expect(empreindreLeCode({ ...base, poivre: AUTRE_POIVRE })).not.toBe(empreindreLeCode(base));
  });

  it("ne confond pas deux découpages — la confusion de préfixe est fermée", () => {
    /**
     * Sans séparateur, `('ab', 'c', '123456')` et `('a', 'bc', '123456')`
     * donneraient la même chaîne canonique. Le séparateur est un caractère
     * qu'aucune des trois parties ne peut contenir.
     */
    const a = empreindreLeCode({ scope: "ab", sujet: "c", code: "123456", poivre: POIVRE });
    const b = empreindreLeCode({ scope: "a", sujet: "bc", code: "123456", poivre: POIVRE });
    expect(a).not.toBe(b);
  });
});

/* ══ La comparaison ══════════════════════════════════════════════════════ */

describe("empreintesEgales", () => {
  const e = empreindreLeCode({ scope: "login", sujet: "jo@yamba.app", code: "123456", poivre: POIVRE });

  it("reconnaît deux empreintes identiques", () => {
    expect(empreintesEgales(e, e)).toBe(true);
  });

  it("refuse deux empreintes différentes", () => {
    const autre = empreindreLeCode({ scope: "login", sujet: "jo@yamba.app", code: "654321", poivre: POIVRE });
    expect(empreintesEgales(e, autre)).toBe(false);
  });

  it("NE LÈVE PAS sur des longueurs différentes — `timingSafeEqual` le ferait", () => {
    /**
     * `crypto.timingSafeEqual` jette quand les tampons n'ont pas la même
     * longueur, et une exception sort AVANT le moindre octet comparé : c'est un
     * canal temporel déguisé. La longueur est donc gardée en amont.
     */
    expect(() => empreintesEgales(e, "trop-court")).not.toThrow();
    expect(empreintesEgales(e, "trop-court")).toBe(false);
  });

  it("refuse `null`, `undefined` et la chaîne vide sans lever", () => {
    for (const mauvais of [null, undefined, ""]) {
      expect(() => empreintesEgales(e, mauvais)).not.toThrow();
      expect(empreintesEgales(e, mauvais)).toBe(false);
      expect(empreintesEgales(mauvais, e)).toBe(false);
    }
  });

  it("refuse deux valeurs vides — « rien » n'est pas égal à « rien » ici", () => {
    // Sinon une clé Redis corrompue en chaîne vide validerait un code vide.
    expect(empreintesEgales("", "")).toBe(false);
  });

  it("passe bien par `timingSafeEqual`, et pas par `===`", () => {
    expect(lireLeCode("otp-empreinte.ts")).toContain("crypto.timingSafeEqual(");
  });
});

/* ══ L'expiration — HORLOGE SIMULÉE ══════════════════════════════════════ */

describe("expirationEnIso / secondesRestantes", () => {
  const T0 = Date.UTC(2026, 11, 2, 22, 0, 0); // 02/12/2026 22:00:00 UTC

  it("rend une date ISO en UTC — un horodatage sans fuseau s'interprète mal", () => {
    const iso = expirationEnIso(T0, 600);
    expect(iso).toBe("2026-12-02T22:10:00.000Z");
    expect(iso.endsWith("Z")).toBe(true);
  });

  it("dix minutes font bien dix minutes", () => {
    expect(Date.parse(expirationEnIso(T0, 600)) - T0).toBe(600_000);
  });

  it("à 9:59 le code est encore valable, à 10:01 il ne l'est plus", () => {
    const iso = expirationEnIso(T0, 600);
    expect(secondesRestantes(iso, T0 + 599_000)).toBe(1);
    expect(secondesRestantes(iso, T0 + 600_000)).toBe(0);
    expect(secondesRestantes(iso, T0 + 601_000)).toBe(0);
  });

  it("ne rend JAMAIS un nombre négatif", () => {
    const iso = expirationEnIso(T0, 600);
    expect(secondesRestantes(iso, T0 + 3_600_000)).toBe(0);
  });

  it("une date illisible rend zéro plutôt que NaN (A224 lot 3)", () => {
    // Toute comparaison avec NaN est fausse : un compte à rebours à NaN
    // s'afficherait « encore NaN:NaN » et ne finirait jamais.
    expect(secondesRestantes("pas-une-date", T0)).toBe(0);
    expect(secondesRestantes("", T0)).toBe(0);
  });

  it("l'horloge de l'APPAREIL n'a aucun effet : seule la date du serveur compte", () => {
    /**
     * C'est la propriété centrale de D157 1E. On simule un appareil en avance
     * d'une heure : les secondes restantes sont calculées à partir de
     * `expiresAt`, donc un appareil décalé voit simplement un autre « reste »,
     * mais le SERVEUR, lui, n'a pas changé d'avis.
     */
    const iso = expirationEnIso(T0, 600);
    const appareilEnAvance = T0 + 3_600_000;
    expect(secondesRestantes(iso, appareilEnAvance)).toBe(0);
    // …et la date d'expiration elle-même est inchangée.
    expect(iso).toBe("2026-12-02T22:10:00.000Z");
  });

  it("fonctionne sous `jest.useFakeTimers` — l'horloge est injectable", () => {
    jest.useFakeTimers().setSystemTime(new Date(T0));
    const iso = expirationEnIso(Date.now(), 600);
    expect(iso).toBe("2026-12-02T22:10:00.000Z");
    jest.setSystemTime(new Date(T0 + 599_000));
    expect(secondesRestantes(iso, Date.now())).toBe(1);
    jest.setSystemTime(new Date(T0 + 601_000));
    expect(secondesRestantes(iso, Date.now())).toBe(0);
    jest.useRealTimers();
  });
});

/* ══ Le moteur partagé : ce qu'un refactor ne doit pas défaire ════════════ */

describe("le moteur OTP partagé est bien branché sur le condensat", () => {
  const moteur = () => lireLeCode("auth.helper.ts");

  it("n'écrit PLUS le code nu dans Redis", () => {
    const s = moteur();
    // L'ancienne ligne : redis.set(keys.otp(scope, emailKey), otp, "EX", …)
    expect(s).not.toMatch(/redis\.set\(\s*keys\.otp\([^)]*\),\s*otp\b/);
    expect(s).toContain("empreindreLeCode(");
  });

  it("ne compare PLUS avec `===`", () => {
    const s = moteur();
    expect(s).not.toContain("storedOtp === otp");
    expect(s).toContain("empreintesEgales(");
  });

  it("ne tire PLUS le code lui-même — le tirage vit dans un seul endroit", () => {
    expect(moteur()).not.toContain("crypto.randomInt(");
  });

  it("n'interpole le code dans AUCUNE chaîne (journaux, messages, `details`)", () => {
    /**
     * A146 : *ne jamais mettre dans un `details` à côté d'un code ce qui n'est
     * pas destiné au client.* Et un code dans un `console.log` est un code dans
     * les journaux de production.
     */
    const s = moteur();
    for (const motif of ["${otp}", "${code}", "${storedOtp}", "${empreinte}"]) {
      expect(s).not.toContain(motif);
    }
  });

  it("les CINQ parcours partagent le même moteur — un seul standard", () => {
    const s = moteur();
    /**
     * **Le titre disait CINQ et la boucle en balayait QUATRE.** Le commentaire
     * promettait le cinquième « avec sa PR » : `login_code` est arrivé avec
     * D158, et personne n'est revenu ici — *une fiche qui annonce un chiffre
     * qu'elle ne tient pas rassure exactement autant qu'une fiche juste.*
     *
     * La liste est donc LUE sur le type, pas recopiée : un sixième scope ajouté
     * à `OtpScope` sans passer par le moteur rougit, et aucun commentaire ne
     * peut plus promettre un balayage à venir.
     */
    const scopes = (s.match(/^(?:export )?type OtpScope =[^;]+;/m) ?? [""])[0]
      .match(/"([a-z_]+)"/g)
      ?.map((g) => g.slice(1, -1)) ?? [];

    expect(scopes.length).toBeGreaterThanOrEqual(5);
    for (const scope of scopes) {
      expect(s).toContain(`sendOtpScoped("${scope}"`);
    }
  });

  it("`sendOtpScoped` rend `expiresAt`, et l'envoi part AVANT l'écriture", () => {
    const s = moteur();
    expect(s).toContain("Promise<{ expiresAt: string }>");
    const debut = s.indexOf("const sendOtpScoped");
    const corps = s.slice(debut, s.indexOf("/**", debut + 10));
    /**
     * **Cette fiche avait raison, et elle était insuffisante.** L'ordre était
     * bien celui-là — et il ne protégeait rien, parce que `sendAuthEmail` ne
     * jette jamais : il REND `false`, et la valeur était jetée. *Une fiche qui
     * lit l'ordre des lignes ne peut pas voir qu'une valeur rendue est
     * ignorée.* L'effet est tenu par `otp-envoi-decide.spec.ts` ; l'ordre reste
     * gardé ici, parce qu'il est ce qui rend l'exception utile.
     */
    expect(corps.indexOf("sendAuthEmail(")).toBeLessThan(corps.indexOf("redis.set(keys.otp("));
  });
});

describe("les routes qui envoient un code disent QUAND il expire", () => {
  const lire = (p: string) => lireLeCode(join("..", p));

  it("l'inscription et son renvoi rendent `expiresAt`", () => {
    const s = lire("controller/auth.controller.ts");
    expect(s.split("expiresAt").length - 1).toBeGreaterThanOrEqual(4);
  });

  it("« mot de passe oublié » le rend MÊME SI le compte n'existe pas", () => {
    /**
     * Ce parcours envoie en arrière-plan pour répondre en un temps constant
     * (ANO-API-08) : il ne peut pas attendre la valeur de l'envoi. Elle est donc
     * calculée — **et rendue dans les deux cas**, sinon la présence du champ
     * serait l'oracle que tout le parcours s'applique à fermer.
     */
    const s = lire("controller/auth.controller.ts");
    expect(s).toContain("expiresAt: expirationDuCode()");
    const bloc = s.slice(s.indexOf("requestPasswordResetOtp"), s.indexOf("verifyPasswordResetOtp"));
    expect(bloc).toContain("expirationDuCode()");
    // …et la réponse n'est PAS conditionnée par l'existence du compte.
    const reponse = bloc.slice(bloc.indexOf("return res.status(200)"));
    expect(reponse).not.toContain("user ?");
  });

  it("la fenêtre sudo et le changement d'adresse le rendent aussi", () => {
    expect(lire("controller/privacy.controller.ts")).toContain("expiresAt");
    expect(lire("controller/account.controller.ts")).toContain("expiresAt");
  });

  it("le contrat OpenAPI décrit bien le champ — sinon il documente une réponse périmée", () => {
    const contrats = readFileSync(
      join(__dirname, "../../../../packages/libs/api-contracts/src/auth/member-auth.schema.ts"),
      "utf-8"
    );
    for (const schema of [
      "RegistrationStartedResponseSchema",
      "MessageResponseSchema",
      "EmailChangeRequestedResponseSchema",
      "CodeSentResponseSchema",
    ]) {
      const debut = contrats.indexOf(`export const ${schema}`);
      expect(debut).toBeGreaterThan(-1);
      expect(contrats.slice(debut, contrats.indexOf("\n", debut))).toContain("expiresAt");
    }
  });

  it("**LE CHAMP NE MEURT PAS AVANT L'ÉCRAN** — les deux fronts le consomment (dette D137)", () => {
    /**
     * *Un champ servi qui meurt avant l'écran est la dette que D137 a nommée.*
     * Les deux vues acceptent `expiresAt`, les deux règles pures le consomment,
     * et au moins un appelant par front le transmet.
     */
    const racine = join(__dirname, "../../../..");
    const lireFront = (p: string) => readFileSync(join(racine, p), "utf-8");
    for (const regle of ["apps/user-ui/src/lib/auth/otp-display.ts", "apps/mobile/src/lib/otp-display.ts"]) {
      expect(lireFront(regle)).toContain("export function secondesDeValidite(");
    }
    for (const vue of [
      "apps/user-ui/src/components/auth/shared/OtpVerifyView.tsx",
      "apps/mobile/src/components/auth/otp-verify-view.tsx",
    ]) {
      const source = lireFront(vue);
      expect(source).toContain("secondesDeValidite(");
      expect(source).toContain("expiresAt");
      // …et la constante ne sert plus de source : elle n'est qu'un repli, dans la règle.
      expect(sansCommentaires(source)).not.toContain("OTP_EXPIRY_SECONDS");
    }
    for (const appelant of [
      "apps/user-ui/src/components/auth/forms/RegisterVerifyForm.tsx",
      "apps/mobile/src/app/(auth)/register-verify.tsx",
    ]) {
      expect(lireFront(appelant)).toContain("expiresAt");
    }
  });

  it("le changement d'adresse garde SES DEUX durées distinctes", () => {
    // `expiresInMinutes` = la fenêtre de changement (30 min) ;
    // `expiresAt` = celle du code (10 min). Les confondre ferait compter l'écran
    // sur la mauvaise.
    const s = lire("controller/account.controller.ts");
    expect(s).toContain("expiresInMinutes: EMAIL_CHANGE_TTL_MINUTES");
    expect(s).toContain("expiresAt");
  });
});
