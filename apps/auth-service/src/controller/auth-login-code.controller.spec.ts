/**
 * auth-login-code.controller.spec.ts — les trois routes de la connexion par code (D158)
 * ======================================================================================
 * **La fiche la plus importante de ce lot est l'anti-énumération**, et elle ne se lit pas
 * dans le code : il faut COMPARER les deux réponses. Une adresse qui a un compte et une
 * adresse qui n'en a pas doivent rendre le même corps, le même statut et le même champ
 * `expiresAt` — *la PRÉSENCE d'un champ est un canal d'information autant que sa valeur*
 * (D157 1E). Tout le reste du parcours est bâti là-dessus : si cette fiche tombe, la
 * discrétion de D158 1B tombe avec elle.
 *
 * Les doubles s'arrêtent aux vraies frontières : Prisma, Redis, le moteur OTP partagé et
 * `issueSession`. Le barème (`login-code-policy`), son magasin (`login-code.store`) et le
 * journal ont leurs propres fiches — ici on vérifie **l'orchestration**, c'est-à-dire
 * exactement ce que ce fichier a écrit et que personne d'autre ne garde.
 */
import type { EtatDesEnvois } from "../utils/login-code-policy";

const prismaMock = {
  user: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn() },
  memberAuthEvent: { create: jest.fn(async () => ({})) },
};

const EXPIRE_LE = "2026-12-02T10:10:00.000Z";
const helpers = {
  normalizeEmail: (e: string) => e.trim().toLowerCase(),
  localeFromHeaders: () => "fr",
  expirationDuCode: () => EXPIRE_LE,
  loginCodeLockSeconds: jest.fn(async () => 0),
  sendLoginCodeOtp: jest.fn(async () => ({ expiresAt: EXPIRE_LE })),
  verifyLoginCodeOtp: jest.fn(async () => undefined),
};

/** `envoyerSansRienReveler` est un « tire et oublie » : la fiche retient la promesse. */
const travauxDeFond: Array<Promise<unknown>> = [];
const issueSession = jest.fn(async () => ({ jti: "a".repeat(32), accessToken: "jeton.acces", refreshToken: "jeton.refresh" }));
const sessionMetaOf = jest.fn(() => ({ ip: "127.0.0.1", userAgent: "Chrome", device: "Chrome · macOS" }));
const notifyNewSignIn = jest.fn(async () => undefined);

// Le type de retour est ANNOTÉ : sans lui, Jest l'infère de la valeur initiale et
// `dernierEnvoiMs` vaut `null` pour toujours — une fiche qui simule « cinq envois à telle
// date » ne compilerait plus. C'est exactement ce que le contrôle « TypeScript (fiches de
// test) » existe pour attraper : un défaut qui ne vit que dans un `.spec.ts`.
const store = {
  lireLEtatDesEnvois: jest.fn<Promise<EtatDesEnvois>, [unknown, string, number]>(async () => ({ envois: 0, dernierEnvoiMs: null, fenetreOuverteAMs: null })),
  enregistrerUnEnvoi: jest.fn(async () => 1),
  oublierLesEnvois: jest.fn(async () => undefined),
  premierBlocageDeLaFenetre: jest.fn(async () => true),
};

