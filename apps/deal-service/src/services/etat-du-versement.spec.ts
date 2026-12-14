/**
 * etat-du-versement.spec.ts — R41.13 ③ : où est l'argent, de bout en bout.
 * ========================================================================
 * La question posée était : *« savoir où se trouve l'argent — bloqué chez Yamba,
 * en cours de versement, versé »*. **Trois endroits, et un seul statut pour y
 * répondre** : `SENT` s'arrête au solde Stripe du Voyageur.
 *
 * Ces fiches gardent le libellé DÉRIVÉ des deux axes, et surtout **ce qu'il ne
 * doit jamais confondre**.
 */
import {
  CLES_DE_VERSEMENT,
  libelleDuVersement,
  type SignauxDeVersement,
} from "@packages/api-contracts";

const signaux = (over: Partial<SignauxDeVersement> = {}): SignauxDeVersement => ({
  transfert: "PENDING",
  blocage: null,
  ...over,
});

describe("le cours normal", () => {
  it("avant la remise, rien n'est programmé", () => {
    expect(libelleDuVersement(signaux({ transfert: null })).cle).toBe("awaitingHandover");
    expect(libelleDuVersement(signaux({ transfert: "PENDING" })).cle).toBe("awaitingHandover");
  });

  it("après la remise, l'échéance est connue et reprise telle quelle", () => {
    const r = libelleDuVersement(signaux({ transfert: "PENDING", echeance: "2026-12-20T09:00:00.000Z" }));
    expect(r.cle).toBe("scheduled");
    expect(r.echeance).toBe("2026-12-20T09:00:00.000Z");
    expect(r.partiDeChezYamba).toBe(false);
  });

  it("transfert parti, banque pas encore confirmée : « en route »", () => {
    const r = libelleDuVersement(signaux({ transfert: "SENT" }));
    expect(r.cle).toBe("onItsWay");
    expect(r.partiDeChezYamba).toBe(true);
  });

  /** **LE POINT DE LA DEMANDE** : Yamba n'apprenait JAMAIS qu'un virement avait
   *  réussi (elle n'écoutait que `payout.failed`). Ce cas-là n'existait pas. */
  it("virement confirmé par la banque : « arrivé »", () => {
    const r = libelleDuVersement(signaux({ transfert: "SENT", dernierVirement: "PAID" }));
    expect(r.cle).toBe("arrived");
    expect(r.partiDeChezYamba).toBe(true);
    expect(r.demandeUnGeste).toBe(false);
  });
});

describe("ce que le libellé ne doit JAMAIS confondre", () => {
  /**
   * Quand la banque rejette, l'argent **revient sur le solde Stripe du
   * Voyageur** : le transfert, lui, a RÉUSSI. Le libellé doit donc rester du
   * côté « parti de chez Yamba » — *le confondre avec un échec de transfert
   * ferait croire qu'il faut re-transférer, et Yamba paierait deux fois.*
   */
  it("un rejet bancaire reste un transfert RÉUSSI", () => {
    const r = libelleDuVersement(signaux({ transfert: "SENT", blocage: "BANK_REJECTED" }));
    expect(r.cle).toBe("blockedBankRejected");
    expect(r.partiDeChezYamba).toBe(true);
    expect(r.demandeUnGeste).toBe(true);
  });

  /** Un échec de TRANSFERT, lui, laisse l'argent chez Yamba. */
  it("un échec de transfert garde l'argent chez Yamba", () => {
    const r = libelleDuVersement(signaux({ transfert: "FAILED", blocage: "AWAITING_BANK_ACCOUNT" }));
    expect(r.partiDeChezYamba).toBe(false);
    expect(r.demandeUnGeste).toBe(true);
  });

  /**
   * *Un litige en cours prime sur un compte bancaire incomplet* : le second n'a
   * aucune importance tant que le premier n'est pas tranché.
   */
  it("un litige prime sur tout blocage bancaire", () => {
    const r = libelleDuVersement(signaux({ transfert: "FROZEN", blocage: "BANK_REJECTED" }));
    expect(r.cle).toBe("frozenDispute");
    expect(r.demandeUnGeste).toBe(false);
  });

  it("un renversement prime aussi, et appelle un administrateur", () => {
    expect(libelleDuVersement(signaux({ transfert: "REVERSED", blocage: "BANK_VERIFICATION" })).cle).toBe(
      "reversedAdmin"
    );
  });

  /** Le changement de RIB suspend les virements sans rien casser. */
  it("un compte en vérification ne demande AUCUN geste", () => {
    const r = libelleDuVersement(signaux({ transfert: "SENT", blocage: "BANK_VERIFICATION" }));
    expect(r.cle).toBe("blockedBankVerification");
    expect(r.demandeUnGeste).toBe(false);
  });
});

