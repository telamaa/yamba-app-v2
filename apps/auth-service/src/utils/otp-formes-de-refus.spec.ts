/**
 * otp-formes-de-refus.spec.ts — les deux formes de refus, et pourquoi elles RESTENT distinctes (D159)
 * =====================================================================================================
 * Ce fichier a d'abord épinglé un ÉCART OUVERT en `it.failing` : « les deux refus doivent
 * être indistinguables ». **La mesure a fait renverser la décision**, et la fiche a donc
 * changé de nature — elle tient maintenant un comportement DÉCIDÉ, avec sa raison.
 *
 * ── CE QUI EST MESURÉ, ET QUI N'A PAS CHANGÉ ───────────────────────────────────────────
 * Deux appels distinguent un compte existant d'une adresse inconnue : `verify` rend
 * `OTP_INCORRECT` quand un code a été émis, `OTP_EXPIRED` quand il n'y en a pas. C'est
 * vrai ici et sur « mot de passe oublié » (D45), qui partage le moteur.
 *
 * ── POURQUOI ON NE LE CORRIGE PAS (D159) ───────────────────────────────────────────────
 * Parce que **`POST /auth/register` répond la même question en UN SEUL appel** : mesuré
 * sur la pile réelle, `409 EMAIL_ALREADY_USED` en 47 ms pour une adresse connue, `200` en
 * 1 088 ms pour une inconnue — deux oracles (le code ET l'écart de temps), sans
 * authentification et sans e-mail envoyé à la personne sondée.
 *
 * Émettre un leurre ici aurait fermé un oracle à deux appels pendant qu'un oracle à un
 * appel, vingt-trois fois plus rapide, reste ouvert sur la route la plus accessible du
 * service. *Un attaquant emprunte le chemin le moins cher ; une protection qui ne couvre
 * pas ce chemin-là n'est pas partielle, elle est nulle — et elle est pire que rien, parce
 * qu'elle rassure.*
 *
 * Et `register` ne se ferme pas sans impasse : répondre 200 à une adresse déjà prise
 * laisse son propriétaire — qui est presque toujours celui qui tape — devant un écran de
 * saisie **sans code à taper** (D159 0C).
 *
 * ── CE QUI EST PROMIS À LA PLACE, ET QUE CES FICHES TIENNENT ───────────────────────────
 * ① Aucune route qui envoie un e-mail à un tiers n'est un instrument de sondage : corps,
 *    statut, `expiresAt` et délai identiques (fiche de comparaison dans
 *    `auth-login-code.controller.spec.ts`).
 * ② La récolte est bornée par réseau (`limite-par-ip.spec.ts`).
 * ③ Les deux formes de refus sont **documentées**, donc attendues — elles ne peuvent plus
 *    changer par accident, dans un sens comme dans l'autre.
 *
 * **L'`it.failing` est RETIRÉ, pas reconduit.** Une fiche qui porte l'attendu d'une
 * correction qu'on a décidé de ne pas faire est un reproche permanent : elle passerait au
 * rouge le jour où quelqu'un « corrigerait » ce qu'on a choisi de ne pas corriger.
 * *Un écart ouvert s'épingle ; une décision s'éprouve.*
 */
// **CETTE FICHE POSE SON POIVRE ELLE-MÊME, ET C'EST UNE LEÇON PAYÉE ICI.** Elle appelle le
// moteur RÉEL, donc `resoudreLePoivre()`, qui **refuse de retomber sur une constante**
// (D157 1C) et jette quand ni `OTP_PEPPER` ni `ACCESS_TOKEN_SECRET` ne sont posés.
// En local, Nx charge le `.env` racine et la fiche était verte ; **en CI il n'y a pas de
// `.env`, et les quatre fiches sont tombées.** Mesuré sur la PR #477, reproduit en lançant
// jest SANS Nx. *Une fiche qui dépend de l'environnement de la machine n'éprouve pas le
// code, elle éprouve la machine* — et cette dépendance-là est invisible au poste de
// travail, qui est précisément là où on regarde.
// Depuis la PR #493, `apps/auth-service/jest.setup.ts` le pose pour TOUTES les suites :
// cette ligne est devenue redondante et reste comme trace — le piège a été repayé ici
// même trois semaines après que cet en-tête l'ait décrit.
process.env.OTP_PEPPER = "poivre-de-fiche-qui-ne-depend-d-aucun-env";

const magasin = new Map<string, string>();
jest.mock("@packages/libs/redis", () => ({
  __esModule: true,
  default: {
    async get(k: string) {
      return magasin.get(k) ?? null;
    },
    async set(k: string, v: string) {
      magasin.set(k, v);
      return "OK";
    },
    async del(...ks: string[]) {
      for (const k of ks) magasin.delete(k);
      return ks.length;
    },
    async ttl() {
      return -2; // aucun verrou actif
    },
  },
}));
jest.mock("@packages/email", () => ({ isEmailConfigured: () => false, sendTransactionalEmail: jest.fn() }));

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { empreindreLeCode, resoudreLePoivre } from "./otp-empreinte";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { verifyLoginCodeOtp } = require("./auth.helper") as typeof import("./auth.helper");