jest.mock("@packages/libs/prisma", () => ({ __esModule: true, default: prismaMock }));
jest.mock("@packages/libs/redis", () => ({ __esModule: true, default: { get: jest.fn(), set: jest.fn(), del: jest.fn(), ttl: jest.fn(), incr: jest.fn(), expire: jest.fn() } }));
jest.mock("../utils/auth.helper", () => helpers);
jest.mock("../services/login-code.store", () => store);
jest.mock("../utils/notify-sign-in", () => ({ notifyNewSignIn }));
jest.mock("./auth.controller", () => ({
  issueSession,
  sessionMetaOf,
  envoyerSansRienReveler: (travail: () => Promise<unknown>) => {
    travauxDeFond.push(travail().catch(() => undefined));
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { requestLoginCode, resendLoginCode, verifyLoginCode } = require("./auth-login-code.controller") as typeof import("./auth-login-code.controller");

const MEMBRE = "64b00000000000000000aa01";
const EMAIL = "awa.diop@example.test";

const COMPTE = {
  id: MEMBRE,
  email: "Awa.Diop@example.test",
  emailNormalized: EMAIL,
  firstName: "Awa",
  lastName: "Diop",
  roles: ["user"],
  preferredLocale: "fr",
  isDeleted: false,
  accountStatus: "ACTIVE",
  emailSuppressedAt: null,
};

type Reponse = { statut: number; corps: unknown };
function faireLaReponse() {
  const vu: Reponse = { statut: 0, corps: undefined };
  const res = {
    status(code: number) {
      vu.statut = code;
      return res;
    },
    json(corps: unknown) {
      vu.corps = corps;
      return res;
    },
    cookie: jest.fn(),
    clearCookie: jest.fn(),
  };
  return { res: res as never, vu };
}
const faireLaRequete = (body: unknown, headers: Record<string, string> = {}) => ({ body, headers, ip: "203.0.113.7" }) as never;

async function viderLesTravaux() {
  while (travauxDeFond.length) await travauxDeFond.shift();
}

beforeEach(() => {
  jest.clearAllMocks();
  travauxDeFond.length = 0;
  helpers.loginCodeLockSeconds.mockResolvedValue(0);
  helpers.verifyLoginCodeOtp.mockResolvedValue(undefined);
  store.lireLEtatDesEnvois.mockResolvedValue({ envois: 0, dernierEnvoiMs: null, fenetreOuverteAMs: null });
  store.premierBlocageDeLaFenetre.mockResolvedValue(true);
});

/* ══ LA FICHE QUI PORTE LE RESTE ═══════════════════════════════════════════ */

describe("request — une adresse inconnue est INDISTINGUABLE d'une adresse connue (D158 1B)", () => {
  it("même statut, même corps, même expiresAt", async () => {
    const next = jest.fn();

    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    const connue = faireLaReponse();
    await requestLoginCode(faireLaRequete({ email: EMAIL }), connue.res, next);
    await viderLesTravaux();

    prismaMock.user.findFirst.mockResolvedValueOnce(null);
    const inconnue = faireLaReponse();
    await requestLoginCode(faireLaRequete({ email: "personne@example.test" }), inconnue.res, next);
    await viderLesTravaux();

    expect(connue.vu).toEqual(inconnue.vu);
    expect(connue.vu.statut).toBe(200);
    expect(connue.vu.corps).toEqual({ success: true, message: expect.any(String), expiresAt: EXPIRE_LE });
    expect(next).not.toHaveBeenCalled();
    // Et la conséquence réelle : l'un reçoit un e-mail, l'autre non — sans que la
    // réponse ne le dise.
    expect(helpers.sendLoginCodeOtp).toHaveBeenCalledTimes(1);
  });

  it("`expiresAt` est rendu même sans compte : son ABSENCE serait l'oracle", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce(null);
    const { res, vu } = faireLaReponse();
    await requestLoginCode(faireLaRequete({ email: "personne@example.test" }), res, jest.fn());
    expect((vu.corps as { expiresAt?: string }).expiresAt).toBe(EXPIRE_LE);
  });

  it("AUCUN compte n'est créé par cette route (D158 1A)", async () => {
    prismaMock.user.findFirst.mockResolvedValue(null);
    await requestLoginCode(faireLaRequete({ email: "personne@example.test" }), faireLaReponse().res, jest.fn());
    await resendLoginCode(faireLaRequete({ email: "personne@example.test" }), faireLaReponse().res, jest.fn());
    await viderLesTravaux();
    expect(prismaMock.user.create).not.toHaveBeenCalled();
    expect(helpers.sendLoginCodeOtp).not.toHaveBeenCalled();
  });

  it("une adresse absente du corps est un 400, pas un 200 muet", async () => {
    const next = jest.fn();
    await requestLoginCode(faireLaRequete({}), faireLaReponse().res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400, details: { code: "MISSING_FIELDS" } }));
  });
});

/* ══ QUI REÇOIT UN CODE, ET QUI N'EN REÇOIT PAS ════════════════════════════ */

describe("request — le destinataire est filtré comme partout ailleurs (D35, D158 1C)", () => {
  it("le filtre Mongo écarte un compte effacé ET une adresse en liste de suppression", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    await requestLoginCode(faireLaRequete({ email: EMAIL }), faireLaReponse().res, jest.fn());
    await viderLesTravaux();
    const where = prismaMock.user.findFirst.mock.calls[0][0].where;
    expect(where.isDeleted).toBe(false);
    // `emailSuppressedAt: null` seul MANQUERAIT les documents où le champ est ABSENT :
    // le `OR` avec `isSet` est la seule forme qui attrape les deux (piège payé 7 fois).
    expect(where.OR).toEqual([{ emailSuppressedAt: null }, { emailSuppressedAt: { isSet: false } }]);
  });

  it("l'adresse est NORMALISÉE avant toute lecture : « Awa.Diop@… » et « awa.diop@… » sont le même compte", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    await requestLoginCode(faireLaRequete({ email: "  Awa.Diop@Example.test  " }), faireLaReponse().res, jest.fn());
    expect(prismaMock.user.findFirst.mock.calls[0][0].where.emailNormalized).toBe(EMAIL);
  });

  it("un compte SUSPENDU reçoit bien son code : taire l'e-mail révélerait la sanction", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce({ ...COMPTE, accountStatus: "SUSPENDED" });
    await requestLoginCode(faireLaRequete({ email: EMAIL }), faireLaReponse().res, jest.fn());
    await viderLesTravaux();
    expect(helpers.sendLoginCodeOtp).toHaveBeenCalledTimes(1);
  });

  it("un verrou de saisie actif n'envoie rien : un code qu'on ne peut pas saisir est un e-mail pour rien", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    helpers.loginCodeLockSeconds.mockResolvedValueOnce(1800);
    await requestLoginCode(faireLaRequete({ email: EMAIL }), faireLaReponse().res, jest.fn());
    await viderLesTravaux();
    expect(helpers.sendLoginCodeOtp).not.toHaveBeenCalled();
    expect(prismaMock.memberAuthEvent.create).not.toHaveBeenCalled();
  });
});

