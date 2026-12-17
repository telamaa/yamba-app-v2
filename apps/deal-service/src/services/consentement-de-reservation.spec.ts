/**
 * consentement-de-reservation.spec.ts — R41.6 ③, D343
 * ====================================================
 * **Ce qu'elles gardent, et l'ordre est celui du risque.**
 *   ① **une version inconnue est REFUSÉE**, et le refus NOMME les documents ;
 *   ② **trois documents → trois lignes**, jamais deux ni quatre ;
 *   ③ **l'horodatage vient du serveur**, et la version du client ;
 *   ④ **`bookingId` est toujours renseigné** — sur Mongo, absent ≠ null ;
 *   ⑤ **la table ne ment pas** : chaque clé de version existe réellement dans
 *      `LEGAL_VERSIONS`, et chaque champ dans le contrat.
 */
import { LEGAL_VERSIONS } from "@packages/legal/versions";
import { AcceptedCarrierVersionsSchema, AcceptedLegalVersionsSchema } from "@packages/api-contracts";

import {
  DOCUMENTS_DE_LA_RESERVATION,
  DOCUMENTS_DE_L_ACCEPTATION,
  documentsPerimes,
  documentsPerimesVoyageur,
  lignesDeConsentement,
  lignesDeConsentementVoyageur,
} from "./consentement-de-reservation";

/** Ce qu'un client à jour envoie. */
const aJour = () => ({
  salesTerms: LEGAL_VERSIONS.sales_terms,
  transportContract: LEGAL_VERSIONS.transport_contract,
  shipperCharter: LEGAL_VERSIONS.shipper_charter,
});

describe("① une version que le serveur ne connaît pas est refusée", () => {
  it("un client à jour passe", () => {
    expect(documentsPerimes(aJour())).toEqual([]);
  });

  it.each(["salesTerms", "transportContract", "shipperCharter"] as const)(
    "une version périmée de %s est nommée",
    (champ) => {
      expect(documentsPerimes({ ...aJour(), [champ]: "2020-01-01" })).toEqual([champ]);
    }
  );

  it("et les trois périmés sont nommés ENSEMBLE, pas un par un", () => {
    /**
     * Le front doit pouvoir dire QUOI relire. Un refus qui nomme le premier
     * document trouvé ferait relire une seule page sur trois, puis échouer
     * encore. *Un refus qui ne dit pas tout ce qui cloche se paie en
     * aller-retours.*
     */
    const perimes = documentsPerimes({
      salesTerms: "x",
      transportContract: "y",
      shipperCharter: "z",
    });
    expect(perimes).toHaveLength(3);
    expect(new Set(perimes)).toEqual(
      new Set(["salesTerms", "transportContract", "shipperCharter"])
    );
  });

  it("une chaîne vide n'est pas « pas de version », c'est une version fausse", () => {
    // Le contrat impose déjà `min(1)` ; la règle ne doit pas, EN PLUS, traiter
    // le vide comme un cas d'exception — sinon deux endroits décident.
    expect(documentsPerimes({ ...aJour(), salesTerms: "" })).toEqual(["salesTerms"]);
  });

  it("une version proche mais pas égale est refusée — pas de tolérance", () => {
    const presque = `${LEGAL_VERSIONS.sales_terms} `;
    expect(documentsPerimes({ ...aJour(), salesTerms: presque })).toEqual(["salesTerms"]);
  });
});

