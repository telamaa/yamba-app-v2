/**
 * otp-refus-indistinguable.spec.ts — ÉCART OUVERT, mesuré, non corrigé (candidat D159)
 * ======================================================================================
 * **Mesuré sur la pile réelle le 02/12/2026**, deux appels suffisent à savoir si une
 * adresse a un compte Yamba :
 *
 *   `POST /auth/login/code/request` puis `POST /auth/login/code/verify` avec un code au hasard
 *     · adresse AVEC compte  → 401 `OTP_INCORRECT`, `attemptsLeft: 4`
 *     · adresse SANS compte  → 400 `OTP_EXPIRED`
 *
 * La demande, elle, est irréprochable : même corps, même `expiresAt`, même temps de
 * réponse (D158 1B, fiche dédiée dans `auth-login-code.controller.spec.ts`). **Le parcours
 * fuit un appel plus tard** — parce qu'aucun code n'est émis pour une adresse sans compte,
 * et que « il n'y a pas de code » a sa propre forme de refus.
 *
 * ── CE N'EST PAS UN DÉFAUT DE CE LOT ───────────────────────────────────────────────────
 * La même mesure donne le même écart sur « mot de passe oublié » (D45), en place depuis
 * des mois : `/auth/password/forgot` + `/auth/password/verify` répondent `OTP_INCORRECT`
 * pour un compte existant et `OTP_EXPIRED` sinon. Les cinq parcours partagent le moteur,
 * donc ce chemin-ci hérite du trou **par construction**, et le refermer ici seulement
 * n'aurait fermé qu'un cinquième du trou tout en laissant croire qu'il est fermé.
 *
 * ── POURQUOI CE N'EST PAS CORRIGÉ DANS CETTE PR ────────────────────────────────────────
 * Les deux issues sont des décisions, pas des correctifs :
 *   ① **Mentir au membre** : répondre `OTP_INCORRECT` quand aucun code n'existe, et donc
 *      annoncer « 4 essais restants » sur un code qui n'existe pas. Le membre insiste au
 *      lieu d'en redemander un — on échange une fuite contre une impasse.
 *   ② **Émettre un leurre** : ranger l'empreinte d'un code aléatoire pour une adresse sans
 *      compte, sans envoyer d'e-mail. Le refus devient identique, barème d'échecs compris.
 *      Mais cela écrit une clé par adresse sondée, et c'est un mécanisme de plus.
 * ② est probablement le bon choix (le quota par IP de D158 1F en borne déjà le coût), et
 * il touche les cinq parcours : *une décision d'architecture s'écrit AVANT le code.*
 *
 * ── CE QUE CETTE FICHE FAIT, ET POURQUOI ELLE EST `it.failing` ─────────────────────────
 * Elle appelle le MOTEUR RÉEL (Redis simulé) et compare les deux refus. L'attendu écrit
 * est le **correct**, jamais l'actuel (règle D126) : le jour où la décision est appliquée,
 * le corps passera, `it.failing` deviendra rouge, et il faudra venir retirer le `.failing`.
 * *Une fiche qui aurait figé l'écart aurait gardé le défaut contre sa propre correction.*
 * Et elle n'épingle pas deux littéraux : une fiche qui ne peut pas passer au vert ne garde
 * rien — elle décrit un regret.
 */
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

import { empreindreLeCode, resoudreLePoivre } from "./otp-empreinte";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { verifyLoginCodeOtp } = require("./auth.helper") as typeof import("./auth.helper");

const EMAIL_AVEC_CODE = "awa.diop@example.test";
const EMAIL_SANS_CODE = "personne@example.test";

/** Le `details` d'un refus — c'est CE QUE LE CLIENT VOIT, donc ce qui fuit ou non. */
async function detailsDuRefus(emailKey: string, code: string): Promise<unknown> {
  try {
    await verifyLoginCodeOtp(emailKey, code, "fr");
    throw new Error("la vérification a réussi : la fiche ne mesure plus ce qu'elle croit");
  } catch (e) {
    return (e as { details?: unknown }).details;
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

describe("ÉCART OUVERT (candidat D159) — deux appels ne doivent pas révéler qu'un compte existe", () => {
  it.failing("le refus d'un code absent est indistinguable du refus d'un code faux", async () => {
    const sansCompte = await detailsDuRefus(EMAIL_SANS_CODE, "000000");
    const avecCompte = await detailsDuRefus(EMAIL_AVEC_CODE, "000000");
    expect(sansCompte).toEqual(avecCompte);
  });
});
