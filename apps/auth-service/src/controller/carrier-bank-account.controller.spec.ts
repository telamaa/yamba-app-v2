/**
 * carrier-bank-account.controller.spec.ts — LA PORTE DU RIB, ÉPROUVÉE (R78.2).
 * =============================================================================
 * **Tout ce que R77.9 promet du serveur était écrit, et vérifié nulle part.**
 * Le contrôleur refuse les coordonnées bancaires, valide la forme du jeton,
 * exige la fenêtre sudo et n'écrit que quatre chiffres — quatre propriétés de
 * SÉCURITÉ, portées par des commentaires.
 *
 * > *Une promesse que seule une relecture tient n'est pas tenue.* Les fiches
 * > de l'écran gardaient le téléphone ; le serveur, lui, n'avait rien.
 *
 * ── L'ORDRE EST UNE PROPRIÉTÉ, PAS UN DÉTAIL ───────────────────────────────
 * Les refus de FORME passent **avant** la fenêtre sudo, qui passe **avant**
 * tout appel à Stripe. Ce n'est pas un hasard de rédaction :
 *   · refuser un corps fautif après avoir ouvert une fenêtre sudo ferait
 *     consommer un code e-mail pour rien ;
 *   · appeler Stripe avant la fenêtre créerait un compte externe que personne
 *     n'a confirmé.
 * Chaque fiche ci-dessous épingle un maillon **et** sa place.
 */
const prismaMock = {
  carrierPage: { findUnique: jest.fn(), update: jest.fn() },
};
const stripeMock = { accounts: { createExternalAccount: jest.fn() } };
const requireSudo = jest.fn(async () => undefined);

jest.mock("@packages/libs/prisma", () => ({ __esModule: true, default: prismaMock }));
jest.mock("@packages/libs/redis", () => ({ __esModule: true, default: { get: jest.fn(), set: jest.fn() } }));
jest.mock("../utils/sudo", () => ({ requireSudo }));
jest.mock("stripe", () => ({ __esModule: true, default: jest.fn(() => stripeMock) }));
jest.mock("../services/onboarding-email.service", () => ({ sendOnboardingCompleteEmail: jest.fn() }));

// require APRÈS les mocks : le contrôleur construit son client Stripe au
// chargement du module, donc un `import` remonté le créerait pour de vrai.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { replaceCarrierBankAccount } = require("./carrier.controller") as typeof import("./carrier.controller");

const JETON = "btok_1ABCdef23GhiJkl";

const appeler = async (body: unknown, user: { id: string } | null = { id: "u-1" }) => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  await replaceCarrierBankAccount({ body, user } as never, res as never, next);
  return { res, next };
};

/** Le code d'un refus, tel que le client le lira (`details.code`, A146). */
const codeDuRefus = (next: jest.Mock): string | undefined =>
  next.mock.calls[0]?.[0]?.details?.code;

beforeEach(() => {
  jest.clearAllMocks();
  prismaMock.carrierPage.findUnique.mockResolvedValue({ stripeAccountId: "acct_1" });
  prismaMock.carrierPage.update.mockResolvedValue({});
  stripeMock.accounts.createExternalAccount.mockResolvedValue({ last4: "4242" });
  requireSudo.mockResolvedValue(undefined);
});