describe("request — le barème décide, et l'ordre des écritures protège le quota", () => {
  it("envoi autorisé : l'e-mail part AVANT que le compteur n'avance", async () => {
    const ordre: string[] = [];
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    helpers.sendLoginCodeOtp.mockImplementationOnce(async () => {
      ordre.push("email");
      return { expiresAt: EXPIRE_LE };
    });
    store.enregistrerUnEnvoi.mockImplementationOnce(async () => {
      ordre.push("compteur");
      return 1;
    });
    await requestLoginCode(faireLaRequete({ email: EMAIL }), faireLaReponse().res, jest.fn());
    await viderLesTravaux();
    // Une panne du fournisseur ne doit pas consommer le quota de quelqu'un qui n'a rien reçu.
    expect(ordre).toEqual(["email", "compteur"]);
    expect(prismaMock.memberAuthEvent.create).toHaveBeenCalledWith({
      data: { userId: MEMBRE, kind: "EMAIL_CODE_REQUESTED", ip: "203.0.113.7", device: "Chrome · macOS", lockSeconds: null },
    });
  });

  it("envoi EN PANNE : le compteur n'avance pas, le journal se tait, la réponse ne change pas", async () => {
    /**
     * **La fiche du dessus vérifie l'ORDRE, et l'ordre ne protégeait rien.**
     * `sendLoginCodeOtp` ne jetait jamais : son appelé `sendAuthEmail` est
     * best-effort et REND `false`, valeur qui était ignorée. Les deux lignes
     * étaient donc dans le bon ordre et s'exécutaient TOUTES LES DEUX — le
     * quota horaire de quelqu'un qui n'avait rien reçu était consommé, et le
     * commentaire juste au-dessus de l'appel affirmait le contraire.
     *
     * **Et il faut dire exactement ce que cette fiche garde**, sous peine de
     * refaire ici la faute qu'elle corrige ailleurs : elle tient la MOITIÉ
     * contrôleur — « si l'envoi refuse, ce fichier n'avance pas le compteur,
     * ne journalise pas, et ne trahit pas la panne ». Elle rougirait si
     * l'`await` de la ligne d'envoi disparaissait. La moitié qui manquait,
     * « l'envoi REFUSE quand l'e-mail n'est pas parti », appartient à
     * `utils/otp-envoi-decide.spec.ts`, et c'est là qu'elle est tenue.
     * *Deux fiches vertes séparément ne valent que si leur jointure est dite.*
     */
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    helpers.sendLoginCodeOtp.mockRejectedValueOnce(
      Object.assign(new Error("Could not send the code. Please try again."), { statusCode: 503 })
    );

    const r = faireLaReponse();
    await requestLoginCode(faireLaRequete({ email: EMAIL }), r.res, jest.fn());
    await viderLesTravaux();

    expect(store.enregistrerUnEnvoi).not.toHaveBeenCalled();
    // Le journal dirait « code demandé » d'un code qui n'est jamais parti.
    expect(prismaMock.memberAuthEvent.create).not.toHaveBeenCalled();
    // **Et la discrétion tient** : la panne ne doit pas devenir l'oracle que
    // D158 1B ferme — une adresse sans compte n'envoie rien et répond pareil.
    expect(r.vu.statut).toBe(200);
    expect(r.vu.corps).toMatchObject({ success: true, expiresAt: EXPIRE_LE });
  });

  it("cooldown : aucun e-mail, et AUCUNE ligne de journal (ce n'est pas un blocage)", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    store.lireLEtatDesEnvois.mockResolvedValueOnce({ envois: 1, dernierEnvoiMs: Date.now(), fenetreOuverteAMs: Date.now() });
    await requestLoginCode(faireLaRequete({ email: EMAIL }), faireLaReponse().res, jest.fn());
    await viderLesTravaux();
    expect(helpers.sendLoginCodeOtp).not.toHaveBeenCalled();
    expect(prismaMock.memberAuthEvent.create).not.toHaveBeenCalled();
  });

  it("plafond atteint : aucun e-mail, UNE ligne de blocage avec sa durée", async () => {
    const t = Date.now();
    prismaMock.user.findFirst.mockResolvedValue(COMPTE);
    store.lireLEtatDesEnvois.mockResolvedValue({ envois: 5, dernierEnvoiMs: t, fenetreOuverteAMs: t });
    await requestLoginCode(faireLaRequete({ email: EMAIL }), faireLaReponse().res, jest.fn());
    await viderLesTravaux();
    expect(helpers.sendLoginCodeOtp).not.toHaveBeenCalled();
    expect(prismaMock.memberAuthEvent.create).toHaveBeenCalledWith({
      data: { userId: MEMBRE, kind: "EMAIL_CODE_BLOCKED", ip: "203.0.113.7", device: "Chrome · macOS", lockSeconds: expect.any(Number) },
    });

    // Rappelé dix fois : le journal garde UNE ligne par fenêtre, sinon une boucle
    // d'appels noierait les autres lignes.
    prismaMock.memberAuthEvent.create.mockClear();
    store.premierBlocageDeLaFenetre.mockResolvedValue(false);
    for (let i = 0; i < 10; i += 1) await requestLoginCode(faireLaRequete({ email: EMAIL }), faireLaReponse().res, jest.fn());
    await viderLesTravaux();
    expect(prismaMock.memberAuthEvent.create).not.toHaveBeenCalled();
  });

  it("`/resend` se comporte exactement comme `/request` : un renvoi est un envoi de plus", async () => {
    prismaMock.user.findFirst.mockResolvedValue(COMPTE);
    const r1 = faireLaReponse();
    await requestLoginCode(faireLaRequete({ email: EMAIL }), r1.res, jest.fn());
    await viderLesTravaux();
    const r2 = faireLaReponse();
    await resendLoginCode(faireLaRequete({ email: EMAIL }), r2.res, jest.fn());
    await viderLesTravaux();
    expect(r2.vu).toEqual(r1.vu);
    expect(helpers.sendLoginCodeOtp).toHaveBeenCalledTimes(2);
  });
});

