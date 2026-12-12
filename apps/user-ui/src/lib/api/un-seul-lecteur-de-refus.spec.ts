/**
 * un-seul-lecteur-de-refus.spec.ts — les six couches API lisent le code par le lecteur partagé (R30.6, D297)
 * ============================================================================================================
 * Frontière A224 : aucun rendu de composant. Mais **les couches `*.api.ts` se
 * CHARGENT** dans ce harnais (mesuré : `import('@/services/booking.api')` passe,
 * un `.tsx` échoue sur « Must use import to load ES Module »). On éprouve donc
 * ici le **comportement**, et pas seulement la source.
 *
 * ── LA PROPRIÉTÉ QUE CHAQUE FICHE VÉRIFIE ───────────────────────────────────
 * Un refus dont le code n'est **qu'au premier niveau** — `{ code: X }`, sans
 * `details` — doit donner le code métier. C'est exactement ce que les six
 * couches ne savaient pas faire : elles déballaient
 * `response.data.details.code` elles-mêmes, donc elles étaient aveugles à la
 * place que la dette **D-5** remplit pour les clients historiques.
 *
 * *Lire une seule des deux places où le serveur écrit le code, c'est dépendre
 * d'un détail d'implémentation du serveur.*
 *
 * ── CE QUE CES FICHES NE PROUVENT PAS ───────────────────────────────────────
 * Les **sept composants** qui restent au recensement (voir
 * `plafond-de-l-export.spec.ts`) ne se chargent pas ici : ils branchent sur
 * `details.type` et lisent `.code` sur un objet **déjà typé**. Ce n'est pas le
 * même geste, et leur remède est de faire sortir la règle du composant (D93,
 * D110) — un lot chacun.
 */
const appel = jest.fn();
jest.mock("@/lib/api-client", () => ({
  __esModule: true,
  default: { get: appel, post: appel, patch: appel, put: appel, delete: appel },
}));

import { lireLeCodeDErreur } from "@/lib/api/refus-de-l-api";

/** Un refus axios dont le code n'est QU'au premier niveau — la forme de la dette D-5. */
const auPremierNiveau = (status: number, code: string) => ({
  response: { status, data: { message: "request failed", code } },
});

/** Un refus axios dont le code est dans `details` — la forme de référence. */
const dansDetails = (status: number, code: string, reste: Record<string, unknown> = {}) => ({
  response: { status, data: { message: "request failed", details: { code, ...reste } } },
});

beforeEach(() => {
  appel.mockReset();
});

/* ══ ① LE LECTEUR PARTAGÉ : LA PROPRIÉTÉ D'INCLUSION ══════════════════════ */

describe("lireLeCodeDErreur lit LES DEUX places", () => {
  it("la forme de référence : `details.code`", () => {
    expect(lireLeCodeDErreur(dansDetails(409, "TRIP_HAS_ACTIVE_DEALS"))).toBe(
      "TRIP_HAS_ACTIVE_DEALS"
    );
  });

  it("la forme de la dette D-5 : le code au premier niveau SEUL", () => {
    expect(lireLeCodeDErreur(auPremierNiveau(503, "MAINTENANCE"))).toBe("MAINTENANCE");
  });

  /**
   * **L'INCLUSION, et c'est elle qui rend la conversion sûre sans rendu.**
   * Tout appelant qui obtenait une valeur obtient la même ; ceux qui
   * n'obtenaient rien peuvent désormais obtenir quelque chose. *Une conversion
   * dont on peut énoncer la propriété d'inclusion ne demande pas d'essayer tous
   * ses appelants.*
   */
  it("`details.code` l’emporte quand les deux sont là", () => {
    const refus = {
      response: { status: 409, data: { code: "AUTRE", details: { code: "LE_BON" } } },
    };
    expect(lireLeCodeDErreur(refus)).toBe("LE_BON");
  });

  it.each([
    ["rien", undefined],
    ["null", null],
    ["une chaîne", "MAINTENANCE"],
    ["un corps sans code", { response: { status: 500, data: { message: "boom" } } }],
    ["un code vide", { response: { status: 409, data: { code: "" } } }],
    ["une erreur réseau (pas de `response`)", { message: "Network Error" }],
  ])("rend `null` sur %s", (_quoi, entree) => {
    expect(lireLeCodeDErreur(entree)).toBeNull();
  });
});

/* ══ ② LES SIX COUCHES, PAR LEUR COMPORTEMENT ═════════════════════════════ */

/** Joue un appel qui échoue et rend le code métier que la couche en tire. */
async function codeRendu(
  refus: unknown,
  appelant: () => Promise<unknown>
): Promise<string | undefined> {
  appel.mockRejectedValueOnce(refus);
  try {
    await appelant();
    throw new Error("l’appel aurait dû échouer");
  } catch (e) {
    return (e as { code?: string }).code;
  }
}