describe("① Yamba REFUSE les coordonnées bancaires — elle ne se contente pas de ne pas les lire", () => {
  /**
   * ⛔ **UN CHAMP ABSENT DU CONTRAT N'EST PAS UN CHAMP REFUSÉ.** Un client
   * bavard, un objet `loose`, un SDK plus verbeux : et l'IBAN arrive dans le
   * corps de la requête, donc dans les journaux d'accès, donc dans la
   * sauvegarde. *Ce qu'on promet de ne jamais recevoir se refuse ; il ne
   * s'omet pas.*
   */
  it.each(["iban", "accountNumber", "account_number", "bic", "swift", "routingNumber"])(
    "⛔ un corps qui porte `%s` est refusé, et Stripe n'est jamais appelé",
    async (interdit) => {
      const { next } = await appeler({ token: JETON, [interdit]: "FR7630006000011234567890189" });
      expect(codeDuRefus(next)).toBe("BANK_DETAILS_NOT_ACCEPTED");
      expect(stripeMock.accounts.createExternalAccount).not.toHaveBeenCalled();
    }
  );

  /**
   * ⛔ **LA PRÉSENCE DE LA CLÉ SUFFIT, MÊME VIDE.** On constate, on ne lit
   * pas : *lire pour refuser, c'est déjà avoir lu.*
   */
  it("⛔ même vide, même `null` : c'est la CLÉ qui est refusée, pas sa valeur", async () => {
    expect(codeDuRefus((await appeler({ token: JETON, iban: "" })).next)).toBe("BANK_DETAILS_NOT_ACCEPTED");
    expect(codeDuRefus((await appeler({ token: JETON, bic: null })).next)).toBe("BANK_DETAILS_NOT_ACCEPTED");
  });

  /**
   * ⛔ **ET CE REFUS PASSE AVANT LA FENÊTRE SUDO.** Sinon un client fautif
   * ferait partir un code e-mail au membre, puis échouerait : *on ne fait pas
   * payer une erreur de client par un dérangement de la personne.*
   */
  it("⛔ et il passe AVANT la fenêtre sudo — aucun code e-mail pour une erreur de client", async () => {
    await appeler({ token: JETON, iban: "x" });
    expect(requireSudo).not.toHaveBeenCalled();
  });
});

describe("② le jeton est validé par sa FORME, avant tout", () => {
  it.each([
    ["absent", {}],
    ["vide", { token: "" }],
    ["pas une chaîne", { token: 42 }],
    ["mauvais préfixe", { token: "tok_1ABCdef" }],
    ["caractères interdits", { token: "btok_1ABC-def" }],
  ])("⛔ %s → BANK_TOKEN_INVALID, et Stripe n'est pas appelé", async (_cas, body) => {
    const { next } = await appeler(body);
    expect(codeDuRefus(next)).toBe("BANK_TOKEN_INVALID");
    expect(stripeMock.accounts.createExternalAccount).not.toHaveBeenCalled();
  });

  it("un jeton bien formé passe cette porte", async () => {
    const { next } = await appeler({ token: JETON });
    expect(next).not.toHaveBeenCalled();
  });
});

describe("③ sans compte Connect, il n'y a rien à rattacher", () => {
  it("⛔ STRIPE_ACCOUNT_MISSING, et la fenêtre sudo n'a pas été ouverte", async () => {
    prismaMock.carrierPage.findUnique.mockResolvedValue(null);
    const { next } = await appeler({ token: JETON });
    expect(codeDuRefus(next)).toBe("STRIPE_ACCOUNT_MISSING");
    expect(requireSudo).not.toHaveBeenCalled();
  });

  it("⛔ une page de Voyageur SANS `stripeAccountId` est le même cas", async () => {
    prismaMock.carrierPage.findUnique.mockResolvedValue({ stripeAccountId: null });
    expect(codeDuRefus((await appeler({ token: JETON })).next)).toBe("STRIPE_ACCOUNT_MISSING");
  });
});

describe("④ la fenêtre sudo garde le geste, et elle passe AVANT Stripe", () => {
  /**
   * ⛔ **UN COMPTE EXTERNE CRÉÉ AVANT LA CONFIRMATION EST UN COMPTE QUE
   * PERSONNE N'A VOULU.** L'ordre est donc une propriété, pas une habitude de
   * rédaction.
   */
  it("⛔ sudo refusé → aucun appel à Stripe, aucune écriture", async () => {
    requireSudo.mockRejectedValue(
      Object.assign(new Error("sudo"), { details: { code: "SUDO_REQUIRED" } })
    );
    const { next } = await appeler({ token: JETON });
    expect(codeDuRefus(next)).toBe("SUDO_REQUIRED");
    expect(stripeMock.accounts.createExternalAccount).not.toHaveBeenCalled();
    expect(prismaMock.carrierPage.update).not.toHaveBeenCalled();
  });
});

