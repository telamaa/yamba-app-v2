/**
 * price-gauge.spec.ts — la jauge de positionnement, côté SITE (D227).
 * ======================================================================
 * Le téléphone a la sienne, et elle compare les deux copies à l'octet. Cette
 * fiche-ci existe quand même, et c'est la leçon d'A224 : **l'égalité de deux
 * fichiers garde leur ÉGALITÉ, jamais le COMPORTEMENT de la règle.** Une règle
 * fausse des deux côtés reste verte sous une comparaison d'octets.
 *
 * Elle garde donc ce que le site, lui, décide : ses BORNES de saisie. Le défaut
 * de D227 n'était dans aucun des deux fichiers pris seul — la table des
 * corridors était juste, le champ de prix était juste, c'est leur RENCONTRE
 * qui ne l'était pas. Ce sont ces deux-là qu'on confronte ici.
 */
import {
  BORNES_DE_PRIX,
  PRICE_PER_KG_RANGE,
  fourchetteDe,
  getFairPriceVerdict,
  prixConseilleDuCorridor,
  suggestPricePerKg,
} from "@/components/trips/create/create-trip.config";
import { corridorBasePerKg } from "@/lib/pricing-corridors";
import {
  fourchetteAtteignable,
  positionSurLaJauge,
  positionnementDuPrix,
  rameneAuCran,
  valeursConseillees,
  zoneDuPrix,
  type Fourchette,
} from "@/lib/price-gauge";

const fourchette = (bas: number, mediane: number, haut: number, precis = true): Fourchette => ({
  bas,
  mediane,
  haut,
  precis,
});

const PARIS = { countryCode: "FR", lat: 48.8566, lng: 2.3522 };
const LYON = { countryCode: "FR", lat: 45.7578, lng: 4.832 };
const DUBAI = { countryCode: "AE", lat: 25.2048, lng: 55.2708 };
const SANS_PAYS = { countryCode: null, lat: null, lng: null };

/* ─────────────────────────────────────────────────────────────────────── */

describe("① les bornes du champ et la fourchette conseillée se rencontrent", () => {
  // La liste de `pricing-corridors.spec.ts` : la matrice a des trous
  // volontaires, et c'est le repli qui doit tenir partout.
  const pays = ["FR", "RU", "MA", "SN", "CD", "KE", "AE", "IN", "CN", "TH", "KZ", "US", "BR", "GP", "AU", "ZZ"];
  const distances = [1, 500, 5000, 15000, 40000];

  it("le balayage balaie bien 256 corridors", () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(pays.length).toBe(16);
  });

  it("aucun corridor ne laisse la fourchette hors de portée du champ", () => {
    const horsDePortee: string[] = [];
    for (const a of pays) {
      for (const b of pays) {
        for (const km of distances) {
          const { base } = corridorBasePerKg(a, b, km);
          const f = fourchette(
            Math.round(base * 0.9 * 100) / 100,
            base,
            Math.round(base * 1.15 * 100) / 100
          );
          if (!fourchetteAtteignable(f, BORNES_DE_PRIX)) {
            horsDePortee.push(`${a}→${b} à ${km} km : [${f.bas} ; ${f.haut}]`);
          }
        }
      }
    }
    expect(horsDePortee).toEqual([]);
  });

  it("CONTRE-ESSAI — avec l'ancien plancher de 5 €/kg, le corridor domestique sortait", () => {
    const { base } = corridorBasePerKg("FR", "FR", 360);
    const f = fourchette(
      Math.round(base * 0.9 * 100) / 100,
      base,
      Math.round(base * 1.15 * 100) / 100
    );
    expect(fourchetteAtteignable(f, { min: 5, max: 20, pas: 0.5 })).toBe(false);
    expect(fourchetteAtteignable(f, BORNES_DE_PRIX)).toBe(true);
  });

  it("les bornes exportées sont bien CELLES du champ — pas une seconde copie", () => {
    // *Une source de vérité que l'on recopie est un commentaire* (D110).
    expect(BORNES_DE_PRIX).toEqual({
      min: PRICE_PER_KG_RANGE.min,
      max: PRICE_PER_KG_RANGE.max,
      pas: PRICE_PER_KG_RANGE.step,
    });
  });
});