describe("les six couches tirent le code du lecteur partagé", () => {
  /**
   * **CELLE-CI EST LA DÉMONSTRATION DU LOT** : avant la conversion, un refus
   * portant son code au seul premier niveau donnait `VALIDATION` (le repli sur
   * le statut) au lieu du code métier. Le contre-essai le prouve en remettant
   * le déballage à la main.
   */
  it("booking-tracker : un code au seul premier niveau est VU", async () => {
    const { regenerateDeliveryCode } = await import(
      "@/components/booking/booking-tracker/booking-tracker.api"
    );
    expect(await codeRendu(auPremierNiveau(409, "CODE_REGENERATION_LIMIT"), () =>
      regenerateDeliveryCode("deal-1")
    )).toBe("CODE_REGENERATION_LIMIT");
  });

  it("booking-tracker : la forme de référence marche toujours", async () => {
    const { regenerateDeliveryCode } = await import(
      "@/components/booking/booking-tracker/booking-tracker.api"
    );
    expect(await codeRendu(dansDetails(409, "TRANSITION_NOT_ALLOWED"), () =>
      regenerateDeliveryCode("deal-1")
    )).toBe("TRANSITION_NOT_ALLOWED");
  });

  it("deal : un code au seul premier niveau est VU", async () => {
    // `getDealRequest` plutôt que `declineDeal` : mon premier jet appelait
    // `declineDeal("deal-1")` sans son second argument, donc `payload.reason`
    // jetait un TypeError DANS le `try`, et le mappeur rendait « GENERIC » à
    // raison. *Un contre-essai qui n'atteint pas le code visé accuse le code.*
    const { getDealRequest } = await import("@/components/carrier/deal/deal.api");
    expect(await codeRendu(auPremierNiveau(409, "DELIVERY_CODE_INVALID"), () =>
      getDealRequest("deal-1")
    )).toBe("DELIVERY_CODE_INVALID");
  });

  /**
   * **ET LE `details` CONTINUE DE PASSER EN BLOC** : `DealApiError` l'expose
   * depuis toujours (`attemptsLeft`, `lockedUntil`) et le composant en a besoin.
   * *Une conversion qui gagne le code et perd le contexte n'est pas un progrès.*
   */
  it("deal : le `details` arrive toujours au composant", async () => {
    const { getDealRequest } = await import("@/components/carrier/deal/deal.api");
    appel.mockRejectedValueOnce(dansDetails(409, "DELIVERY_CODE_INVALID", { attemptsLeft: 2 }));
    try {
      await getDealRequest("deal-1");
      throw new Error("l’appel aurait dû échouer");
    } catch (e) {
      expect((e as { details?: Record<string, unknown> }).details?.attemptsLeft).toBe(2);
    }
  });

  it("rating : un code au seul premier niveau est VU", async () => {
    const { getRatingContext } = await import("@/components/rating/rating.api");
    expect(await codeRendu(auPremierNiveau(409, "TRANSITION_NOT_ALLOWED"), () =>
      getRatingContext("deal-1")
    )).toBe("TRANSITION_NOT_ALLOWED");
  });

  /**
   * **`services/booking.api.ts` N'EST PAS ÉPROUVÉE ICI PAR SON COMPORTEMENT, ET
   * VOICI POURQUOI — mesuré, pas supposé.**
   *
   * `createPaymentIntent` fait tout un travail de tarification AVANT d'appeler
   * le réseau. Trois montages successifs ont échoué, et chaque fois le mappeur
   * était juste :
   *
   *   ① un brouillon vide → pas de devis → `quoteFields` jette
   *      `QUOTE_UNAVAILABLE` avant tout appel ;
   *   ② sans `params`, `fetchPricingParams()` est appelé d'abord et **consomme**
   *      la rejection du faux axios (`mockRejectedValueOnce`) ;
   *   ③ avec `mockRejectedValue` (tous les appels), la trace dit
   *      `appels au faux axios : 1 ["/trips/pricing/params"]` — **le POST n'a
   *      jamais lieu**, parce que la préparation du corps jette d'abord sur un
   *      brouillon incomplet.
   *
   * L'atteindre demanderait de monter un brouillon de réservation COMPLET, soit
   * un tunnel entier dans une fiche qui parle d'une ligne de lecture de code.
   * *Un montage plus gros que la règle qu'il éprouve finit par être ce qu'on
   * teste.* Cette couche est donc tenue par la section ③ (source + typecheck),
   * comme les trois composants — et c'est écrit plutôt que passé sous silence.
   *
   * Les CINQ autres couches sont, elles, éprouvées par leur comportement
   * ci-dessus : `booking-tracker`, `deal`, `rating`, `account`, `passkeys`.
   */
  it("booking (services) : la tarification passe AVANT l’appel, et c’est mesuré", async () => {
    // Plutôt qu'un `expect(true)`, on épingle LA RAISON : le premier appel
    // réseau de `createPaymentIntent` est la tarification, pas le POST. Si cela
    // change un jour, cette fiche rougit et la couche redevient éprouvable par
    // son comportement. *Une limite qu'on écrit sans la vérifier est un alibi.*
    const { createPaymentIntent } = await import("@/services/booking.api");
    appel.mockRejectedValue(auPremierNiveau(409, "NEW_ACCOUNT_CAP"));
    await createPaymentIntent(
      { product: "PARCEL", family: "DOCUMENTS_PAPERS", sizeClass: "M", weightKg: "2", insurance: false, declaredValue: "" } as never,
      { tripId: "t", pricePerKgCents: 1150, checkedBag23PriceCents: null, cabinBag12PriceCents: null, familyStances: {} } as never
    ).catch(() => undefined);
    expect(appel.mock.calls.map((c) => c[0])).toEqual(["/trips/pricing/params"]);
  });

  /**
   * **`isSudoRequired` garde son statut, et délègue le code.** Le statut n'est
   * pas dans le corps du refus : il reste lu ici. *Un lecteur partagé prend ce
   * qui est partagé, pas tout.*
   */
  it("account : `isSudoRequired` voit les deux formes, et exige le 403", async () => {
    const { isSudoRequired } = await import("@/services/account.api");
    expect(isSudoRequired(dansDetails(403, "SUDO_REQUIRED"))).toBe(true);
    expect(isSudoRequired(auPremierNiveau(403, "SUDO_REQUIRED"))).toBe(true);
    // Le même code sur un AUTRE statut n'ouvre pas la porte sudo.
    expect(isSudoRequired(dansDetails(409, "SUDO_REQUIRED"))).toBe(false);
    // Et un 403 sans ce code non plus.
    expect(isSudoRequired(dansDetails(403, "ACCOUNT_SUSPENDED"))).toBe(false);
  });

  /**
   * **`codeDuServeur` rend `undefined`, pas `null`.** C'est la valeur que ses
   * appelants comparent depuis toujours : *une conversion qui change le type de
   * retour d'une fonction publique déplace le défaut au lieu de le corriger.*
   */
  it("passkeys : `codeDuServeur` voit les deux formes et rend `undefined` sinon", async () => {
    const { codeDuServeur } = await import("@/services/passkeys.api");
    expect(codeDuServeur(dansDetails(400, "PASSKEY_NOT_FOUND"))).toBe("PASSKEY_NOT_FOUND");
    expect(codeDuServeur(auPremierNiveau(400, "PASSKEY_NOT_FOUND"))).toBe("PASSKEY_NOT_FOUND");
    expect(codeDuServeur({ message: "Network Error" })).toBeUndefined();
  });
});