const EMAIL_AVEC_CODE = "awa.diop@example.test";
const EMAIL_SANS_CODE = "personne@example.test";

/**
 * Le `details` d'un refus — c'est CE QUE LE CLIENT VOIT, donc ce qui fuit ou non.
 *
 * **Le garde-fou de la ligne suivante n'est pas de la prudence, il répare un défaut réel
 * de cette fiche.** Le premier jet attrapait N'IMPORTE QUELLE erreur et lisait `.details`.
 * Quand le poivre manquait, les deux côtés rendaient donc `undefined`, la comparaison
 * passait, et `it.failing` basculait en « a réussi alors qu'il devait échouer » :
 * **la fiche annonçait que l'écart était fermé alors que rien ne l'était.** Une erreur qui
 * n'est pas un refus OTP est donc relancée, jamais interprétée.
 */
async function detailsDuRefus(emailKey: string, code: string): Promise<unknown> {
  try {
    await verifyLoginCodeOtp(emailKey, code, "fr");
    throw new Error("la vérification a RÉUSSI : la fiche ne mesure plus deux refus");
  } catch (e) {
    const details = (e as { details?: { type?: string } }).details;
    if (details?.type !== "otp") throw e; // panne de montage, pas un refus métier
    return details;
  }
}

beforeEach(() => {
  magasin.clear();
  // Une adresse POUR LAQUELLE un code a été émis (empreinte réelle, moteur réel).
  magasin.set(
    `otp:login_code:${EMAIL_AVEC_CODE}`,
    empreindreLeCode({ scope: "login_code", sujet: EMAIL_AVEC_CODE, code: "442143", poivre: resoudreLePoivre() })
  );
});

describe("le moteur OTP refuse bien un mauvais code et un code absent", () => {
  it("code faux sur une adresse qui en a un : OTP_INCORRECT, avec les essais restants", async () => {
    expect(await detailsDuRefus(EMAIL_AVEC_CODE, "000000")).toEqual({ type: "otp", code: "OTP_INCORRECT", attemptsLeft: 4, locked: false });
  });
  it("aucun code émis pour cette adresse : OTP_EXPIRED", async () => {
    expect(await detailsDuRefus(EMAIL_SANS_CODE, "000000")).toEqual({ type: "otp", code: "OTP_EXPIRED", locked: false });
  });
  it("le bon code passe — la fiche ci-dessous mesure donc bien deux REFUS", async () => {
    await expect(verifyLoginCodeOtp(EMAIL_AVEC_CODE, "442143", "fr")).resolves.toBeUndefined();
  });
});

describe("D159 — les deux formes restent DISTINCTES, et c'est décidé", () => {
  it("un code absent et un code faux ne rendent pas le même refus — comportement attendu, pas écart", async () => {
    const sansCode = await detailsDuRefus(EMAIL_SANS_CODE, "000000");
    const mauvaisCode = await detailsDuRefus(EMAIL_AVEC_CODE, "000000");
    expect(sansCode).not.toEqual(mauvaisCode);
    // La fiche nomme CE qui diffère, pour qu'un changement de forme se voie : le code de
    // refus, et la présence du compteur d'essais.
    expect(sansCode).toMatchObject({ code: "OTP_EXPIRED" });
    expect(mauvaisCode).toMatchObject({ code: "OTP_INCORRECT", attemptsLeft: expect.any(Number) });
  });

  it("et aucun des deux ne nomme un compte, un membre ou une adresse", async () => {
    // Ce que D159 ne concède PAS : le refus reste un refus de CODE. Il ne dit pas
    // « compte introuvable », il ne renvoie pas d'identifiant, il ne cite pas l'adresse.
    for (const email of [EMAIL_SANS_CODE, EMAIL_AVEC_CODE]) {
      const details = (await detailsDuRefus(email, "000000")) as Record<string, unknown>;
      expect(Object.keys(details).sort()).toEqual(expect.arrayContaining(["code", "locked", "type"]));
      expect(JSON.stringify(details)).not.toMatch(/@|user|account|compte|membre/i);
    }
  });

  it("la raison de ce choix est ÉCRITE dans la fiche, et elle cite la mesure", () => {
    // Un comportement contre-intuitif que rien n'explique se fait « corriger » par le
    // prochain lecteur. La mesure qui a renversé la décision doit donc vivre ici — et une
    // fiche vérifie qu'elle n'a pas été effacée par une relecture bien intentionnée.
    const source = readFileSync(join(__dirname, "otp-formes-de-refus.spec.ts"), "utf-8");
    expect(source).toContain("EMAIL_ALREADY_USED");
    expect(source).toMatch(/47 ms/);
    expect(source).toMatch(/D159/);
  });
});