describe("② trois documents, trois lignes", () => {
  const lignes = () =>
    lignesDeConsentement({
      userId: "u1",
      bookingId: "b1",
      accepte: aJour(),
      now: new Date("2026-12-17T10:00:00.000Z"),
      ipAddress: "10.0.0.1",
      userAgent: "Yamba/1.0",
      locale: "fr",
    });

  it("exactement trois, et leurs types sont les trois attendus", () => {
    expect(lignes()).toHaveLength(3);
    expect(lignes().map((l) => l.type).sort()).toEqual([
      "SALES_TERMS",
      "SHIPPER_CHARTER",
      "TRANSPORT_CONTRACT",
    ]);
  });

  it("chaque ligne porte la version ENVOYÉE, pas celle que le serveur préfère", () => {
    /**
     * Le cœur de D343 1C. On vérifie avec des versions **volontairement
     * fausses** : si la fonction lisait `LEGAL_VERSIONS`, elle écrirait les
     * bonnes et cette fiche serait verte pour la pire des raisons.
     *
     * *Une preuve de consentement qui nomme un texte que le membre n'a pas vu
     * est pire qu'une absence de preuve : elle est fausse, et elle est signée.*
     */
    const inventees = { salesTerms: "A", transportContract: "B", shipperCharter: "C" };
    const ecrites = lignesDeConsentement({
      userId: "u1",
      bookingId: "b1",
      accepte: inventees,
      now: new Date(),
      ipAddress: null,
      userAgent: null,
      locale: null,
    });
    expect(ecrites.find((l) => l.type === "SALES_TERMS")?.version).toBe("A");
    expect(ecrites.find((l) => l.type === "TRANSPORT_CONTRACT")?.version).toBe("B");
    expect(ecrites.find((l) => l.type === "SHIPPER_CHARTER")?.version).toBe("C");
  });

  it("le contexte de dépôt voyage, et `null` reste `null`", () => {
    for (const l of lignes()) {
      expect(l.ipAddress).toBe("10.0.0.1");
      expect(l.userAgent).toBe("Yamba/1.0");
      expect(l.locale).toBe("fr");
    }
  });
});

describe("③ l'horodatage est celui du serveur", () => {
  it("toutes les lignes portent EXACTEMENT l'instant passé", () => {
    /**
     * *C'est la seule date qu'une partie ne puisse pas choisir.* Et les trois
     * lignes portent le MÊME instant : un seul geste, trois documents — trois
     * dates différentes laisseraient croire à trois gestes.
     */
    const now = new Date("2026-12-17T10:00:00.000Z");
    const lignes = lignesDeConsentement({
      userId: "u1",
      bookingId: "b1",
      accepte: aJour(),
      now,
      ipAddress: null,
      userAgent: null,
      locale: null,
    });
    for (const l of lignes) expect(l.acceptedAt).toBe(now);
    expect(new Set(lignes.map((l) => l.acceptedAt.getTime())).size).toBe(1);
  });
});

describe("④ `bookingId` est toujours renseigné — absent ≠ null sur Mongo", () => {
  it("aucune ligne ne sort sans sa réservation", () => {
    /**
     * Piège payé SIX fois dans ce dépôt : un champ absent n'est rattrapé par
     * aucun filtre Prisma+Mongo. Une ligne de consentement sans `bookingId`
     * serait introuvable depuis la réservation — donc inutilisable comme preuve.
     */
    for (const l of lignesDeConsentement({
      userId: "u1",
      bookingId: "b1",
      accepte: aJour(),
      now: new Date(),
      ipAddress: null,
      userAgent: null,
      locale: null,
    })) {
      expect(l.bookingId).toBe("b1");
      expect(l.userId).toBe("u1");
    }
  });
});

