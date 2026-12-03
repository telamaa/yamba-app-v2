/**
 * otp-envoi-decide.spec.ts — un code parti, ou pas de code du tout
 * ================================================================
 * **Cette fiche existe parce qu'un commentaire avait raison et que le code ne le
 * suivait pas.** L'en-tête de `sendOtpScoped` annonçait, depuis D157, que
 * l'e-mail part avant l'écriture « pour qu'il ne reste aucun code si l'envoi
 * échoue ». L'ordre était bien celui-là. Mais `sendAuthEmail` est *best-effort* :
 * il ne jette jamais, il REND `false` — et la valeur était jetée. L'ordre
 * protégeait donc de l'exception, et de rien d'autre.
 *
 * *Un ordre d'instructions ne protège que de ce qui INTERROMPT.* Quand l'échec
 * se contente de répondre, il faut le LIRE. Les trois dégâts, tous dénoncés par
 * des commentaires qui ne tenaient pas, à trois endroits du dépôt :
 *
 *   ① Redis portait l'empreinte d'un code que personne n'avait reçu ;
 *   ② le cooldown de soixante secondes interdisait d'en redemander un ;
 *   ③ le quota horaire de la connexion par code était consommé (son contrôleur
 *      dit « l'e-mail part AVANT que le compteur n'avance » — c'était vrai de
 *      l'ordre des lignes, faux de l'effet).
 *
 * **Pourquoi une fiche de COMPORTEMENT et pas une relecture de la source.** La
 * fiche voisine (`otp-empreinte.spec.ts`) vérifiait déjà l'ORDRE en lisant le
 * fichier, et elle était verte pendant tout ce temps : elle avait raison sur ce
 * qu'elle regardait. *Une fiche qui lit l'ordre des lignes ne peut pas voir
 * qu'une valeur rendue est ignorée.* Celle-ci compte les écritures.
 */
/**
 * **CETTE FICHE A ÉTÉ VERTE EN LOCAL ET ROUGE EN CI, ET C'EST LA DEUXIÈME FOIS.**
 *
 * Elle appelle le moteur RÉEL, donc `resoudreLePoivre()`, qui **refuse de retomber
 * sur une constante** (D157 1C). En local Nx charge le `.env` racine ; **en CI il
 * n'y a pas de `.env`**, et neuf fiches sont tombées. `otp-formes-de-refus.spec.ts`
 * avait payé exactement cela sur la PR #477 et écrit la leçon dans son en-tête —
 * trois semaines plus tard, dans le même dossier, elle n'a servi à personne.
 *
 * *Une leçon écrite n'est pas une leçon apprise : ce qui empêche la répétition est
 * la STRUCTURE, pas la mémoire* (D105). Le poivre est donc posé une fois pour
 * toutes par `apps/auth-service/jest.setup.ts` (`setupFiles`), et plus aucune
 * fiche n'a à y penser. **Et la mesure se fait désormais dans la condition de la
 * CI** : `npx jest -c jest.config.cts` depuis `apps/auth-service`, sans Nx.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { AppError } from "@packages/error-handler";

/**
 * Les doubles s'arrêtent aux vraies frontières : Redis et l'envoi.
 *
 * **Les types d'arguments sont ANNOTÉS, et ce n'est pas de la décoration.** Sans
 * eux, Jest infère `mock.calls` comme un tuple VIDE : lire `appel[0]` est alors
 * une erreur `TS2493` que `tsc` voit et que Jest ne voit pas. C'est exactement
 * la raison d'être du contrôle « TypeScript (fiches de test) » — *un défaut qui
 * ne vit que dans un `.spec.ts` est invisible à toute la CI sans lui*, et il a
 * attrapé celui-ci dans la minute.
 */
const redisMock = {
  get: jest.fn<Promise<string | null>, [string]>(async () => null),
  // `set` est appelé à quatre OU cinq arguments (« EX », ttl, parfois « NX ») :
  // la liste reste ouverte plutôt que de figer une arité qui n'est pas une règle.
  set: jest.fn<Promise<string>, unknown[]>(async () => "OK"),
  del: jest.fn<Promise<number>, string[]>(async () => 1),
  ttl: jest.fn<Promise<number>, [string]>(async () => -2),
  incr: jest.fn<Promise<number>, [string]>(async () => 1),
  expire: jest.fn<Promise<number>, [string, number]>(async () => 1),
};
const sendAuthEmail = jest.fn<Promise<boolean>, [string, string | null | undefined, unknown]>(
  async () => true
);

