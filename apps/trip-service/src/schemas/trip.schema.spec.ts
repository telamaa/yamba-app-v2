import { MAX_CAPACITY_KG, MIN_CAPACITY_KG } from "@packages/api-contracts";

import { createTripSchema } from "./trip.schema";

/**
 * Validation de publication (publish: true) — coexistence bi-moteur A28.
 * acceptedCategories n'est exigé QUE pour le moteur legacy PER_CATEGORY :
 * un trajet PER_KG complet (prix + capacité) publie sans catégorie.
 */
describe("createTripSchema — publish gate categories vs PER_KG (A28)", () => {
  const base = {
    transportMode: "PLANE",
    flightType: "DIRECT",
    originCity: "Paris",
    destinationCity: "Brazzaville",
    departureAt: new Date(Date.now() + 15 * 86_400_000).toISOString(),
    pickupLocations: [{ kind: "AIRPORT", flexibility: "EXACT" }],
    deliveryLocations: [{ kind: "AIRPORT", flexibility: "EXACT" }],
    publish: true,
  };

  const issuesOn = (path: string, result: ReturnType<typeof createTripSchema.safeParse>) =>
    result.success ? [] : result.error.issues.filter((i) => i.path.join(".") === path);

  it("PER_KG complet SANS catégorie → aucune issue acceptedCategories", () => {
    const r = createTripSchema.safeParse({
      ...base,
      pricePerKgCents: 1150,
      capacityKg: 23,
      familyConditions: [
        { familyKey: "ELECTRONICS_DEVICES", mode: "SURCHARGE", surchargePct: 20 },
        { familyKey: "FOOD_DRY_SEALED", mode: "REFUSE" },
      ],
    });
    expect(issuesOn("acceptedCategories", r)).toHaveLength(0);
  });

  it("legacy SANS catégorie → issue acceptedCategories (comportement historique conservé)", () => {
    const r = createTripSchema.safeParse({
      ...base,
      categoryConditions: [{ category: "CLOTHES", priceAmountCents: 1500 }],
    });
    expect(issuesOn("acceptedCategories", r)).toHaveLength(1);
  });

  it("€/kg SANS capacité (moteur à moitié) → catégories toujours exigées", () => {
    const r = createTripSchema.safeParse({ ...base, pricePerKgCents: 1150 });
    expect(issuesOn("acceptedCategories", r)).toHaveLength(1);
  });

  it("brouillon (publish absent) → jamais d'issue acceptedCategories", () => {
    const r = createTripSchema.safeParse({ ...base, publish: false });
    expect(issuesOn("acceptedCategories", r)).toHaveLength(0);
  });

  it("SURCHARGE sans surchargePct → refusé (miroir du contrat)", () => {
    const r = createTripSchema.safeParse({
      ...base,
      pricePerKgCents: 1150,
      capacityKg: 23,
      familyConditions: [{ familyKey: "ELECTRONICS_DEVICES", mode: "SURCHARGE" }],
    });
    expect(r.success).toBe(false);
  });
});

describe("createTripSchema — cohérence bagage/capacité (RG-B-29), brouillon compris", () => {
  const base = { transportMode: "PLANE", originCity: "Paris", destinationCity: "Brazzaville" };

  it("forfait soute avec capacité 5 kg → refusé même en brouillon", () => {
    const r = createTripSchema.safeParse({ ...base, capacityKg: 5, checkedBag23PriceCents: 10000 });
    expect(r.success).toBe(false);
  });

  it("forfait soute avec capacité 23 kg → accepté", () => {
    const r = createTripSchema.safeParse({ ...base, capacityKg: 23, checkedBag23PriceCents: 23000 });
    expect(r.success).toBe(true);
  });
});

/**
 * D231 (3b) — UN LIEU PRINCIPAL, UN LIEU ALTERNATIF, ET PAS DEUX FOIS LE MÊME.
 * =============================================================================
 * **Toute limite métier se tient côté serveur** : les deux fronts refusent déjà
 * le doublon, mais un client qui n'est pas les nôtres n'est pas tenu de le
 * faire. Ces fiches gardent la règle là où elle compte.
 */
