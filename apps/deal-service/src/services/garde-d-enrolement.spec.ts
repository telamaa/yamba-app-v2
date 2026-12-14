/**
 * garde-d-enrolement.spec.ts — R41.12 ④ : le verrou change de porte.
 * ==================================================================
 * Le gate D31 exigeait le profil **ET** le compte Stripe pour **accepter** : le
 * Voyageur devait remplir un formulaire de paiement **avant même de savoir s'il
 * transportera**. C'est la friction que R41.12 vise.
 *
 * **Les deux conditions ne gardent pas la même chose.** Le profil dit qui se
 * présente à un Expéditeur ; le compte Stripe dit comment on sera payé — et il
 * n'a aucun rôle au moment d'accepter, *l'argent étant capturé sur le compte de
 * Yamba* (D39).
 *
 * ── POURQUOI À LA PRISE EN CHARGE ──────────────────────────────────────────
 * ① **Le dernier moment où un refus ne coûte rien à l'Expéditeur** — son colis
 * n'a pas encore quitté ses mains ; au versement, le transport a eu lieu.
 * ② **La seule vérification d'identité du côté qui TRANSPORTE** : reculer
 * jusqu'au versement laisserait un inconnu non vérifié **prendre un colis**
 * (D322 1B — échelon 3 de l'échelle d'identité, que l'utilisateur a validée).
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  refusPourAccepter,
  refusPourPrendreEnCharge,
  type EtatDEnrolement,
} from "./garde-d-enrolement";

const etat = (over: Partial<EtatDEnrolement> = {}): EtatDEnrolement => ({
  pageExiste: true,
  etape: "COMPLETE",
  dossierEnvoye: true,
  versementsActifs: true,
  ...over,
});

describe("accepter — le profil suffit", () => {
  it("un Voyageur au profil complet peut accepter, même sans Stripe", () => {
    expect(refusPourAccepter(etat({ dossierEnvoye: false, versementsActifs: false }))).toBeNull();
  });

  it("sans page de Voyageur, il ne peut pas", () => {
    expect(refusPourAccepter(etat({ pageExiste: false }))).toBe("PROFILE_INCOMPLETE");
  });

  it("resté à l'étape du profil, il ne peut pas non plus", () => {
    expect(refusPourAccepter(etat({ etape: "PROFILE" }))).toBe("PROFILE_INCOMPLETE");
  });

  /**
   * **C'EST LE CŒUR DU LOT** : accepter ne demande plus rien de Stripe.
   * *Un Voyageur s'engage avant de savoir comment il sera payé, comme n'importe
   * qui accepte un travail avant de donner son RIB.*
   */
  it("aucune condition de paiement ne subsiste à l'acceptation", () => {
    for (const dossierEnvoye of [true, false]) {
      for (const versementsActifs of [true, false]) {
        expect(refusPourAccepter(etat({ dossierEnvoye, versementsActifs }))).toBeNull();
      }
    }
  });
});

describe("prendre en charge — le profil ET le compte de versement", () => {
  it("tout en règle : rien ne bloque", () => {
    expect(refusPourPrendreEnCharge(etat())).toBeNull();
  });

  it("dossier non envoyé : refus de versement", () => {
    expect(refusPourPrendreEnCharge(etat({ dossierEnvoye: false }))).toBe("PAYOUTS_NOT_READY");
  });

  it("versements non actifs : refus de versement", () => {
    expect(refusPourPrendreEnCharge(etat({ versementsActifs: false }))).toBe("PAYOUTS_NOT_READY");
  });

  /**
   * *On demande d'abord ce qu'on peut obtenir sans sortir* : un profil
   * incomplet se répare dans Yamba, un dossier Stripe chez Stripe. L'ordre des
   * refus porte cette hiérarchie.
   */
  it("un profil incomplet prime sur un compte incomplet", () => {
    expect(refusPourPrendreEnCharge(etat({ etape: "PROFILE", versementsActifs: false }))).toBe(
      "PROFILE_INCOMPLETE"
    );
  });

  /** La garde de la prise en charge est STRICTEMENT plus exigeante que l'autre. */
  it("tout ce qui bloque l'acceptation bloque aussi la prise en charge", () => {
    const cas: Array<Partial<EtatDEnrolement>> = [
      {},
      { pageExiste: false },
      { etape: "PROFILE" },
      { dossierEnvoye: false },
      { versementsActifs: false },
      { pageExiste: false, versementsActifs: false },
    ];
    for (const c of cas) {
      if (refusPourAccepter(etat(c)) !== null) {
        expect(refusPourPrendreEnCharge(etat(c))).not.toBeNull();
      }
    }
    expect(cas).toHaveLength(6);
  });
});

