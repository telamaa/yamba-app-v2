/**
 * deal-request-blocage.spec.ts — la garde du point de création unique (D244, BLO-01/BLO-02)
 * ==========================================================================================
 * Ce qui est gardé ici n'est pas une fonction : c'est un ENDROIT. L'audit de
 * D244 a mesuré qu'il n'existe qu'un seul point, dans tout le dépôt, où deux
 * membres se lient — `POST /deals`, servi par `deal-request.service.ts`, avec
 * son point d'entrée d'argent `POST /deals/payment-intents`. La fiche lit donc
 * le fichier et exige que la garde soit aux **deux**, et dans le bon ORDRE.
 *
 * *Un refus certain se prononce avant le paiement* : refuser seulement à la
 * création du deal poserait l'empreinte bancaire d'abord — le défaut
 * ANO-API-12, déjà payé sur les plafonds CNF-06 dans ce même fichier.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { BOOKING_REQUEST_ERROR_CODES } from "@packages/api-contracts";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SOURCE = readFileSync(join(__dirname, "deal-request.service.ts"), "utf8");

/** Le code SEUL : un commentaire qui cite une règle n'est pas la règle. */
const CODE_SEUL = sansCommentaires(SOURCE);

describe("BLO-02 — le refus existe au contrat, neutre et sans auteur", () => {
  it("`BLOCKED` est dans la liste FERMÉE des codes de refus", () => {
    expect(BOOKING_REQUEST_ERROR_CODES).toContain("BLOCKED");
  });

  it("et aucun code ne nomme QUI a bloqué", () => {
    // *Dire à quelqu'un qu'il a été bloqué transforme une mise à distance en
    // motif de représailles* (doctrine SIG-04). Un `YOU_ARE_BLOCKED` ou un
    // `BLOCKED_BY_CARRIER` le dirait, et serait indétectable à la relecture :
    // la fiche vise donc la FAMILLE de noms, pas une orthographe.
    for (const code of BOOKING_REQUEST_ERROR_CODES) {
      expect(code).not.toMatch(/BLOCKED_BY|YOU_ARE|BLOCKER/);
    }
  });

  it("le refus ne transporte aucun `details` supplémentaire", () => {
    // `NEW_ACCOUNT_CAP` passe `{ cap, limit, value }` — c'est utile et sans
    // risque. Ici, tout détail (un id, un slug, un sens) révélerait l'auteur.
    const jet = /throw new BookingRequestError\("BLOCKED",[^;]*\);/.exec(CODE_SEUL);
    expect(jet).not.toBeNull();
    expect((jet as RegExpExecArray)[0]).not.toContain("{");
  });
});

describe("BLO-02 — la garde est aux DEUX points d'entrée", () => {
  it("elle est appelée deux fois, pas une", () => {
    const appels = CODE_SEUL.match(/await refuserSiBloques\(/g) ?? [];
    expect(appels).toHaveLength(2);
  });

  it("et la fiche a bien lu le fichier", () => {
    // *Toute fiche qui compte doit prouver qu'elle a lu* : un fichier renommé
    // rendrait zéro appel attendu zéro, donc une fiche verte et vide.
    expect(CODE_SEUL).toContain("async createPaymentIntent(");
    expect(CODE_SEUL).toContain("async createBooking(");
    expect(CODE_SEUL.length).toBeGreaterThan(5000);
  });

  it("L'ARGENT D'ABORD : dans CHAQUE corps, le refus précède tout le reste", () => {
    /**
     * Premier jet : je comparais les positions dans le FICHIER entier
     * (`indexOf("quoteOr400(")`), et c'était faux — la première occurrence
     * d'un nom est sa DÉFINITION, située au-dessus des deux méthodes. La
     * fiche rougissait sur un ordre correct.
     *
     * *Comparer deux positions dans un fichier ne dit rien de l'ordre
     * d'exécution.* On découpe donc chaque corps, et on garde l'ordre là où il
     * a un sens.
     */
    const corps = (nom: string) => {
      const debut = CODE_SEUL.indexOf(`async ${nom}(`);
      expect(debut).toBeGreaterThan(0); // sans l'offset, la tranche serait vide (D98)
      const suite = CODE_SEUL.indexOf("\n    async ", debut + 1);
      const tranche = CODE_SEUL.slice(debut, suite > debut ? suite : undefined);
      expect(tranche.length).toBeGreaterThan(400);
      return tranche;
    };

    const empreinte = corps("createPaymentIntent");
    const garde = empreinte.indexOf("await refuserSiBloques(");
    expect(garde).toBeGreaterThan(0);
    for (const apres of ["await provider.authorize(", "quoteOr400(", "checkCapacity("]) {
      expect(empreinte.indexOf(apres)).toBeGreaterThan(garde);
    }

    const reservation = corps("createBooking");
    const garde2 = reservation.indexOf("await refuserSiBloques(");
    expect(garde2).toBeGreaterThan(0);
    for (const apres of ["quoteOr400(", "checkCapacity(", "provider.retrieve("]) {
      expect(reservation.indexOf(apres)).toBeGreaterThan(garde2);
    }
  });
});

describe("BLO-01 — la garde est au point de CRÉATION, et nulle part ailleurs", () => {
  it("aucun geste du cycle de vie ne la consulte", () => {
    /**
     * Un blocage ne touche JAMAIS un deal vivant : ni son acceptation, ni sa
     * prise en charge, ni sa livraison, ni son règlement, ni l'avis qui suivra.
     * Les deux membres gardent leur obligation de coordonner la livraison en
     * cours — sinon le blocage deviendrait une **porte de sortie du paiement**.
     *
     * La fiche balaye les services du cycle de vie et refuse toute lecture de
     * blocage : *une fonctionnalité de confort qui permet d'échapper à une
     * obligation devient un outil d'évasion.*
     */
    const CYCLE = [
      "deal-lifecycle.service.ts",
      "deal-transport.service.ts",
      "deal-settlement.service.ts",
      "deal-rating.service.ts",
    ];
    let lus = 0;
    for (const fichier of CYCLE) {
      let source: string;
      try {
        source = readFileSync(join(__dirname, fichier), "utf8");
      } catch {
        continue; // un service renommé ne doit pas rougir ici, mais il ne compte pas
      }
      lus++;
      expect(source).not.toContain("blocage");
      expect(source).not.toContain("refuserSiBloques");
    }
    // Le balayage se garde lui-même : s'il ne lit rien, il ne prouve rien.
    expect(lus).toBeGreaterThanOrEqual(3);
  });
});
