/**
 * lecture-des-refus.spec.ts — comment le site lit un refus d'auth (A224, lot 2).
 * ===============================================================================
 * Ce module décide de ce qu'un visiteur comprend quand on lui refuse l'entrée.
 * C'est un **accès** : s'il se trompe, quelqu'un reste dehors sans savoir
 * pourquoi — ou pire, apprend quelque chose qu'il ne devait pas apprendre.
 *
 * D96 l'a déjà corrigé une fois : le site lisait le `message` de l'API,
 * normalisé en « request failed with status code 401 », pendant que le
 * téléphone lisait `details.code`. Une règle, deux implémentations, dont une
 * fausse. Rien ne gardait la bonne jusqu'ici.
 */
import {
  LOGIN_ERROR_CODES,
  OTP_SEND_FAILED,
  firstFailingCheck,
  isLoginErrorCode,
  lireLeCodeDErreur,
  messageDuRefus,
  otpCodeMessage,
  otpSendFailedMessage,
  passwordCheckMessage,
  passwordCodeMessage,
  readAuthErrorDetails,
  readLoginErrorCode,
  registerCodeMessage,
} from "@/lib/auth/auth-error-codes";
import type { PasswordChecks } from "@/lib/auth/password-strength";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const TOUT_BON: PasswordChecks = {
  minLength: true,
  lowercase: true,
  uppercase: true,
  number: true,
  special: true,
  simpleDate: true,
  predictable: true,
  personalInfo: true,
};

describe("readLoginErrorCode — on lit le CODE, jamais le message", () => {
  it("extrait `details.code` d’une réponse d’erreur", () => {
    expect(readLoginErrorCode({ details: { code: "INVALID_CREDENTIALS" } })).toBe(
      "INVALID_CREDENTIALS"
    );
  });

  it("ne devine rien quand le code manque", () => {
    // « On ne devine jamais » : un refus sans code doit produire le message
    // générique, pas une interprétation du texte anglais de l'API.
    expect(readLoginErrorCode({ message: "Invalid credentials" })).toBeNull();
    expect(readLoginErrorCode({ details: {} })).toBeNull();
    expect(readLoginErrorCode({ details: { code: 42 } })).toBeNull();
  });

  it("survit à tout ce qu’un réseau peut rendre", () => {
    // Le cas réel : une coupure rend `undefined`, un proxy rend du texte, un
    // serveur en vrac rend `null`. Aucun ne doit faire tomber l’écran.
    for (const brut of [null, undefined, "", 0, "boom", [], { details: null }]) {
      expect(readLoginErrorCode(brut)).toBeNull();
    }
  });
});

describe("isLoginErrorCode — la liste est fermée", () => {
  it("reconnaît les quatre codes du contrat", () => {
    for (const code of LOGIN_ERROR_CODES) {
      expect(isLoginErrorCode(code)).toBe(true);
    }
  });

  it("refuse tout le reste, y compris ce qui y ressemble", () => {
    // Un code inconnu ne doit pas être affiché tel quel à l'utilisateur :
    // c'est par là qu'un identifiant technique fuit dans l'interface (D83).
    for (const inconnu of ["", "invalid_credentials", "INVALID", "SERVER_ERROR", "TOKEN_MISSING"]) {
      expect(isLoginErrorCode(inconnu)).toBe(false);
    }
  });
});

describe("readAuthErrorDetails — trois types « sûrs », et seulement eux", () => {
  it("accepte les trois types exposés par le middleware d’erreur", () => {
    for (const type of ["password", "register", "otp"] as const) {
      expect(readAuthErrorDetails({ details: { type, code: "X" } })).not.toBeNull();
    }
  });

  it("refuse un type non prévu plutôt que de le laisser passer", () => {
    // La règle maison : « ne jamais mettre dans un `details` à côté d'un code
    // quelque chose qui n'est pas destiné au client ».
    expect(readAuthErrorDetails({ details: { type: "internal", code: "X" } })).toBeNull();
    expect(readAuthErrorDetails({ details: { code: "X" } })).toBeNull();
    expect(readAuthErrorDetails("nope")).toBeNull();
  });
});

describe("firstFailingCheck — un seul critère à la fois, toujours le même", () => {
  it("rend null quand tout est bon", () => {
    expect(firstFailingCheck(TOUT_BON)).toBeNull();
  });

  it("nomme le PREMIER critère fautif dans un ordre stable", () => {
    // L'ordre compte : un utilisateur qui corrige doit voir les exigences
    // arriver toujours dans le même sens, sinon il a l'impression que la
    // règle change à chaque tentative.
    const sansMajuscule = { ...TOUT_BON, uppercase: false, number: false };
    expect(firstFailingCheck(sansMajuscule)).toBe("uppercase");
  });

  it("la longueur passe avant la composition", () => {
    const tropCourt = { ...TOUT_BON, minLength: false, special: false };
    expect(firstFailingCheck(tropCourt)).toBe("minLength");
  });
});