describe("② la suggestion dit si elle est une MESURE ou une estimation", () => {
  const options = { transportMode: "plane", flightType: "direct", departureDate: "" } as never;

  it("deux villes sans code pays : estimation", () => {
    const s = suggestPricePerKg({ ...(options as object), fromPlace: SANS_PAYS, toPlace: SANS_PAYS } as never);
    expect(s.precise).toBe(false);
    expect(fourchetteDe(s).precis).toBe(false);
  });

  /**
   * **D264 — CETTE FICHE ÉPINGLAIT LE DÉFAUT**, exactement comme sa jumelle du
   * téléphone. Elle attendait `precise === true` avec un seul code pays connu.
   *
   * Faux deux fois : avec UNE zone inconnue, `corridorBasePerKg` prend la
   * branche `DEFAULT_BASE_PER_KG` — le repli —, et le facteur de distance ne
   * s'applique pas faute d'une coordonnée.
   *
   * *Un écart ouvert ne s'écrit jamais comme le résultat attendu* (D126).
   */
  it("un seul code pays NE suffit PAS : c’est encore le repli", () => {
    const s = suggestPricePerKg({ ...(options as object), fromPlace: PARIS, toPlace: SANS_PAYS } as never);
    expect(s.precise).toBe(false);
    expect(fourchetteDe(s).precis).toBe(false);
  });

  /**
   * **LE CAS QUE R16.3 OUVRE** : deux villes bien connues, mais l'une TAPÉE À
   * LA MAIN — donc un pays, aucune coordonnée. Le facteur de distance (±10 %)
   * est sauté en silence, et l'écran annonçait un chiffre ferme.
   */
  it("deux pays connus mais une ville sans coordonnées : estimation, pas mesure", () => {
    const s = suggestPricePerKg({
      ...(options as object),
      fromPlace: PARIS,
      toPlace: { countryCode: "CI", lat: null, lng: null },
    } as never);
    expect(s.precise).toBe(false);
  });

  it("et la jauge reste utilisable dans les deux cas — elle ne se tait plus", () => {
    const s = suggestPricePerKg({ ...(options as object), fromPlace: SANS_PAYS, toPlace: SANS_PAYS } as never);
    const p = positionnementDuPrix(10, fourchetteDe(s), BORNES_DE_PRIX);
    expect(Number.isFinite(p.position)).toBe(true);
    expect(p.estimation).toBe(true);
  });
});

describe("③ le verdict parle le MÊME vocabulaire que le téléphone", () => {
  const s = suggestPricePerKg({
    transportMode: "plane",
    flightType: "direct",
    departureDate: "",
    fromPlace: PARIS,
    toPlace: DUBAI,
  } as never);

  it("bas / juste / haut — et plus low / ok / high", () => {
    expect(getFairPriceVerdict(s.low - 1, s)).toBe("bas");
    expect(getFairPriceVerdict(s.median, s)).toBe("juste");
    expect(getFairPriceVerdict(s.high + 1, s)).toBe("haut");
  });

  it("les bornes de la fourchette ne sont pas punies", () => {
    expect(getFairPriceVerdict(s.low, s)).toBe("juste");
    expect(getFairPriceVerdict(s.high, s)).toBe("juste");
  });

  it("et la règle est bien celle du module partagé", () => {
    expect(getFairPriceVerdict(s.median, s)).toBe(zoneDuPrix(s.median, fourchetteDe(s)));
  });
});

describe("④ le prix conseillé est TOUJOURS applicable dans le champ", () => {
  it("un corridor domestique rend un cran saisissable, et il est « juste »", () => {
    const s = suggestPricePerKg({
      transportMode: "car",
      flightType: null,
      departureDate: "",
      fromPlace: PARIS,
      toPlace: LYON,
    } as never);
    const conseille = prixConseilleDuCorridor(s);
    expect(conseille).toBeGreaterThanOrEqual(PRICE_PER_KG_RANGE.min);
    expect(conseille).toBeLessThanOrEqual(PRICE_PER_KG_RANGE.max);
    expect(rameneAuCran(conseille, BORNES_DE_PRIX)).toBe(conseille);
    expect(getFairPriceVerdict(conseille, s)).toBe("juste");
  });

  it("un bouton qui poserait une valeur inatteignable n'existe pas : tout est ramené", () => {
    for (const mediane of [0.2, 1, 3.2, 19.9, 1000]) {
      const f = fourchette(mediane * 0.9, mediane, mediane * 1.15);
      for (const v of valeursConseillees(f, BORNES_DE_PRIX)) {
        expect(rameneAuCran(v, BORNES_DE_PRIX)).toBe(v);
      }
    }
  });
});

describe("⑤ la piste ne produit jamais de position illisible", () => {
  it("toujours dans [0, 1], jamais NaN", () => {
    const f = fourchette(9, 10, 11.5);
    expect(positionSurLaJauge(-999, f)).toBe(0);
    expect(positionSurLaJauge(999, f)).toBe(1);
    // Une fourchette plate : `NaN` traverserait toutes les comparaisons sans
    // en déclencher une seule, et donnerait un `left: NaN%` silencieux.
    expect(positionSurLaJauge(10, fourchette(10, 10, 10))).toBe(0.5);
  });
});