/* ══ VÉRIFIER LE CODE ══════════════════════════════════════════════════════ */

describe("verify — le code d'abord, le compte ENSUITE (D158 1C)", () => {
  it("code valide, compte actif : la MÊME session que le mot de passe, et le même corps", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    const { res, vu } = faireLaReponse();
    const next = jest.fn();
    await verifyLoginCode(faireLaRequete({ email: EMAIL, otp: "123456", rememberMe: true }), res, next);

    expect(next).not.toHaveBeenCalled();
    expect(issueSession).toHaveBeenCalledWith(res, COMPTE, true, expect.objectContaining({ device: "Chrome · macOS" }), "cookies");
    expect(vu.statut).toBe(200);
    expect(vu.corps).toEqual({
      message: "Login successful!",
      user: { id: MEMBRE, email: COMPTE.email, firstName: "Awa", lastName: "Diop", roles: ["user"] },
    });
    // Le quota de codes n'a plus d'objet, et le titulaire est averti du nouvel appareil (D78).
    expect(store.oublierLesEnvois).toHaveBeenCalledWith(expect.anything(), EMAIL);
    expect(notifyNewSignIn).toHaveBeenCalledWith(expect.objectContaining({ userId: MEMBRE, currentJti: "a".repeat(32) }));
    expect(prismaMock.memberAuthEvent.create).toHaveBeenCalledWith({
      data: { userId: MEMBRE, kind: "EMAIL_CODE_SUCCEEDED", ip: "203.0.113.7", device: "Chrome · macOS", lockSeconds: null },
    });
  });

  it("`x-token-delivery: body` rend les jetons dans le corps et ne pose aucun cookie (A201)", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    const { res, vu } = faireLaReponse();
    await verifyLoginCode(faireLaRequete({ email: EMAIL, otp: "123456" }, { "x-token-delivery": "body" }), res, jest.fn());
    expect(issueSession).toHaveBeenCalledWith(res, COMPTE, false, expect.anything(), "body");
    expect((vu.corps as { tokens?: unknown }).tokens).toEqual(expect.objectContaining({ accessToken: "jeton.acces", refreshToken: "jeton.refresh" }));
  });

  it("compte suspendu : le code est VÉRIFIÉ, puis refusé avec ACCOUNT_SUSPENDED — le même code que le mot de passe", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce({ ...COMPTE, accountStatus: "SUSPENDED" });
    const next = jest.fn();
    await verifyLoginCode(faireLaRequete({ email: EMAIL, otp: "123456" }), faireLaReponse().res, next);
    expect(helpers.verifyLoginCodeOtp).toHaveBeenCalled(); // la crypto a bien eu lieu AVANT
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401, details: { code: "ACCOUNT_SUSPENDED" } }));
    expect(issueSession).not.toHaveBeenCalled();
  });

  it("adresse inconnue ou compte effacé : la réponse d'un code périmé, jamais « compte introuvable »", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce(null);
    const next = jest.fn();
    await verifyLoginCode(faireLaRequete({ email: "personne@example.test", otp: "123456" }), faireLaReponse().res, next);
    const refus = next.mock.calls[0][0];
    expect(refus.details).toEqual({ type: "otp", code: "OTP_EXPIRED", locked: false });
    expect(String(refus.message)).not.toMatch(/account|user|compte/i);
    expect(issueSession).not.toHaveBeenCalled();
  });

  it("adresse ou code absent : 400 MISSING_FIELDS, et le moteur n'est pas sollicité", async () => {
    const next = jest.fn();
    await verifyLoginCode(faireLaRequete({ email: EMAIL }), faireLaReponse().res, next);
    await verifyLoginCode(faireLaRequete({ otp: "123456" }), faireLaReponse().res, next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(helpers.verifyLoginCodeOtp).not.toHaveBeenCalled();
  });
});

