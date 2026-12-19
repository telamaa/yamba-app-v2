/**
 * refus-de-l-api.spec.ts — un refus de l'API devient une phrase, et jamais celle du serveur
 * ==========================================================================================
 * Ces fiches vivaient dans `lib/auth/lecture-des-refus.spec.ts` tant que le
 * mécanisme vivait dans `lib/auth/auth-error-codes.ts`. Le lot ①b a déplacé le
 * mécanisme — il traduit désormais aussi les refus de **trip-service** — et les
 * fiches suivent. *Une fiche rangée loin de son module se lit comme une fiche
 * d'autre chose.*
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  OTP_SEND_FAILED,
  otpCodeMessage,
  otpSendFailedMessage,
  passwordCodeMessage,
  registerCodeMessage,
} from "@/lib/auth/auth-error-codes";
import { CODES_TRADUITS, detailDuRefus, lireLeCodeDErreur, messageDuRefus } from "@/lib/api/refus-de-l-api";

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

/* ── Ce qui ACCOMPAGNE le code (R30.1, D287) ──────────────────────────────── */

describe("detailDuRefus — le site lit ce que le serveur explique", () => {
  const PLAFOND = {
    isAxiosError: true,
    response: {
      status: 400,
      data: {
        status: "error",
        message: "One export per 24 hours.",
        code: "EXPORT_RATE_LIMITED",
        details: { code: "EXPORT_RATE_LIMITED", nextAt: "2026-12-12T23:00:00.000Z" },
      },
    },
  };

  it("lit un détail dans une erreur axios complète", () => {
    expect(detailDuRefus(PLAFOND, "nextAt")).toBe("2026-12-12T23:00:00.000Z");
  });

  /**
   * **La même acceptation des deux formes que `lireLeCodeDErreur`.** C'est
   * précisément ce que la copie locale de `PrivacySection` ne savait pas faire :
   * elle n'ouvrait que `response.data`, donc elle rendait `null` à qui lui
   * passait le corps. *Un lecteur unique qui refuse la forme la plus courante de
   * son entrée se fait contourner.*
   */
  it("lit un détail dans le CORPS nu, pas seulement dans l'erreur", () => {
    expect(detailDuRefus(PLAFOND.response.data, "nextAt")).toBe("2026-12-12T23:00:00.000Z");
  });

  it("rend le code comme n'importe quel autre détail", () => {
    expect(detailDuRefus(PLAFOND, "code")).toBe("EXPORT_RATE_LIMITED");
  });

  /**
   * **ELLE NE REGARDE PAS LE PREMIER NIVEAU, ET C'EST UNE DÉCISION.** Seul
   * `details.code` y est recopié pour les clients historiques (dette D-5) ; le
   * reste ne l'est pas. *Chercher `nextAt` à la racine donnerait à croire que le
   * serveur l'y écrit* — et le jour où un serveur le ferait vraiment, cette
   * fiche rougirait pour poser la question.
   */
  it("ne va PAS chercher un détail à la racine du corps", () => {
    expect(detailDuRefus({ nextAt: "2026-12-12T23:00:00.000Z" }, "nextAt")).toBeUndefined();
  });

  it("rend les détails qui ne sont pas des chaînes, tels quels", () => {
    expect(detailDuRefus({ details: { code: "TRIP_HAS_ACTIVE_DEALS", activeDeals: 3 } }, "activeDeals")).toBe(3);
    expect(detailDuRefus({ details: { code: "X", blockers: ["ACTIVE_DEAL"] } }, "blockers")).toEqual(["ACTIVE_DEAL"]);
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["une chaîne", "EXPORT_RATE_LIMITED"],
    ["un corps vide", {}],
    ["un details nul", { details: null }],
    ["un details chaîne", { details: "nextAt" }],
    ["un details tableau", { details: [] }],
  ])("ne lève pas et rend undefined sur %s", (_quoi, entree) => {
    expect(detailDuRefus(entree, "nextAt")).toBeUndefined();
  });

  it("rend undefined pour une clé que le refus ne porte pas", () => {
    expect(detailDuRefus(PLAFOND, "expiresAt")).toBeUndefined();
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

/* ── LE TRAJET ET LE VOYAGEUR (lot ①b) ────────────────────────────────────── */

describe("les refus de publication NOMMENT ce qui manque", () => {
  const GENERIQUE = "Erreur lors de la publication";
  const refus = (code: string, fr = true) =>
    messageDuRefus(fr, { response: { data: { code } } }, GENERIQUE);

  const DU_TRAJET = [
    "PUBLISH_ROUTE_REQUIRED",
    "PUBLISH_DEPARTURE_REQUIRED",
    "PUBLISH_MODE_REQUIRED",
    "PUBLISH_CATEGORY_REQUIRED",
    "PUBLISH_COUNTRY_REQUIRED",
    "PUBLISH_PICKUP_REQUIRED",
    "PUBLISH_DELIVERY_REQUIRED",
    "PRICING_INCOMPLETE",
    "BAGGAGE_INVALID",
    "TRIP_NOT_EDITABLE",
    "TRIP_NOT_PUBLISHABLE",
    "TRIP_TRANSITION_NOT_ALLOWED",
    "TRIP_NOT_FOUND",
    "NOT_TRIP_OWNER",
    "TRIP_HAS_ACTIVE_DEALS",
    "DOCUMENT_REQUIRED",
    "DOCUMENT_INCOMPLETE",
    "DOCUMENT_TOO_LARGE",
    "DOCUMENT_LIMIT_REACHED",
    // Trouvés par le balayage à double sens, pas par une relecture.
    "TRIP_STATE_CHANGED",
    "INVALID_ID",
  ] as const;

  const DU_VOYAGEUR = [
    "PROFILE_INCOMPLETE",
    "COUNTRY_REQUIRED",
    "BIO_TOO_LONG",
    "STRIPE_ACCOUNT_MISSING",
    // R62 — trouvé par le balayage à double sens le jour de sa naissance, pas par une relecture.
    "ACCOUNT_SESSION_USAGE_INVALID",
  ] as const;

  it.each([...DU_TRAJET, ...DU_VOYAGEUR])(
    "%s a une phrase dans les deux langues, et elles diffèrent",
    (code) => {
      expect(refus(code, true)).not.toBe(GENERIQUE);
      expect(refus(code, false)).not.toBe(GENERIQUE);
      expect(refus(code, true)).not.toBe(refus(code, false));
      // Jamais l'identifiant technique sous les yeux du Voyageur (défaut D83).
      expect(refus(code, true)).not.toContain("_");
      expect(refus(code, false)).not.toContain("_");
    }
  );

  it("les SEPT refus de publication disent sept choses DIFFÉRENTES", () => {
    /**
     * **Ils auraient pu partager une phrase** (« ton trajet est incomplet ») :
     * ce serait plus court et strictement moins utile. *Un refus qui ne dit pas
     * QUOI corriger oblige à chercher, et chercher sur un formulaire de
     * publication, c'est abandonner.* La fiche interdit donc la fusion
     * paresseuse.
     */
     const publication = DU_TRAJET.filter((c) => c.startsWith("PUBLISH_"));
     expect(publication).toHaveLength(7);
     const phrases = new Set(publication.map((c) => refus(c)));
     expect(phrases.size).toBe(7);
  });

  it("aucune phrase ne porte de CHIFFRE : les plafonds ont leur propre domicile", () => {
    /**
     * `DOCUMENT_TOO_LARGE` ne dit pas « 5 Mo », `DOCUMENT_LIMIT_REACHED` ne dit
     * pas « 3 documents ». Recopier un plafond ici en ferait une **seconde
     * source** qui dérive au premier réglage — défaut nommé par D130 ④, où
     * « 5 Mo max » traînait sur la page anglaise.
     */
    for (const code of [...DU_TRAJET, ...DU_VOYAGEUR]) {
      for (const fr of [true, false]) {
        expect(refus(code, fr)).not.toMatch(/\d/);
      }
    }
  });

  it("« une réservation est en cours » DIT le geste suivant (D72, ANN-02)", () => {
    /**
     * Le serveur refuse avec `TRIP_HAS_ACTIVE_DEALS` et le Voyageur doit annuler
     * chaque réservation d'abord. *Un refus qui n'indique pas le geste suivant
     * est une porte sans sortie* (D104) — la phrase nomme donc l'annulation.
     */
    expect(refus("TRIP_HAS_ACTIVE_DEALS", true).toLowerCase()).toContain("annule");
    expect(refus("TRIP_HAS_ACTIVE_DEALS", false).toLowerCase()).toContain("cancel");
  });
});

describe("le contrat se vérifie dans les DEUX sens (D101/D102)", () => {
  /**
   * **Ce que le serveur ÉMET sur ces routes, le front doit savoir le dire.**
   * Les cinq fiches de parité du dépôt comparaient des textes, des clés, un
   * ordre — jamais *ce que le serveur peut envoyer que le client ne sait pas
   * lire*. C'est le sens manquant, et c'est celui qui pourrit en silence : un
   * `PUBLISH_X_REQUIRED` ajouté demain à trip-service rendrait une phrase
   * générique sans que rien ne rougisse.
   *
   * **Lu avec `readFileSync`, jamais par un `import`** : un `import` à travers
   * une frontière de projet est une dépendance de BUILD, qui ferait construire
   * trip-service avant de jouer les fiches du site et coupler deux contrôles de
   * CI (D93, 53,6 s mesurées).
   */
  const SOURCES = [
    "../../../../trip-service/src/controllers/trip.controller.ts",
    "../../../../auth-service/src/controller/carrier.controller.ts",
  ];

  /**
   * **Pas de liste d'exceptions, et c'est délibéré.** Le premier jet en portait
   * une avec `UNAUTHENTICATED` et `MISSING_FIELDS` — deux codes qui sont
   * précisément TRADUITS par le dictionnaire du compte. *Une exception qui
   * nomme un cas couvert n'excuse rien, elle brouille la lecture.* Et une
   * échappatoire construite d'avance, vide, rendrait deux fiches vacantes :
   * *un balayage qui ne balaie rien est vert pour la pire des raisons.*
   *
   * Si un code légitimement hors de portée apparaît un jour, la fiche rougira
   * — et c'est là, avec le cas réel sous les yeux, qu'on décidera de le
   * traduire ou de le nommer.
   *
   * ── ⚠️ ET LE JOUR EST ARRIVÉ (R77.9, 19/12/2026) ───────────────────────
   * La route `POST /carrier/bank-account` émet deux codes que **le membre ne
   * peut pas provoquer** : ils ne naissent que d'un défaut de CLIENT. La fiche
   * avait raison de ne pas préparer d'échappatoire — *on décide avec le cas
   * sous les yeux*, et le voici.
   */
  const SANS_PHRASE: Record<string, string> = {
    BANK_DETAILS_NOT_ACCEPTED:
      "Émis quand un corps porte un IBAN. C'est une garde d'ARCHITECTURE : le serveur de Yamba ne reçoit jamais de coordonnées bancaires, seulement un jeton créé par le SDK de Stripe sur l'appareil. Aucun geste du membre ne peut le déclencher — seulement un client fautif, et c'est au développeur qu'il parle.",
    BANK_TOKEN_INVALID:
      "Émis quand le jeton est absent ou mal formé (`btok_…`). Le SDK rend un jeton valide ou une erreur : ce code ne peut venir que d'un appel mal construit. L'écran affiche sa phrase générique de refus, déjà traduite, et le membre ne voit jamais le code (D83).",
  };
  const codesEmis = (): string[] => {
    const codes = new Set<string>();
    for (const chemin of SOURCES) {
      const src = readFileSync(join(__dirname, chemin), "utf8");
      for (const m of src.matchAll(/code: "([A-Z][A-Z0-9_]+)"/g)) codes.add(m[1]);
    }
    return [...codes].sort();
  };

  it("le balayage a bien lu les deux contrôleurs", () => {
    // Un chemin cassé rendrait la fiche verte en ne regardant rien.
    expect(codesEmis().length).toBeGreaterThanOrEqual(20);
  });

  it("tout code émis par ces routes est TRADUIT, ou nommé avec sa raison", () => {
    const connus = new Set(CODES_TRADUITS);
    const oublies = codesEmis().filter((c) => !connus.has(c) && !(c in SANS_PHRASE));
    expect(oublies).toEqual([]);
  });

  it("⛔ et chaque code SANS PHRASE est encore émis, et porte une vraie raison", () => {
    /**
     * Deux pièges d'un même geste. ① *Une exception qui nomme un code disparu
     * survit à son objet et ment* — elle doit rougir. ② Une raison d'un mot
     * n'est pas une raison : on exige une phrase, comme tous les recensements
     * du dépôt.
     */
    const emis = new Set(codesEmis());
    expect(Object.keys(SANS_PHRASE).filter((c) => !emis.has(c))).toEqual([]);
    for (const raison of Object.values(SANS_PHRASE)) expect(raison.length).toBeGreaterThan(80);
    // Et un code sans phrase ne doit PAS être traduit par ailleurs : les deux
    // listes se contrediraient.
    const connus = new Set(CODES_TRADUITS);
    expect(Object.keys(SANS_PHRASE).filter((c) => connus.has(c))).toEqual([]);
  });

});