describe("⑤ le succès : Stripe reçoit le jeton, Yamba n'écrit que quatre chiffres", () => {
  /**
   * ⛔ **`default_for_currency` EST LE CŒUR DU GESTE.** Sans lui, Stripe
   * ajoute le compte **en second** et continue de virer sur l'ancien — *un
   * compte ajouté sans être choisi est un membre qui attend un virement parti
   * ailleurs.*
   */
  it("⛔ le nouveau compte devient CELUI QUI REÇOIT", async () => {
    await appeler({ token: JETON });
    expect(stripeMock.accounts.createExternalAccount).toHaveBeenCalledWith("acct_1", {
      external_account: JETON,
      default_for_currency: true,
    });
  });

  /**
   * ⛔ **CE QUI EST ÉCRIT, ET RIEN D'AUTRE.** Quatre chiffres et une date.
   * Pas de titulaire, pas de banque, pas l'identifiant du compte externe —
   * *une base qui garde ce qu'elle a sous la main apprend à s'en servir.*
   */
  it("⛔ la base ne reçoit que `bankAccountLast4` et la date du changement", async () => {
    await appeler({ token: JETON });
    const [[appel]] = prismaMock.carrierPage.update.mock.calls;
    expect(appel.where).toEqual({ userId: "u-1" });
    expect(Object.keys(appel.data).sort()).toEqual(["bankAccountChangedAt", "bankAccountLast4"]);
    expect(appel.data.bankAccountLast4).toBe("4242");
    expect(appel.data.bankAccountChangedAt).toBeInstanceOf(Date);
  });

  it("et la réponse sert les quatre chiffres, rien de plus", async () => {
    const { res } = await appeler({ token: JETON });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, last4: "4242" });
  });

  /**
   * ⚠️ **UN `last4` ABSENT N'EST PAS UNE PANNE.** Stripe peut rendre un objet
   * de compte externe sans lui ; on écrit alors `null` plutôt que d'inventer.
   * *« Rien » et « on ne sait pas » sont le même « rien » ici : dans les deux
   * cas, l'écran dira « Aucun compte enregistré ».*
   */
  it("un `last4` absent est écrit `null`, jamais deviné", async () => {
    stripeMock.accounts.createExternalAccount.mockResolvedValue({ id: "ba_1" });
    const { res } = await appeler({ token: JETON });
    expect(prismaMock.carrierPage.update.mock.calls[0][0].data.bankAccountLast4).toBeNull();
    expect(res.json).toHaveBeenCalledWith({ success: true, last4: null });
  });
});

describe("⑥ sans session, rien ne commence", () => {
  it("⛔ UNAUTHENTICATED, et la base n'est même pas lue", async () => {
    const { next } = await appeler({ token: JETON }, null);
    expect(codeDuRefus(next)).toBe("UNAUTHENTICATED");
    expect(prismaMock.carrierPage.findUnique).not.toHaveBeenCalled();
  });
});

/**
 * ⛔ **CE FICHIER N'A AUCUN `import`, ET C'EST VOULU** : le contrôleur
 * construit son client Stripe au chargement du module, donc tout est
 * `jest.mock` + `require`, après les constantes. Sans ce `export {}`, le
 * fichier serait un **script** et ses constantes fuiraient dans la portée
 * globale de Jest — `fiches-sont-des-modules.spec.ts` l'a dit, et c'est la
 * même sortie que son voisin `privacy-requests.controller.spec.ts`.
 *
 * *Une contrainte de chargement ne dispense pas d'être un module.*
 */
export {};