jest.mock("@packages/libs/redis", () => ({ __esModule: true, default: redisMock }));
jest.mock("../emails/send-auth-email", () => ({ sendAuthEmail }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const helper = require("./auth.helper") as typeof import("./auth.helper");

/**
 * Les cinq parcours, par leur porte PUBLIQUE. On n'appelle pas `sendOtpScoped`
 * (il n'est pas exporté, et c'est bien) : on passe par ce que les contrôleurs
 * appellent vraiment — sinon la fiche garderait une fonction que personne
 * n'atteint.
 */
const PARCOURS: Array<[string, (prenom: string, email: string) => Promise<{ expiresAt: string }>]> = [
  ["register", (p, e) => helper.sendOtp(p, e, "fr")],
  ["forgot", (p, e) => helper.sendForgotPasswordOtp(p, e, "fr")],
  ["sudo", (p, e) => helper.sendSudoOtp(p, e, "fr")],
  ["login_code", (p, e) => helper.sendLoginCodeOtp(p, e, "fr")],
  ["email_change", (p, e) => helper.sendEmailChangeOtp(p, e, "fr")],
];

/**
 * Le refus d'une promesse, **narrowé** — et la fiche tombe si la promesse TIENT.
 *
 * `promesse.catch((e) => e as AppError)` donnait une union avec le cas de succès
 * (`tsc` le disait, Jest non) et, pire, laissait passer en silence une promesse
 * qui aurait réussi. *Une fiche qui attend un refus doit échouer sur un succès,
 * pas le lire.*
 */
async function refusDe(promesse: Promise<unknown>): Promise<AppError> {
  try {
    await promesse;
  } catch (erreur) {
    expect(erreur).toBeInstanceOf(AppError);
    return erreur as AppError;
  }
  throw new Error("l'envoi aurait dû refuser, il a réussi");
}

beforeEach(() => {
  jest.clearAllMocks();
  sendAuthEmail.mockResolvedValue(true);
  redisMock.set.mockResolvedValue("OK");
});

describe("l'envoi décide : un échec n'écrit RIEN", () => {
  it.each(PARCOURS)("%s — aucune clé posée quand l'e-mail ne part pas", async (_scope, envoyer) => {
    sendAuthEmail.mockResolvedValue(false);

    await expect(envoyer("Awa", "awa@example.test")).rejects.toBeInstanceOf(AppError);

    // ① et ② : ni empreinte ni cooldown. On compte TOUTES les écritures plutôt
    // que de chercher deux clés nommées : une troisième écriture ajoutée demain
    // serait tout aussi fautive, et ne se verrait pas d'une fiche qui nomme.
    expect(redisMock.set).not.toHaveBeenCalled();
  });

  it.each(PARCOURS)("%s — l'échec porte 503 et le code public OTP_SEND_FAILED", async (_scope, envoyer) => {
    sendAuthEmail.mockResolvedValue(false);

    const erreur = await refusDe(envoyer("Awa", "awa@example.test"));

    expect(erreur.statusCode).toBe(503);
    // A146 : le middleware d'erreur n'expose `details` que si `code` est une
    // chaîne. Sans ce champ, l'écran ne pourrait rien dire de la panne.
    expect(erreur.details).toEqual({ code: helper.OTP_SEND_FAILED });
    expect(helper.OTP_SEND_FAILED).toBe("OTP_SEND_FAILED");
  });

  it("le refus de l'envoi n'emprunte RIEN à la famille des refus de saisie", async () => {
    /**
     * `OtpErrorDetails` porte `locked`, `attemptsLeft`, `otpInvalidated` : des
     * champs qui décrivent une SAISIE. Aucune saisie n'a eu lieu ici. Ce dépôt a
     * déjà payé deux fois un contrôle qui affichait une valeur qu'il
     * n'appliquait pas (D99 3C, D100) — *un champ posé par habitude affirme
     * quelque chose que personne n'a vérifié.*
     */
    sendAuthEmail.mockResolvedValue(false);

    const erreur = await refusDe(helper.sendOtp("Awa", "awa@example.test", "fr"));
    const details = erreur.details as Record<string, unknown>;

    for (const champ of ["locked", "attemptsLeft", "lockUntilSeconds", "otpInvalidated", "type"]) {
      expect(details).not.toHaveProperty(champ);
    }
  });
});

describe("un envoi réussi écrit, lui", () => {
  it.each(PARCOURS)("%s — empreinte ET cooldown, portant le scope et l'adresse", async (scope, envoyer) => {
    const { expiresAt } = await envoyer("Awa", "awa@example.test");

    const clesEcrites = redisMock.set.mock.calls.map((appel) => String(appel[0]));
    expect(clesEcrites).toContain(`otp:${scope}:awa@example.test`);
    expect(clesEcrites).toContain(`otp_cooldown:${scope}:awa@example.test`);

    // D157 1E — c'est le serveur qui décide de l'expiration, en ISO UTC.
    expect(expiresAt).toMatch(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/);
  });

  it("le code NU n'est jamais la valeur écrite (D157 1A/1B)", async () => {
    await helper.sendOtp("Awa", "awa@example.test", "fr");

    const empreinte = redisMock.set.mock.calls.find((a) => String(a[0]).startsWith("otp:"))?.[1];
    // Six chiffres seraient le code lui-même. Une empreinte est plus longue.
    expect(String(empreinte)).not.toMatch(/^\d{6}$/);
    expect(String(empreinte).length).toBeGreaterThan(16);
  });

  it("l'e-mail part AVANT la première écriture — l'ordre tient toujours", async () => {
    /**
     * L'ordre reste nécessaire : il est ce qui rend l'exception utile. S'il
     * s'inversait un jour, l'écriture aurait lieu avant qu'on sache si le code
     * est parti, et le `throw` ne rattraperait plus rien. *On garde la raison,
     * pas seulement le remède.*
     */
    const journal: string[] = [];
    sendAuthEmail.mockImplementation(async () => {
      journal.push("envoi");
      return true;
    });
    redisMock.set.mockImplementation(async () => {
      journal.push("ecriture");
      return "OK";
    });

    await helper.sendOtp("Awa", "awa@example.test", "fr");

    expect(journal[0]).toBe("envoi");
    expect(journal.filter((e) => e === "envoi")).toHaveLength(1);
  });
});

describe("le quota horaire compte des codes PARTIS, pas des tentatives", () => {
  /**
   * **Le deuxième dégât, et c'est la pile réelle qui l'a trouvé.** La fiche
   * ci-dessus prouvait qu'aucune empreinte et aucun cooldown ne survivent à un
   * envoi raté ; un balayage des clés Redis après un vrai refus a montré qu'il
   * en restait une troisième : `otp_request_count`. *Une fiche ne trouve que
   * ce qu'elle regarde ; l'inventaire de ce qui RESTE trouve le reste.*
   *
   * La cause était une fonction qui faisait deux choses sous un seul nom
   * (`trackOtpRequestsScoped` : refuser ET enregistrer), appelée avant l'envoi
   * par ses SIX appelants. À la sixième panne d'affilée, le membre récoltait
   * une heure de verrou pour un e-mail jamais parti.
   */
  const CLE = (scope: string) => `otp_request_count:${scope}:awa@example.test`;

  it.each(PARCOURS)("%s — un envoi raté n'avance aucun compteur", async (_scope, envoyer) => {
    sendAuthEmail.mockResolvedValue(false);
    await refusDe(envoyer("Awa", "awa@example.test"));
    expect(redisMock.set).not.toHaveBeenCalled();
  });

  it.each([["register"], ["forgot"], ["sudo"], ["email_change"]])(
    "%s — un envoi réussi avance le compteur, lui",
    async (scope) => {
      const envoyer = PARCOURS.find(([s]) => s === scope)![1];
      await envoyer("Awa", "awa@example.test");
      expect(redisMock.set.mock.calls.map((a) => String(a[0]))).toContain(CLE(scope));
    }
  );

  it("`login_code` n'a PAS de compteur plat, et ce n'est pas un oubli", async () => {
    /**
     * Une porte d'entrée se tient avec un barème croissant, qui vit dans sa
     * propre règle pure (`login-code-policy.ts`) et son propre état
     * (`login-code.store.ts`). *Un second compteur, non lu, serait un état de
     * plus à maintenir pour rien* — et le jour où l'un des deux bougerait,
     * personne ne saurait lequel décide.
     */
    await helper.sendLoginCodeOtp("Awa", "awa@example.test", "fr");
    expect(redisMock.set.mock.calls.map((a) => String(a[0]))).not.toContain(CLE("login_code"));
  });

  it("l'enregistrement est DANS le moteur, pas chez l'appelant", () => {
    /**
     * **La forme compte autant que la correction.** Remettre les six appels dans
     * le bon ordre aurait marché — jusqu'au septième appelant. *Une règle
     * qu'il faut penser à appeler finit par n'être appelée que dans cinq cas
     * sur six* (D110 : une source de vérité qu'on n'importe pas est un
     * commentaire). Aucun contrôleur ne doit donc pouvoir compter un envoi.
     */
    const controleurs = ["auth.controller.ts", "privacy.controller.ts", "account.controller.ts"].map(
      (f) => readFileSync(join(__dirname, "..", "controller", f), "utf8")
    );
    for (const source of controleurs) {
      expect(source).not.toContain("otp_request_count");
      expect(source).not.toMatch(/track\w*OtpRequests/);
    }
    expect(controleurs.length).toBe(3);
  });
});