/* ══ ③ ET PLUS AUCUNE DE CES NEUF NE DÉBALLE À LA MAIN ════════════════════ */

describe("les neuf converties importent le lecteur, et ne déballent plus", () => {
  const CONVERTIES = [
    "components/booking/booking-tracker/booking-tracker.api.ts",
    "components/carrier/deal/deal.api.ts",
    "components/dashboard/messages/ConversationThread.tsx",
    "components/dashboard/sections/FinancesSection.tsx",
    "components/rating/rating.api.ts",
    "components/trips/list/MyTripsList.tsx",
    "services/account.api.ts",
    "services/booking.api.ts",
    "services/passkeys.api.ts",
  ];

  const { readFileSync } = jest.requireActual<typeof import("node:fs")>("node:fs");
  const { resolve } = jest.requireActual<typeof import("node:path")>("node:path");
  const SRC = resolve(__dirname, "../..");
  const nu = (s: string) =>
    s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^[ \t]*\/\/.*$/gm, " ");

  it.each(CONVERTIES)("%s importe le lecteur partagé", (fichier) => {
    expect(nu(readFileSync(resolve(SRC, fichier), "utf8"))).toContain(
      'from "@/lib/api/refus-de-l-api"'
    );
  });

  it.each(CONVERTIES)("%s ne déballe plus `details.code` elle-même", (fichier) => {
    expect(nu(readFileSync(resolve(SRC, fichier), "utf8"))).not.toMatch(
      /details\s*\??\s*\.\s*code/
    );
  });

  it("le balayage a VU les neuf", () => {
    // *Toute fiche qui compte doit prouver qu'elle a compté* (A224 lot 5).
    expect(CONVERTIES).toHaveLength(9);
  });
});