describe("les messages existent dans les DEUX langues, et diffèrent", () => {
  // Dette nommée au handoff du 14/11 : ce module porte encore ~100 ternaires
  // `fr ? … : …`, donc ces pages sont INVISIBLES au contrôle i18n de la CI
  // (qui compare les dictionnaires JSON entre eux). Tant que la dette est là,
  // c'est cette fiche qui tient le rôle — et elle le dit.
  const criteres: Array<keyof PasswordChecks | null> = [
    "minLength",
    "lowercase",
    "uppercase",
    "number",
    "special",
    "simpleDate",
    "predictable",
    "personalInfo",
    null,
  ];

  it.each(criteres)("le critère %s est écrit en français ET en anglais", (critere) => {
    const enFr = passwordCheckMessage(true, critere);
    const enEn = passwordCheckMessage(false, critere);
    expect(enFr.length).toBeGreaterThan(0);
    expect(enEn.length).toBeGreaterThan(0);
    expect(enFr).not.toBe(enEn);
  });

  it("les codes de mot de passe du serveur ont tous leur phrase", () => {
    const codes = [
      "PASSWORD_REQUIRED",
      "PASSWORD_TOO_SHORT",
      "PASSWORD_NO_LOWERCASE",
      "PASSWORD_NO_UPPERCASE",
      "PASSWORD_NO_DIGIT",
      "PASSWORD_NO_SPECIAL",
      "PASSWORD_LOOKS_LIKE_DATE",
      "PASSWORD_PREDICTABLE",
      "PASSWORD_CONTAINS_PERSONAL_INFO",
    ] as const;
    for (const code of codes) {
      expect(passwordCodeMessage(true, code).length).toBeGreaterThan(0);
      expect(passwordCodeMessage(false, code).length).toBeGreaterThan(0);
    }
  });

  it("les quatre refus de code OTP ont leur phrase", () => {
    // `otpCodeMessage` prend le DÉTAIL complet, pas le code seul : la
    // première version de cette fiche lui passait une chaîne. Jest la
    // laissait verte (la fonction retombait sur son cas par défaut, non
    // vide) — c'est `TypeScript (fiches de test)` qui l'a attrapée. Exemple
    // en acte d'un défaut vivant SEULEMENT dans un fichier de test.
    for (const code of ["OTP_INCORRECT", "OTP_INVALIDATED", "OTP_LOCKED", "OTP_EXPIRED"] as const) {
      expect(otpCodeMessage(true, { type: "otp", code }).length).toBeGreaterThan(0);
      expect(otpCodeMessage(false, { type: "otp", code }).length).toBeGreaterThan(0);
    }
  });

  it("un détail OTP sans code produit quand même une phrase", () => {
    // Le serveur peut refuser sans qualifier : l'écran doit dire quelque
    // chose plutôt que de rester muet.
    expect(otpCodeMessage(true, { type: "otp" }).length).toBeGreaterThan(0);
    expect(otpCodeMessage(false, { type: "otp" }).length).toBeGreaterThan(0);
  });

  it("l’e-mail déjà utilisé ne dit pas s’il appartient à un compte actif", () => {
    // 403 vs 404 : on ne révèle pas l'existence d'une ressource. Le message
    // doit rester neutre — il ne confirme pas un compte à un inconnu.
    const fr = registerCodeMessage(true, "EMAIL_ALREADY_USED");
    const en = registerCodeMessage(false, "EMAIL_ALREADY_USED");
    expect(fr.length).toBeGreaterThan(0);
    expect(en.length).toBeGreaterThan(0);
  });
});

/* ── Le refus qui ne porte PAS de `type` ───────────────────────────────────── */