describe("createTripSchema — lieux d'échange (D231)", () => {
  const base = {
    transportMode: "PLANE",
    flightType: "DIRECT",
    originCity: "Paris",
    destinationCity: "Brazzaville",
    departureAt: new Date(Date.now() + 15 * 86_400_000).toISOString(),
    pricePerKgCents: 1150,
    capacityKg: 23,
    publish: true,
  };
  const aeroport = { kind: "AIRPORT", flexibility: "EXACT" } as const;
  const ville = (radiusKm: number, details?: string) => ({
    kind: "CITY_AREA" as const,
    flexibility: "RADIUS" as const,
    radiusKm,
    ...(details === undefined ? {} : { details }),
  });
  const issuesOn = (path: string, result: ReturnType<typeof createTripSchema.safeParse>) =>
    result.success ? [] : result.error.issues.filter((i) => i.path.join(".") === path);

  it("deux lieux DIFFÉRENTS par bloc → accepté", () => {
    const r = createTripSchema.safeParse({
      ...base,
      pickupLocations: [aeroport, ville(3)],
      deliveryLocations: [aeroport, ville(10)],
    });
    expect(issuesOn("pickupLocations", r)).toHaveLength(0);
    expect(issuesOn("deliveryLocations", r)).toHaveLength(0);
  });

  it("TROIS lieux → refusé : un principal, un alternatif, pas plus", () => {
    const r = createTripSchema.safeParse({
      ...base,
      pickupLocations: [aeroport, ville(3), ville(10)],
      deliveryLocations: [aeroport],
    });
    expect(issuesOn("pickupLocations", r).length).toBeGreaterThan(0);
  });

  it("deux lieux IDENTIQUES → refusé", () => {
    // Un alternatif qui répète le principal donne à l'Expéditeur une liste de
    // deux entrées entre lesquelles rien ne le départage.
    const r = createTripSchema.safeParse({
      ...base,
      pickupLocations: [ville(3), ville(3)],
      deliveryLocations: [aeroport],
    });
    expect(issuesOn("pickupLocations", r).length).toBeGreaterThan(0);
  });

  it("le doublon se mesure sur la PRÉCISION aussi, casse et espaces compris", () => {
    const r = createTripSchema.safeParse({
      ...base,
      pickupLocations: [ville(3, "Gare de Lyon"), ville(3, "  gare de lyon ")],
      deliveryLocations: [aeroport],
    });
    expect(issuesOn("pickupLocations", r).length).toBeGreaterThan(0);
  });

  it("une PRÉCISION différente suffit à les distinguer", () => {
    const r = createTripSchema.safeParse({
      ...base,
      pickupLocations: [ville(3, "Gare de Lyon"), ville(3, "Place Bellecour")],
      deliveryLocations: [aeroport],
    });
    expect(issuesOn("pickupLocations", r)).toHaveLength(0);
  });

  it("le doublon est refusé bloc par bloc, pas globalement", () => {
    // Le MÊME lieu au départ et à l'arrivée est parfaitement légitime : on
    // remet le colis à la gare, on le récupère à la gare.
    const r = createTripSchema.safeParse({
      ...base,
      pickupLocations: [aeroport],
      deliveryLocations: [aeroport],
    });
    expect(issuesOn("pickupLocations", r)).toHaveLength(0);
    expect(issuesOn("deliveryLocations", r)).toHaveLength(0);
  });

  it("un BROUILLON n'est pas jugé sur le doublon — il est jugé sur la forme", () => {
    // La publication est le point d'engagement ; un brouillon en cours de
    // saisie passe forcément par des états transitoires.
    const r = createTripSchema.safeParse({
      ...base,
      publish: undefined,
      pickupLocations: [ville(3), ville(3)],
      deliveryLocations: [],
    });
    expect(issuesOn("pickupLocations", r)).toHaveLength(0);
  });
});

/**
 * **R14.1 — LA CAPACITÉ A ENFIN UNE BORNE CÔTÉ SERVEUR.**
 *
 * Mesuré le 09/12/2026 : `capacityKg` était déclaré `z.number().positive()`. Le
 * serveur acceptait donc **900 kg** pendant que les deux fronts plafonnaient à
 * 30 — chacun avec sa propre copie du nombre.
 *
 * > **Une borne que seuls les fronts connaissent n'est pas une borne, c'est une
 * > convention.** Et *toute limite métier s'applique côté serveur* : règle non
 * > négociable du dépôt.
 *
 * Les bornes viennent du contrat partagé (`@packages/api-contracts`, fichier
 * `trip/capacite.ts`, sans aucun import pour que le navigateur les lise sans
 * embarquer zod). Ces fiches les lisent **du contrat**, jamais d'un littéral :
 * une fiche qui recopie la valeur qu'elle garde ne garde que son propre accord
 * avec elle-même.
 */
describe("createTripSchema — la capacité est bornée (R14.1)", () => {
  const base = {
    transportMode: "PLANE",
    flightType: "DIRECT",
    originCity: "Paris",
    destinationCity: "Brazzaville",
    departureAt: new Date(Date.now() + 15 * 86_400_000).toISOString(),
    pickupLocations: [{ kind: "AIRPORT", flexibility: "EXACT" }],
    deliveryLocations: [{ kind: "AIRPORT", flexibility: "EXACT" }],
  };

  const surCapacite = (capacityKg: unknown) => {
    const r = createTripSchema.safeParse({ ...base, pricePerKgCents: 1150, capacityKg });
    return r.success ? [] : r.error.issues.filter((i) => i.path.join(".") === "capacityKg");
  };

  it("une capacité au-dessus du plafond est REFUSÉE", () => {
    expect(surCapacite(MAX_CAPACITY_KG + 1).length).toBeGreaterThan(0);
    // La valeur qui circulait librement avant ce lot.
    expect(surCapacite(900).length).toBeGreaterThan(0);
  });

  it("une capacité sous le plancher est REFUSÉE", () => {
    expect(surCapacite(MIN_CAPACITY_KG - 0.5).length).toBeGreaterThan(0);
    expect(surCapacite(0.5).length).toBeGreaterThan(0);
  });

  it("les deux bornes elles-mêmes sont ACCEPTÉES", () => {
    // Une borne exclusive là où le front propose la valeur ferait un refus
    // incompréhensible : l'écran laisse choisir 30, le serveur doit l'accepter.
    expect(surCapacite(MIN_CAPACITY_KG)).toEqual([]);
    expect(surCapacite(MAX_CAPACITY_KG)).toEqual([]);
  });

  it("la plus grande franchise de bagage en soute reste acceptée", () => {
    // 23 kg est le maximum observé en base (29 trajets) : la borne ne devait
    // invalider AUCUN trajet existant, et c'est ce qui a décidé du plafond.
    expect(surCapacite(23)).toEqual([]);
  });

  it("une capacité absente ou nulle reste permise", () => {
    // Le moteur PER_CATEGORY n'en déclare pas : borner ne doit pas rendre un
    // champ optionnel obligatoire.
    expect(surCapacite(undefined)).toEqual([]);
    expect(surCapacite(null)).toEqual([]);
  });
});