describe("verify — un refus passe TEL QUEL, et s'inscrit au journal", () => {
  it("code incorrect : le refus du moteur n'est pas réécrit (ses essais restants arrivent au client)", async () => {
    const refusDuMoteur = Object.assign(new Error("Incorrect code. 3 attempt(s) left before this code is invalidated."), {
      statusCode: 401,
      details: { type: "otp", code: "OTP_INCORRECT", attemptsLeft: 3, locked: false },
    });
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    helpers.verifyLoginCodeOtp.mockRejectedValueOnce(refusDuMoteur);
    const next = jest.fn();
    await verifyLoginCode(faireLaRequete({ email: EMAIL, otp: "000000" }), faireLaReponse().res, next);

    expect(next).toHaveBeenCalledWith(refusDuMoteur); // la MÊME instance : rien n'est recomposé
    expect(prismaMock.memberAuthEvent.create).toHaveBeenCalledWith({
      data: { userId: MEMBRE, kind: "EMAIL_CODE_FAILED", ip: "203.0.113.7", device: "Chrome · macOS", lockSeconds: null },
    });
  });

  it("palier atteint : le journal dit BLOCAGE et retient la DURÉE du verrou", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    helpers.verifyLoginCodeOtp.mockRejectedValueOnce(
      Object.assign(new Error("Incorrect code."), { statusCode: 429, details: { type: "otp", code: "OTP_INVALIDATED", locked: true, lockUntilSeconds: 1800, otpInvalidated: true } })
    );
    await verifyLoginCode(faireLaRequete({ email: EMAIL, otp: "000000" }), faireLaReponse().res, jest.fn());
    expect(prismaMock.memberAuthEvent.create).toHaveBeenCalledWith({
      data: { userId: MEMBRE, kind: "EMAIL_CODE_BLOCKED", ip: "203.0.113.7", device: "Chrome · macOS", lockSeconds: 1800 },
    });
  });

  it("échec sur une adresse SANS compte : aucune ligne — on ne constitue pas un fichier de non-membres", async () => {
    prismaMock.user.findFirst.mockResolvedValueOnce(null);
    helpers.verifyLoginCodeOtp.mockRejectedValueOnce(Object.assign(new Error("nope"), { details: { code: "OTP_EXPIRED" } }));
    await verifyLoginCode(faireLaRequete({ email: "personne@example.test", otp: "000000" }), faireLaReponse().res, jest.fn());
    expect(prismaMock.memberAuthEvent.create).not.toHaveBeenCalled();
  });

  it("une panne du journal n'empêche pas la connexion (le geste est une ENTRÉE)", async () => {
    const erreurs = jest.spyOn(console, "error").mockImplementation(() => undefined);
    prismaMock.user.findFirst.mockResolvedValueOnce(COMPTE);
    prismaMock.memberAuthEvent.create.mockRejectedValueOnce(new Error("Mongo indisponible"));
    const { res, vu } = faireLaReponse();
    const next = jest.fn();
    await verifyLoginCode(faireLaRequete({ email: EMAIL, otp: "123456" }), res, next);
    expect(next).not.toHaveBeenCalled();
    expect(vu.statut).toBe(200);
    expect(issueSession).toHaveBeenCalled();
    erreurs.mockRestore();
  });
});

