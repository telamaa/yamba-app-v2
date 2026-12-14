/**
 * etape-bancaire.spec.ts — R41.13 ③ : l'étape que `SENT` ne savait pas dire.
 * ==========================================================================
 * `WALLET_PAYOUT_STATES.SENT` veut dire « le transfert est exécuté » : il
 * s'arrête au **solde Stripe du Voyageur**. L'étape suivante — le virement vers
 * **sa banque** — était invisible, et Yamba ne pouvait même pas l'apprendre : elle
 * écoutait `payout.failed` et **pas `payout.paid`** (corrigé par #689).
 *
 * ── POURQUOI AU NIVEAU DU PORTEFEUILLE, JAMAIS PAR LIGNE ───────────────────
 * **Stripe agrège** : un seul virement vers la banque couvre plusieurs
 * transferts. L'écrire par réservation serait écrire **N fois le même fait**.
 *
 * > *Le transfert appartient à la réservation. Le virement bancaire appartient
 * > au Voyageur.*
 */
import { CLES_DE_LA_BANQUE, libelleDeLaBanque } from "@packages/api-contracts";

import { toBankLeg, type CarrierBankRecord } from "./wallet.service";

const page = (over: Partial<NonNullable<CarrierBankRecord>> = {}): CarrierBankRecord => ({
  payoutsBlockedReason: null,
  bankAccountLast4: null,
  bankAccountChangedAt: null,
  lastBankPayoutAt: null,
  lastBankPayoutStatus: null,
  ...over,
});

describe("libelleDeLaBanque — un blocage prime sur une issue", () => {
  /** *Un état qui appelle une action prime sur un état qui informe.* */
  it.each([
    ["BANK_VERIFICATION", "bankVerification"],
    ["BANK_REJECTED", "bankRejected"],
    ["AWAITING_BANK_ACCOUNT", "bankNoAccount"],
    ["REQUIREMENTS_DUE", "bankRequirements"],
    ["ACCOUNT_RESTRICTED", "bankRestricted"],
  ] as const)("%s → %s, même si un virement a réussi", (blocage, attendu) => {
    expect(libelleDeLaBanque(blocage, "PAID")).toBe(attendu);
  });

  it("sans blocage, l'issue du dernier virement parle", () => {
    expect(libelleDeLaBanque(null, "PAID")).toBe("bankArrived");
    expect(libelleDeLaBanque(null, "FAILED")).toBe("bankRejected");
  });

  /**
   * **LE CAS FRANC.** Aucun virement connu n'est pas « rien n'arrive » : c'est
   * « on ne sait pas encore » — *« rien » et « on ne sait pas » ne sont pas le
   * même « rien »* (D277 ②).
   */
  it("aucun virement connu rend un état DISTINCT, jamais « arrivé » ni « rejeté »", () => {
    const r = libelleDeLaBanque(null, null);
    expect(r).toBe("bankUnknown");
    expect(r).not.toBe("bankArrived");
    expect(r).not.toBe("bankRejected");
  });

  it("toute combinaison rend une clé du jeu fermé", () => {
    const blocages = [null, "AWAITING_BANK_ACCOUNT", "BANK_VERIFICATION", "BANK_REJECTED", "REQUIREMENTS_DUE", "ACCOUNT_RESTRICTED"] as const;
    const issues = [null, "PAID", "FAILED"] as const;
    let n = 0;
    for (const b of blocages) {
      for (const i of issues) {
        expect(CLES_DE_LA_BANQUE).toContain(libelleDeLaBanque(b, i));
        n += 1;
      }
    }
    expect(n).toBe(18);
  });

  /** Une clé du jeu qu'aucune combinaison ne produit serait une traduction morte. */
  it("aucune clé du jeu n'est inatteignable", () => {
    const atteintes = new Set<string>();
    for (const b of [null, "AWAITING_BANK_ACCOUNT", "BANK_VERIFICATION", "BANK_REJECTED", "REQUIREMENTS_DUE", "ACCOUNT_RESTRICTED"] as const) {
      for (const i of [null, "PAID", "FAILED"] as const) atteintes.add(libelleDeLaBanque(b, i));
    }
    expect(CLES_DE_LA_BANQUE.filter((c) => !atteintes.has(c))).toEqual([]);
  });
});

describe("toBankLeg — ce que le portefeuille sert", () => {
  /** *Une absence de compte n'est pas un compte en panne*, et les deux ne se
   *  disent pas pareil à l'écran. */
  it("sans page de Voyageur, il n'y a pas d'étape bancaire — pas un état d'erreur", () => {
    expect(toBankLeg(null)).toBeNull();
  });

  it("il dérive l'état et reprend les quatre derniers chiffres", () => {
    const r = toBankLeg(page({ bankAccountLast4: "4242", lastBankPayoutStatus: "PAID" }));
    expect(r).toMatchObject({ state: "bankArrived", last4: "4242" });
  });

  /** Jamais l'IBAN : seulement de quoi RECONNAÎTRE son compte. */
  it("il ne sert jamais autre chose que les quatre derniers chiffres", () => {
    const r = toBankLeg(page({ bankAccountLast4: "4242" }));
    expect(Object.keys(r ?? {}).sort()).toEqual(["accountChangedAt", "last4", "lastPayoutAt", "state"]);
  });

  it("les dates sortent en ISO, et restent nulles quand elles le sont", () => {
    const quand = new Date("2026-12-14T08:00:00.000Z");
    const r = toBankLeg(page({ lastBankPayoutAt: quand, bankAccountChangedAt: quand }));
    expect(r?.lastPayoutAt).toBe("2026-12-14T08:00:00.000Z");
    expect(r?.accountChangedAt).toBe("2026-12-14T08:00:00.000Z");
    expect(toBankLeg(page())?.lastPayoutAt).toBeNull();
  });

  /**
   * Le changement de RIB suspend les virements : la date explique l'attente, et
   * c'est pour cela qu'elle est servie à côté de l'état.
   */
  it("un compte en vérification sert la date du changement", () => {
    const quand = new Date("2026-12-13T10:00:00.000Z");
    const r = toBankLeg(page({ payoutsBlockedReason: "BANK_VERIFICATION", bankAccountChangedAt: quand }));
    expect(r?.state).toBe("bankVerification");
    expect(r?.accountChangedAt).toBe("2026-12-13T10:00:00.000Z");
  });
});