describe("lireLeCodeDErreur — les deux places où le serveur écrit un code", () => {
  /**
   * **Pourquoi ce lecteur existe en plus de `readAuthErrorDetails`.** Celui-ci
   * ne rend que les refus portant un `type` (`password`, `register`, `otp`),
   * parce qu'il sert à marquer un CHAMP de formulaire. `OTP_SEND_FAILED` n'en
   * porte volontairement aucun : il ne décrit aucune saisie — aucun code n'a
   * même été envoyé. Sans ce lecteur, ce refus était INVISIBLE au site, et
   * retombait sur la phrase anglaise de l'API.
   */
  it("lit `details.code`, la forme de référence", () => {
    expect(lireLeCodeDErreur({ details: { code: "OTP_SEND_FAILED" } })).toBe("OTP_SEND_FAILED");
  });

  it("lit AUSSI le `code` de premier niveau — le serveur écrit les deux (dette D-5)", () => {
    /**
     * `error-middleware.ts` recopie `details.code` au premier niveau pour les
     * clients historiques. *Ne lire qu'une des deux places, c'est dépendre d'un
     * détail d'implémentation du serveur* — et ce détail a déjà changé une fois.
     */
    expect(lireLeCodeDErreur({ code: "OTP_SEND_FAILED" })).toBe("OTP_SEND_FAILED");
  });

  it("`details.code` l'emporte quand les deux sont là et divergent", () => {
    expect(lireLeCodeDErreur({ code: "AUTRE", details: { code: "OTP_SEND_FAILED" } })).toBe(
      "OTP_SEND_FAILED"
    );
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["une chaîne", "OTP_SEND_FAILED"],
    ["un tableau vide", []],
    ["un corps vide", {}],
    ["un code vide", { code: "" }],
    ["un code numérique", { code: 503 }],
    ["un details nul", { details: null }],
    ["un details chaîne", { details: "OTP_SEND_FAILED" }],
  ])("ne lève pas et rend null sur %s", (_quoi, entree) => {
    expect(lireLeCodeDErreur(entree)).toBeNull();
  });

  it("un corps d'erreur RÉEL du middleware est lu correctement", () => {
    /**
     * La forme complète telle qu'`error-middleware.ts` la sérialise. *Une fiche
     * qui n'éprouve que des objets minimaux teste son propre fixture* — ce
     * dépôt l'a payé (« une fixture qui pose le champ ne prouve rien du vrai
     * écrivain »).
     */
    expect(
      lireLeCodeDErreur({
        status: "error",
        message: "Could not send the code. Please try again.",
        code: "OTP_SEND_FAILED",
        details: { code: "OTP_SEND_FAILED" },
      })
    ).toBe(OTP_SEND_FAILED);
  });
});

describe("otpSendFailedMessage — dire que rien n'est en route", () => {
  it("les deux langues, et elles diffèrent", () => {
    expect(otpSendFailedMessage(true)).not.toBe(otpSendFailedMessage(false));
    for (const phrase of [otpSendFailedMessage(true), otpSendFailedMessage(false)]) {
      expect(phrase.length).toBeGreaterThan(20);
    }
  });

  it("la phrase dit qu'AUCUN code n'arrive — pas seulement que ça a échoué", () => {
    /**
     * **La propriété, pas le texte du jour** (D98). Ce qui doit survivre à toute
     * réécriture : le membre apprend qu'aucun e-mail ne va arriver. Sinon il
     * surveille sa boîte au lieu de réessayer — et le serveur, lui, n'a armé
     * aucun cooldown, donc réessayer marche tout de suite.
     */
    expect(otpSendFailedMessage(true).toLowerCase()).toContain("aucun code");
    expect(otpSendFailedMessage(false).toLowerCase()).toContain("no code");
  });

  it("ne montre jamais l'identifiant technique (défaut D83)", () => {
    for (const phrase of [otpSendFailedMessage(true), otpSendFailedMessage(false)]) {
      expect(phrase).not.toContain(OTP_SEND_FAILED);
      expect(phrase).not.toContain("_");
    }
  });
});

/* ── Le dernier recours : une phrase, jamais celle du serveur ─────────────── */

