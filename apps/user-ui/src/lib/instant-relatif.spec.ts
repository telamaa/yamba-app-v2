/**
 * instant-relatif.spec.ts — l'heure d'un message et l'accordéon, côté SITE (D173)
 * ===============================================================================
 * Les deux modules sont dupliqués octet pour octet avec le téléphone, et une
 * fiche du téléphone vérifie cette égalité. **Celle-ci existe quand même**, pour
 * la raison que le CLAUDE.md énonce : une comparaison octet pour octet garde
 * l'ÉGALITÉ de deux fichiers, jamais le COMPORTEMENT d'une règle — *une règle
 * fausse des deux côtés reste verte.*
 */
import {
  attendMaReponse,
  cleDuResume,
  etatDeLAccordeon,
  type SignauxDuRendezVous,
  type StatutDuRendezVous,
} from "./accordeon-du-rendez-vous";
import {
  CADENCE_DE_RAFRAICHISSEMENT_MS,
  HEURE_MS,
  MINUTE_MS,
  doitSeRafraichir,
  instantRelatif,
} from "./instant-relatif";

describe("l'heure d'un message", () => {
  const maintenant = new Date(2026, 11, 10, 12, 0).getTime();
  const ilYa = (ms: number): string => new Date(maintenant - ms).toISOString();

  it("suit les cinq paliers", () => {
    expect(instantRelatif(ilYa(0), maintenant)).toEqual({ forme: "a-l-instant" });
    expect(instantRelatif(ilYa(5 * MINUTE_MS), maintenant)).toEqual({ forme: "minutes", valeur: 5 });
    expect(instantRelatif(ilYa(2 * HEURE_MS), maintenant)).toEqual({ forme: "heures", valeur: 2 });
    expect(instantRelatif(new Date(2026, 11, 9, 14, 0).toISOString(), maintenant).forme).toBe("hier");
    expect(instantRelatif(new Date(2026, 11, 1, 14, 0).toISOString(), maintenant).forme).toBe("date");
  });

  it("bascule au changement de JOUR, pas au bout de 24 h", () => {
    /**
     * 23h50 lu à 00h30 a quarante minutes : « il y a 40 min », pas « hier ». Et
     * hier 14h00 lu ce matin a vingt heures : on attend « hier à 14:00 », pas
     * « il y a 20 h ».
     */
    const minuitTrente = new Date(2026, 11, 10, 0, 30).getTime();
    expect(instantRelatif(new Date(2026, 11, 9, 23, 50).toISOString(), minuitTrente)).toEqual({
      forme: "minutes",
      valeur: 40,
    });
    const ceMatin = new Date(2026, 11, 10, 10, 0).getTime();
    expect(instantRelatif(new Date(2026, 11, 9, 14, 0).toISOString(), ceMatin).forme).toBe("hier");
  });

  it("ne rend jamais un écart négatif ni NaN", () => {
    // Horloge du navigateur en avance sur le serveur, ou date illisible : « il y
    // a -3 min » et « il y a NaN min » sont les deux seules choses illisibles.
    expect(instantRelatif(new Date(maintenant + 60_000).toISOString(), maintenant)).toEqual({
      forme: "a-l-instant",
    });
    expect(instantRelatif("pas une date", maintenant)).toEqual({ forme: "a-l-instant" });
  });

  it("ne rafraîchit que ce qui change", () => {
    // Laisser « hier » et les dates dans la boucle ferait re-rendre un fil
    // entier toutes les trente secondes pour rien.
    expect(doitSeRafraichir("minutes")).toBe(true);
    expect(doitSeRafraichir("hier")).toBe(false);
    expect(doitSeRafraichir("date")).toBe(false);
  });

  it("et sa cadence tient l'affichage à moins d'une minute de la vérité", () => {
    expect(CADENCE_DE_RAFRAICHISSEMENT_MS).toBeLessThanOrEqual(MINUTE_MS);
    expect(CADENCE_DE_RAFRAICHISSEMENT_MS).toBeGreaterThanOrEqual(10_000);
  });
});

describe("l'accordéon « Rendez-vous »", () => {
  const faire = (
    statut: StatutDuRendezVous,
    proposePar: string,
    debutA: string | null = "2026-12-12T14:00:00.000Z"
  ): SignauxDuRendezVous => ({ statut, proposePar, debutA });

  it("est replié sans rendez-vous, et sans résumé", () => {
    const e = etatDeLAccordeon(null, "SHIPPER", true);
    expect(e.deplieParDefaut).toBe(false);
    expect(e.resume).toBeNull();
  });

  it("est replié mais RÉSUMÉ quand le rendez-vous est accepté", () => {
    const e = etatDeLAccordeon(faire("ACCEPTED", "CARRIER"), "SHIPPER", true);
    expect(e.deplieParDefaut).toBe(false);
    expect(e.resume?.statut).toBe("ACCEPTED");
  });

  it("est DÉPLIÉ et SIGNALÉ quand une proposition attend ma réponse", () => {
    /**
     * *Ce qui décide n'est pas l'existence d'un rendez-vous, c'est la présence
     * d'une ACTION.* Un accordéon toujours replié cacherait une proposition à
     * accepter.
     */
    const e = etatDeLAccordeon(faire("PROPOSED", "CARRIER"), "SHIPPER", true);
    expect(e.deplieParDefaut).toBe(true);
    expect(e.signale).toBe(true);
  });

  it("reste replié quand c'est MOI qui ai proposé, ou que le fil est clos", () => {
    expect(etatDeLAccordeon(faire("PROPOSED", "SHIPPER"), "SHIPPER", true).deplieParDefaut).toBe(false);
    expect(etatDeLAccordeon(faire("PROPOSED", "CARRIER"), "SHIPPER", false).deplieParDefaut).toBe(false);
  });

  it("ne résume ni un rendez-vous ANNULÉ ni une date illisible", () => {
    // « annulé · 12 déc., 14:00 » est du bruit ; « NaN » dans un titre est le
    // défaut trouvé trois fois par A224.
    expect(etatDeLAccordeon(faire("CANCELLED", "CARRIER"), "SHIPPER", true).resume).toBeNull();
    expect(etatDeLAccordeon(faire("ACCEPTED", "CARRIER", "zzz"), "SHIPPER", true).resume).toBeNull();
    expect(etatDeLAccordeon(faire("ACCEPTED", "CARRIER", null), "SHIPPER", true).resume).toBeNull();
  });

  it("`attendMaReponse` est la SEULE condition, et le site ne la recompose plus", () => {
    // Deux copies d'une condition divergent au premier changement (D110). Le
    // site portait la sienne en ligne : `current.status === "PROPOSED" && …`.
    expect(attendMaReponse(faire("PROPOSED", "CARRIER"), "SHIPPER", true)).toBe(true);
    expect(attendMaReponse(faire("ACCEPTED", "CARRIER"), "SHIPPER", true)).toBe(false);
    expect(attendMaReponse(null, "SHIPPER", true)).toBe(false);
  });

  it("et la clé du résumé est calculée, donc épinglée", () => {
    for (const s of ["PROPOSED", "ACCEPTED", "CANCELLED"] as const) {
      expect(cleDuResume(s)).toBe(`meetup.resume.${s}`);
    }
  });
});