/* ══ LE NIVEAU DE CE CHEMIN, LU DANS LA SOURCE ═════════════════════════════ */

describe("ce chemin est AAL1, et le code ne s'en écarte pas (D158 0B)", () => {
  const source = (() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { readFileSync } = require("node:fs");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { join } = require("node:path");
    const brut: string = readFileSync(join(__dirname, "auth-login-code.controller.ts"), "utf-8");
    return brut
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1")
      .trim();
  })();

  it("le dépouillement des commentaires a bien eu lieu", () => {
    expect(source.length).toBeGreaterThan(500);
    expect(source).toContain("export const verifyLoginCode");
    expect(source).not.toContain("AAL1"); // le mot n'existe que dans l'en-tête
  });

  it("AUCUNE fenêtre sudo n'est ouverte par une connexion par code", () => {
    // La fenêtre sudo (D65) est ce qui autorise un geste sensible. Un chemin d'entrée de
    // niveau AAL1 ne doit pas l'ouvrir : un geste sensible redemandera son propre code.
    expect(source.toLowerCase()).not.toContain("sudo");
  });

  it("la session est ouverte par `issueSession`, jamais par un jwt.sign local (D158 1I)", () => {
    expect(source).toContain("issueSession(res, user");
    expect(source).not.toMatch(/jwt\.sign|setCookie\(|storeRefreshSession/);
  });

  it("aucun compte n'est créé, et aucun mot de passe n'est touché", () => {
    expect(source).not.toMatch(/user\.create|prisma\.\$transaction|passwordHash|bcrypt/);
  });
});