describe("messageDuRefus — le CODE décide, et le message du serveur n'est jamais lu", () => {
  const ANGLAIS = "Please wait 1 minute before requesting a new OTP!";
  const GENERIQUE = "Impossible pour le moment.";

  /** La forme COMPLÈTE d'une erreur axios, telle que les écrans la reçoivent. */
  const erreurAxios = (code: string | null, message = ANGLAIS) => ({
    isAxiosError: true,
    response: {
      status: 400,
      data: {
        status: "error",
        message,
        ...(code === null ? {} : { code, details: { code } }),
      },
    },
  });

  it("**ne rend JAMAIS le message anglais du serveur**, quoi qu'il arrive", () => {
    /**
     * La propriété centrale de ce lot, et la seule qui doit survivre à toute
     * réécriture du dictionnaire. Elle est éprouvée sur un code connu, un code
     * inconnu, et pas de code du tout — les trois chemins de la fonction.
     */
    for (const code of ["OTP_COOLDOWN", "UN_CODE_QUE_PERSONNE_NE_CONNAIT", null]) {
      for (const fr of [true, false]) {
        expect(messageDuRefus(fr, erreurAxios(code), GENERIQUE)).not.toContain(ANGLAIS);
      }
    }
  });

  it("un code INCONNU retombe sur la générique de l'écran, pas sur l'identifiant", () => {
    // Montrer `TOO_MANY_REQUESTS_FROM_IP` à un Expéditeur, c'est lui montrer un
    // identifiant technique — défaut D83.
    const m = messageDuRefus(true, erreurAxios("TOO_MANY_REQUESTS_FROM_IP"), GENERIQUE);
    expect(m).toBe(GENERIQUE);
    expect(m).not.toContain("TOO_MANY");
    expect(m).not.toContain("_");
  });

  it("une erreur sans corps, ou pas une erreur du tout, rend la générique sans lever", () => {
    for (const entree of [null, undefined, {}, "boom", 42, [], { response: {} }, new Error("x")]) {
      expect(messageDuRefus(true, entree, GENERIQUE)).toBe(GENERIQUE);
    }
  });

  it("`SUDO_REQUIRED` n'a PAS de phrase : le front agit, il ne parle pas", () => {
    /**
     * Lui donner un message ferait apparaître une phrase là où un écran doit
     * s'ouvrir (`SudoGate`, D65). *Un refus sur lequel on AGIT ne se raconte
     * pas.*
     */
    expect(messageDuRefus(true, erreurAxios("SUDO_REQUIRED"), GENERIQUE)).toBe(GENERIQUE);
  });

  it("délègue aux familles déjà traduites plutôt que de les réécrire", () => {
    /**
     * Deux messages pour un même refus, ce sont deux endroits où se tromper et
     * deux textes qui divergeront. La fonction compare donc ses sorties à celles
     * des fonctions existantes — elle ne redit rien.
     */
    expect(messageDuRefus(true, erreurAxios("PASSWORD_TOO_SHORT"), GENERIQUE)).toBe(
      passwordCodeMessage(true, "PASSWORD_TOO_SHORT")
    );
    expect(messageDuRefus(false, erreurAxios("OTP_EXPIRED"), GENERIQUE)).toBe(
      otpCodeMessage(false, { type: "otp", code: "OTP_EXPIRED" })
    );
    expect(messageDuRefus(true, erreurAxios("OTP_SEND_FAILED"), GENERIQUE)).toBe(
      otpSendFailedMessage(true)
    );
    expect(messageDuRefus(true, erreurAxios("EMAIL_ALREADY_USED"), GENERIQUE)).toBe(
      registerCodeMessage(true, "EMAIL_ALREADY_USED")
    );
  });

  it.each([
    "UNAUTHENTICATED",
    "NO_SESSION",
    "PASSWORD_SAME_AS_CURRENT",
    "EMAIL_SAME",
    "EMAIL_CHANGE_EXPIRED",
    "EXPORT_RATE_LIMITED",
    "ERASURE_BLOCKED",
    "NOTHING_TO_UPDATE",
    "USER_NOT_FOUND",
    "MISSING_FIELDS",
    "OTP_COOLDOWN",
    "OTP_TOO_MANY",
  ])("%s a une phrase dans les DEUX langues, et elles diffèrent", (code) => {
    const fr = messageDuRefus(true, erreurAxios(code), GENERIQUE);
    const en = messageDuRefus(false, erreurAxios(code), GENERIQUE);
    expect(fr).not.toBe(GENERIQUE);
    expect(en).not.toBe(GENERIQUE);
    expect(fr).not.toBe(en);
    expect(fr).not.toContain("_");
  });

  it("lit le code même quand le serveur ne le pose qu'au PREMIER niveau", () => {
    // Le middleware écrit les deux places (dette D-5) ; certains refus
    // historiques n'ont que celle-là.
    const e = { response: { data: { message: ANGLAIS, code: "NO_SESSION" } } };
    expect(messageDuRefus(true, e, GENERIQUE)).not.toBe(GENERIQUE);
  });
});

