/**
 * capacite-restante.spec.ts — la place annoncée, et ce qui a changé (R41.3)
 * ==========================================================================
 * Deux propriétés valent plus que tous les cas particuliers, et elles sont en
 * tête : **on n'annonce jamais plus de place qu'il n'en reste**, et **un nombre
 * annoncé n'est jamais négatif**.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { changementDeCapacite, placeAnnoncee } from "./capacite-restante";

describe("R41.3 — la place annoncée", () => {
  it("déduit le poids FACTURÉ, pas le poids saisi", () => {
    // D81 : un colis « demi-valise » d'1 kg réserve 6 kg. Sur un trajet de 10 kg,
    // il reste 4 kg — et surtout PAS 9.
    expect(placeAnnoncee(10, 6)).toBe(4);
    expect(placeAnnoncee(10, 1)).toBe(9); // quand le facturé vaut le saisi
  });

  it("ne descend jamais sous zéro", () => {
    // « −3 kg restants » ne veut rien dire : le dépassement se dit par le refus
    // du champ, pas par un nombre impossible.
    expect(placeAnnoncee(5, 8)).toBe(0);
    expect(placeAnnoncee(0, 3)).toBe(0);
  });

  it("rend `null` quand le trajet n'annonce aucune limite", () => {
    // *« rien » et « on ne sait pas » ne sont pas le même « rien »* (D277 ②) :
    // 0 kg restants et « pas de limite annoncée » sont deux écrans différents.
    expect(placeAnnoncee(null, 2)).toBeNull();
    expect(placeAnnoncee(Number.NaN, 2)).toBeNull();
  });

  it("arrondit au dixième, et ne laisse jamais filtrer un flottant", () => {
    // 10 − 2,3 vaut 7.699999999999999 en virgule flottante.
    expect(placeAnnoncee(10, 2.3)).toBe(7.7);
    expect(placeAnnoncee(10, 0.1 + 0.2)).toBe(9.7);
  });

  it("traite une consommation aberrante comme zéro, jamais comme NaN", () => {
    for (const aberrant of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const r = placeAnnoncee(10, aberrant);
      expect(r).not.toBeNull();
      expect(Number.isNaN(r!)).toBe(false);
    }
    // Un négatif ne RAJOUTE pas de place.
    expect(placeAnnoncee(10, -5)).toBe(10);
  });

  it("n'annonce JAMAIS plus de place qu'il n'en reste — balayage", () => {
    let vus = 0;
    for (const reste of [0, 0.5, 2.3, 10, 23, 100]) {
      for (const facture of [0, 0.1, 2.3, 6, 23, 100]) {
        const r = placeAnnoncee(reste, facture)!;
        expect(r).toBeLessThanOrEqual(reste + 1e-9);
        expect(r).toBeGreaterThanOrEqual(0);
        vus += 1;
      }
    }
    // *Un balayage qui ne balaye rien est vert pour la pire des raisons.*
    expect(vus).toBe(36);
  });
});

describe("R41.3 — ce qui a changé pendant que l'écran était ouvert", () => {
  it("ne dit rien quand rien n'a bougé", () => {
    const r = changementDeCapacite(10, 10, 2);
    expect(r.aBaisse).toBe(false);
    expect(r.perduKg).toBe(0);
    expect(r.neTientPlus).toBe(false);
  });

  it("dit la baisse, et de combien", () => {
    const r = changementDeCapacite(10, 6.5, 2);
    expect(r.aBaisse).toBe(true);
    expect(r.perduKg).toBe(3.5);
    // Elle a baissé et le colis tient encore : information, pas alarme.
    expect(r.neTientPlus).toBe(false);
  });

  it("distingue « ça a baissé » de « ça te concerne »", () => {
    // *Un message qui ne distingue pas les deux apprend à ne plus le lire.*
    const concerne = changementDeCapacite(10, 3, 6);
    expect(concerne.aBaisse).toBe(true);
    expect(concerne.neTientPlus).toBe(true);
  });

  it("un colis trop lourd DÈS LE DÉPART n'est pas « une baisse »", () => {
    const r = changementDeCapacite(5, 5, 8);
    expect(r.aBaisse).toBe(false);
    expect(r.neTientPlus).toBe(true);
  });

  it("une HAUSSE n'est pas une baisse — un refus annulé rend des kilos", () => {
    // CAP-02 : DECLINED, EXPIRED et CANCELLED restituent les kilos réservés.
    // L'écran ne doit pas crier au vol quand la place AUGMENTE.
    const r = changementDeCapacite(6, 10, 2);
    expect(r.aBaisse).toBe(false);
    expect(r.perduKg).toBe(0);
  });

  it("une dérive d'arrondi ne déclenche pas d'avertissement", () => {
    // Les kilos facturés sont des flottants (plancher 2,3 ; pas de 0,5) : une
    // égalité stricte ferait clignoter un avertissement pour rien.
    expect(changementDeCapacite(10, 9.95, 2).aBaisse).toBe(false);
    // Mais un dixième plein, lui, compte.
    expect(changementDeCapacite(10, 9.8, 2).aBaisse).toBe(true);
  });

  it("se tait quand l'une des deux mesures manque", () => {
    expect(changementDeCapacite(null, 10, 2).aBaisse).toBe(false);
    expect(changementDeCapacite(10, null, 2).aBaisse).toBe(false);
    expect(changementDeCapacite(10, null, 2).neTientPlus).toBe(false);
  });
});

describe("R41.3 — le module reste pur et jumeau", () => {
  const RACINE = resolve(__dirname, "../../../..");
  const lire = (p: string): string => readFileSync(resolve(RACINE, p), "utf8");

  it("les deux copies sont identiques À L'OCTET", () => {
    // Sixième fichier du dépôt sous ce régime. La duplication est VOULUE : un
    // `import` par-dessus la frontière des projets est une dépendance de build.
    expect(lire("apps/user-ui/src/lib/capacite-restante.ts")).toBe(
      lire("apps/mobile/src/lib/capacite-restante.ts")
    );
  });

  it("et il n'importe rien", () => {
    const source = lire("apps/user-ui/src/lib/capacite-restante.ts");
    expect([...source.matchAll(/^import .*/gm)]).toEqual([]);
  });

  it("la raison du soustracteur est ÉCRITE, pas supposée", () => {
    // Le point le plus facile à défaire par distraction : quelqu'un lira
    // « remainingKg − poids saisi » dans la demande et le réécrira. La raison
    // doit être dans le fichier, pas seulement dans un commit.
    const source = lire("apps/user-ui/src/lib/capacite-restante.ts").replace(/\s+/g, " ");
    expect(source).toContain("LE SOUSTRACTEUR N'EST PAS LE POIDS SAISI");
    expect(source).toContain("réserve **6 kg**");
  });
});