describe("⑤ la table ne ment pas", () => {
  it("chaque clé de version existe réellement dans LEGAL_VERSIONS", () => {
    // Une clé inventée rendrait `undefined`, et TOUT serait déclaré périmé.
    for (const d of DOCUMENTS_DE_LA_RESERVATION) {
      expect(LEGAL_VERSIONS[d.cleDeVersion]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("chaque champ de la table est un champ du CONTRAT", () => {
    // Le contrat est la frontière : un champ de la table absent du schéma
    // serait `undefined` à l'exécution, avec un typecheck vert côté service.
    const champs = DOCUMENTS_DE_LA_RESERVATION.map((d) => d.champ).sort();
    const duContrat = Object.keys(AcceptedLegalVersionsSchema.shape).sort();
    expect(champs).toEqual(duContrat);
  });

  it("la table couvre TROIS documents, et le compte est gardé", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons* — et
    // ici, une table vide ferait passer n'importe quelle version.
    expect(DOCUMENTS_DE_LA_RESERVATION).toHaveLength(3);
    expect(new Set(DOCUMENTS_DE_LA_RESERVATION.map((d) => d.type)).size).toBe(3);
  });
});

describe("⑥ le Voyageur accepte DEUX documents, et pas les mêmes — R41.6 ⑥ (D344)", () => {
  const aJourVoyageur = () => ({
    carrierCharter: LEGAL_VERSIONS.carrier_charter,
    transportContract: LEGAL_VERSIONS.transport_contract,
  });

  it("exactement deux documents, et jamais les CGV", () => {
    /**
     * D344 1G. Les CGV régissent la vente du service de mise en relation **à
     * l'Expéditeur** : les faire accepter au Voyageur lui ferait signer un
     * contrat auquel il n'est pas partie.
     */
    expect(DOCUMENTS_DE_L_ACCEPTATION).toHaveLength(2);
    expect(DOCUMENTS_DE_L_ACCEPTATION.map((d) => d.type)).not.toContain("SALES_TERMS");
  });

  it("les DEUX listes ne se confondent pas, et aucune n'est incluse dans l'autre", () => {
    /**
     * **La garde qui compte** : deux listes qui se ressemblent finissent par se
     * recopier. Celle de l'Expéditeur porte la charte Expéditeur et les CGV ;
     * celle du Voyageur porte la charte Voyageur. Seul le contrat de transport
     * est commun — ils en sont tous deux parties.
     */
    // `Set<string>` et non le type littéral : les deux unions sont DISJOINTES,
    // donc `voyageur.has("SHIPPER_CHARTER")` ne compile pas sur un type étroit.
    // Jest passait, `TypeScript (fiches de test)` a dit non — **troisième fois de
    // la session** que ce contrôle voit ce que Jest ne voit pas.
    const expediteur = new Set<string>(DOCUMENTS_DE_LA_RESERVATION.map((d) => d.type));
    const voyageur = new Set<string>(DOCUMENTS_DE_L_ACCEPTATION.map((d) => d.type));
    expect(expediteur.has("SHIPPER_CHARTER")).toBe(true);
    expect(voyageur.has("SHIPPER_CHARTER")).toBe(false);
    expect(voyageur.has("CARRIER_CHARTER")).toBe(true);
    expect(expediteur.has("CARRIER_CHARTER")).toBe(false);
    // Le seul document commun, et c'est voulu : les deux y sont parties.
    const communs = [...expediteur].filter((t) => voyageur.has(t));
    expect(communs).toEqual(["TRANSPORT_CONTRACT"]);
  });

  it("une version périmée du Voyageur est nommée", () => {
    expect(documentsPerimesVoyageur(aJourVoyageur())).toEqual([]);
    expect(documentsPerimesVoyageur({ ...aJourVoyageur(), carrierCharter: "2020-01-01" })).toEqual([
      "carrierCharter",
    ]);
  });

  it("deux lignes, leurs types, et la version ENVOYÉE", () => {
    const inventees = { carrierCharter: "A", transportContract: "B" };
    const lignes = lignesDeConsentementVoyageur({
      userId: "v1",
      bookingId: "b1",
      accepte: inventees,
      now: new Date("2026-12-18T09:00:00.000Z"),
      ipAddress: null,
      userAgent: null,
      locale: null,
    });
    expect(lignes).toHaveLength(2);
    expect(lignes.map((l) => l.type).sort()).toEqual(["CARRIER_CHARTER", "TRANSPORT_CONTRACT"]);
    // Si la fonction lisait LEGAL_VERSIONS, elle écrirait les BONNES versions et
    // cette fiche serait verte pour la pire des raisons.
    expect(lignes.find((l) => l.type === "CARRIER_CHARTER")?.version).toBe("A");
    expect(lignes.find((l) => l.type === "TRANSPORT_CONTRACT")?.version).toBe("B");
    for (const l of lignes) expect(l.bookingId).toBe("b1");
  });

  it("chaque clé de version du Voyageur existe, et chaque champ est au contrat", () => {
    for (const d of DOCUMENTS_DE_L_ACCEPTATION) {
      expect(LEGAL_VERSIONS[d.cleDeVersion]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const champs = DOCUMENTS_DE_L_ACCEPTATION.map((d) => d.champ).sort();
    expect(champs).toEqual(Object.keys(AcceptedCarrierVersionsSchema.shape).sort());
  });
});