describe("robustesse et forme", () => {
  it("une échéance illisible n'invente pas de date", () => {
    expect(libelleDuVersement(signaux({ echeance: "pas-une-date" })).cle).toBe("awaitingHandover");
    expect(libelleDuVersement(signaux({ echeance: new Date("x") })).cle).toBe("awaitingHandover");
  });

  it("l'échéance n'est reprise QUE par le libellé qui l'utilise", () => {
    const r = libelleDuVersement(signaux({ transfert: "SENT", echeance: "2026-12-20T09:00:00.000Z" }));
    expect(r.echeance).toBeNull();
  });

  /** Un ensemble FERMÉ est ce qui permet d'exiger que les fronts traduisent
   *  tout : c'est l'angle mort de D83 (une clé calculée que ni `tsc` ni le
   *  contrôle i18n ne voient). */
  it("toute combinaison rend une clé du jeu fermé", () => {
    const transferts: SignauxDeVersement["transfert"][] = [null, "PENDING", "SENT", "FAILED", "FROZEN", "REVERSED"];
    const blocages: SignauxDeVersement["blocage"][] = [
      null,
      "AWAITING_BANK_ACCOUNT",
      "BANK_VERIFICATION",
      "BANK_REJECTED",
      "REQUIREMENTS_DUE",
      "ACCOUNT_RESTRICTED",
    ];
    const derniers: SignauxDeVersement["dernierVirement"][] = [null, "PAID", "FAILED"];
    let combinaisons = 0;
    for (const transfert of transferts) {
      for (const blocage of blocages) {
        for (const dernierVirement of derniers) {
          const r = libelleDuVersement({ transfert, blocage, dernierVirement });
          expect(CLES_DE_VERSEMENT).toContain(r.cle);
          combinaisons += 1;
        }
      }
    }
    expect(combinaisons).toBe(6 * 6 * 3);
  });

  /** Une clé du jeu qui ne sort jamais serait une traduction morte. */
  it("aucune clé du jeu n'est inatteignable, sauf « unknown » qui est le filet", () => {
    const atteintes = new Set<string>();
    const transferts: SignauxDeVersement["transfert"][] = [null, "PENDING", "SENT", "FAILED", "FROZEN", "REVERSED"];
    for (const transfert of transferts) {
      for (const blocage of [null, "AWAITING_BANK_ACCOUNT", "BANK_VERIFICATION", "BANK_REJECTED", "REQUIREMENTS_DUE", "ACCOUNT_RESTRICTED"] as SignauxDeVersement["blocage"][]) {
        for (const dernierVirement of [null, "PAID", "FAILED"] as SignauxDeVersement["dernierVirement"][]) {
          for (const echeance of [null, "2026-12-20T09:00:00.000Z"]) {
            atteintes.add(libelleDuVersement({ transfert, blocage, dernierVirement, echeance }).cle);
          }
        }
      }
    }
    const jamais = CLES_DE_VERSEMENT.filter((c) => c !== "unknown" && !atteintes.has(c));
    expect(jamais).toEqual([]);
  });
});