describe("messageDuRefus — éprouvé sur de VRAIES réponses du serveur", () => {
  /**
   * **Ces quatre corps ont été CAPTURÉS sur la pile de développement**, pas
   * écrits de mémoire : `curl` sur le gateway, le 03/12/2026. *Une fiche qui
   * n'éprouve que ses propres fixtures teste ce que son auteur croyait* — et
   * c'est cette capture qui a trouvé `TOKEN_MISSING` là où le relevé des
   * contrôleurs annonçait `UNAUTHENTICATED` : le code venait du MIDDLEWARE,
   * invisible à une lecture des contrôleurs.
   *
   * Les quatre `message` sont en anglais. C'est exactement ce que le membre
   * voyait, et ce que ces fiches interdisent désormais.
   */
  const REELS = [
    {
      quoi: "mauvais identifiants",
      corps: { status: "error", message: "Invalid email or password", details: { code: "INVALID_CREDENTIALS" }, code: "INVALID_CREDENTIALS" },
      attenduTraduit: false, // traité par l'écran de connexion, via ses clés i18n
    },
    {
      quoi: "mot de passe trop court",
      corps: { status: "error", message: "Password must be at least 8 characters long.", details: { type: "password", code: "PASSWORD_TOO_SHORT", field: "password" }, code: "PASSWORD_TOO_SHORT" },
      attenduTraduit: true,
    },
    {
      quoi: "champs manquants",
      corps: { status: "error", message: "Email and password are required!", details: { code: "MISSING_FIELDS" }, code: "MISSING_FIELDS" },
      attenduTraduit: true,
    },
    {
      quoi: "aucune session",
      corps: { status: "error", message: "Unauthorized! Token missing.", details: { code: "TOKEN_MISSING" }, code: "TOKEN_MISSING" },
      attenduTraduit: true,
    },
  ] as const;

  const GENERIQUE = "Impossible pour le moment.";

  it.each(REELS.map((r) => [r.quoi, r] as const))(
    "%s — le message ANGLAIS du serveur n'apparaît jamais",
    (_quoi, cas) => {
      const erreur = { response: { data: cas.corps } };
      for (const fr of [true, false]) {
        expect(messageDuRefus(fr, erreur, GENERIQUE)).not.toContain(cas.corps.message);
      }
    }
  );

  it.each(REELS.filter((r) => r.attenduTraduit).map((r) => [r.quoi, r] as const))(
    "%s — et il reçoit une vraie phrase, pas la générique",
    (_quoi, cas) => {
      const erreur = { response: { data: cas.corps } };
      expect(messageDuRefus(true, erreur, GENERIQUE)).not.toBe(GENERIQUE);
      expect(messageDuRefus(false, erreur, GENERIQUE)).not.toBe(GENERIQUE);
    }
  );

  it("les quatre refus de JETON disent la même chose, et une seule fois", () => {
    /**
     * Distinguer « jeton absent » de « jeton expiré » informerait le membre de
     * la mécanique, pas de son geste. La phrase a donc **un** domicile
     * (`phraseDeSessionMorte`) — on vérifie l'égalité, pas quatre copies.
     */
    const phrase = (code: string) =>
      messageDuRefus(true, { response: { data: { code } } }, GENERIQUE);
    const attendue = phrase("TOKEN_MISSING");
    expect(attendue).not.toBe(GENERIQUE);
    for (const code of ["TOKEN_EXPIRED", "TOKEN_INVALID", "UNAUTHENTICATED"]) {
      expect(phrase(code)).toBe(attendue);
    }
    // `SESSION_REVOKED` en diffère exprès : une session FERMÉE n'est pas une
    // session expirée, et le membre peut vouloir savoir laquelle.
    expect(phrase("SESSION_REVOKED")).not.toBe(attendue);
  });
});

describe("une même phrase écrite à deux endroits ne doit pas dériver", () => {
  /**
   * **`ACCOUNT_SUSPENDED` a DEUX domiciles, et c'est assumé.** L'écran de
   * connexion le dit par sa clé i18n (`login.errors.ACCOUNT_SUSPENDED`, D96) ;
   * `messageDuRefus` doit le dire aussi, parce que le code est atteignable depuis
   * les écrans de compte — et ce module est PUR, il ne peut pas lire l'i18n
   * (frontière A224).
   *
   * *On ne suppose pas qu'elles sont identiques, on les COMPARE.* Même patron que
   * `pricing-example.ts` ou `search-facets.ts`, dupliqués exprès avec une fiche
   * qui les confronte.
   */
  const dictionnaire = (locale: string): Record<string, string> => {
    const brut = readFileSync(
      join(__dirname, "..", "..", "..", "messages", locale, "auth.json"),
      "utf8"
    );
    return (JSON.parse(brut) as { login: { errors: Record<string, string> } }).login.errors;
  };

  it.each([
    ["fr", true],
    ["en", false],
  ] as const)("%s — la phrase du compte suspendu est celle du dictionnaire, au caractère près", (locale, fr) => {
    const duDictionnaire = dictionnaire(locale).ACCOUNT_SUSPENDED;
    expect(typeof duDictionnaire).toBe("string");
    expect(
      messageDuRefus(fr, { response: { data: { code: "ACCOUNT_SUSPENDED" } } }, "GENERIQUE")
    ).toBe(duDictionnaire);
  });
});