describe("les deux portes du service lisent la bonne garde", () => {
  const lire = (f: string) =>
    readFileSync(join(__dirname, f), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");

  it("l'acceptation appelle refusPourAccepter", () => {
    expect(lire("deal-lifecycle.service.ts")).toContain("refusPourAccepter(");
  });

  it("la prise en charge appelle refusPourPrendreEnCharge", () => {
    expect(lire("deal-transport.service.ts")).toContain("refusPourPrendreEnCharge(");
  });

  /**
   * #694 l'a montré : exiger `charges_enabled` était un **drapeau emprunté** —
   * le compte d'un Voyageur n'encaisse jamais, et ce drapeau empêchait de
   * retirer `card_payments`. Les deux portes lisent donc les **versements**.
   */
  it.each(["deal-lifecycle.service.ts", "deal-transport.service.ts"])(
    "%s lit les versements, jamais l'encaissement",
    (fichier) => {
      const src = lire(fichier);
      expect(src).toContain("stripePayoutsEnabled");
      expect(src).not.toContain("stripeChargesEnabled");
    }
  );

  /** Le refus porte son MOTIF au client : *un code qui n'explique pas se devine.* */
  it.each(["deal-lifecycle.service.ts", "deal-transport.service.ts"])(
    "%s renvoie le motif du refus",
    (fichier) => {
      expect(lire(fichier)).toMatch(/\{ reason: refus \}/);
    }
  );
});

describe("le refus déplacé emporte son message, sur les DEUX fronts", () => {
  /**
   * **C'est la moitié du lot que l'on oublie.** Déplacer un verrou sans déplacer
   * son message laisse le Voyageur devant un « échec » générique **au pire
   * moment** : devant l'Expéditeur, le colis à la main.
   *
   * *Un refus déplacé qui n'emporte pas son message laisse un mur à la place
   * d'une porte.*
   *
   * On lit les deux écrans de prise en charge — *un refus métier se nomme sur
   * les deux fronts* (D244 3B).
   */
  const RACINE = resolve(__dirname, "../../../..");
  const lireF = (c: string) =>
    readFileSync(resolve(RACINE, c), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
      .replace(/^\s*\/\/.*$/gm, "");

  const ECRANS = [
    "apps/user-ui/src/components/carrier/deal/views/pickup/DealPickupClient.tsx",
    "apps/mobile/src/app/deal/[id]/pickup.tsx",
  ];

  it.each(ECRANS)("%s nomme CARRIER_ONBOARDING_REQUIRED", (chemin) => {
    expect(lireF(chemin)).toContain("CARRIER_ONBOARDING_REQUIRED");
  });

  it.each(ECRANS)("%s ne retombe pas sur un message générique pour ce code", (chemin) => {
    expect(lireF(chemin)).toMatch(/payoutSetupRequired/);
  });

  /** Et la phrase existe dans les QUATRE dictionnaires. */
  it.each([
    "apps/user-ui/messages/fr/carrierDealPickup.json",
    "apps/user-ui/messages/en/carrierDealPickup.json",
    "apps/mobile/messages/fr/pickup.json",
    "apps/mobile/messages/en/pickup.json",
  ])("%s porte la phrase", (chemin) => {
    expect(readFileSync(resolve(RACINE, chemin), "utf8")).toContain("payoutSetupRequired");
  });
});
