import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { lieuPourLePublic, lieuxPourLePublic } from "./place-privacy.rules";

/**
 * place-privacy.rules.spec.ts — la fuite de l'annonce publique (D232, lot 3c).
 * ==============================================================================
 * **La fiche qui compte est la ②**, et elle ne regarde pas une sortie : elle
 * regarde la **construction**. Une liste blanche se garde par ses CLÉS, parce
 * qu'un champ ajouté demain au modèle traverserait n'importe quelle assertion
 * écrite sur les valeurs d'aujourd'hui.
 *
 * Ce que la fuite était, mesuré le 05/12 : `GET /trips/:id` (public, sans
 * compte) servait `pickupLocations` et `deliveryLocations` **tels quels**,
 * `details` compris — un texte libre de 120 caractères où un Voyageur peut
 * écrire son adresse.
 */
const stocke = {
  kind: "CITY_AREA",
  label: "Centre-ville",
  details: "12 rue des Lilas, 3e étage",
  flexibility: "RADIUS",
  radiusKm: 3,
};

describe("① ce que le public reçoit, et ce qu'il ne reçoit plus", () => {
  it("le NOM est public — c'est lui qui rend l'annonce utile", () => {
    expect(lieuPourLePublic(stocke).label).toBe("Centre-ville");
  });

  it("la PRÉCISION ne sort pas", () => {
    expect("details" in lieuPourLePublic(stocke)).toBe(false);
  });

  it("la ZONE reste publique : nature, souplesse, rayon", () => {
    // Sans eux, l'Expéditeur ne peut pas savoir si le trajet le concerne.
    // Ils décrivent une zone, jamais un point.
    const vue = lieuPourLePublic(stocke);
    expect(vue.kind).toBe("CITY_AREA");
    expect(vue.flexibility).toBe("RADIUS");
    expect(vue.radiusKm).toBe(3);
  });

  it("un nom ABSENT rend `null`, jamais un champ manquant", () => {
    const vue = lieuPourLePublic({ kind: "AIRPORT", flexibility: "EXACT" });
    expect(vue).toEqual({ kind: "AIRPORT", label: null, flexibility: "EXACT", radiusKm: null });
  });

  it("la liste garde son ORDRE — le premier reste le principal (D231)", () => {
    const vues = lieuxPourLePublic([
      { ...stocke, label: "principal" },
      { ...stocke, label: "alternatif", radiusKm: 10 },
    ]);
    expect(vues.map((v) => v.label)).toEqual(["principal", "alternatif"]);
  });

  it("une liste absente ne jette pas — elle rend un tableau vide", () => {
    expect(lieuxPourLePublic(null)).toEqual([]);
    expect(lieuxPourLePublic(undefined)).toEqual([]);
  });
});

describe("② LA GARDE — la vue est une liste BLANCHE, pas une soustraction", () => {
  it("aucune clé inattendue ne traverse, même venue d'un champ futur", () => {
    /**
     * *Un DTO à portée restreinte se construit par ce qu'il contient, jamais
     * par ce qu'on lui retire* — une soustraction (`delete copie.details`)
     * oublie le champ ajouté demain. 3d ajoutera `placeId`, `lat`, `lng` et
     * `addressLine` : cette fiche rougira si l'un d'eux traverse sans décision.
     */
    const avecDesChampsFuturs = {
      ...stocke,
      placeId: "ChIJd8BlQ2BZwokRAFUEcm_qrcA",
      lat: 48.8566,
      lng: 2.3522,
      addressLine: "12 rue des Lilas, 75020 Paris",
      notePrivee: "code immeuble 1234",
    };
    expect(Object.keys(lieuPourLePublic(avecDesChampsFuturs)).sort()).toEqual([
      "flexibility",
      "kind",
      "label",
      "radiusKm",
    ]);
  });

  it("CONTRE-ESSAI — le champ fautif est bien PRÉSENT dans l'entrée", () => {
    // La preuve que la fiche voit quelque chose : sans cette assertion, elle
    // passerait tout aussi bien sur une entrée qui n'a jamais porté `details`.
    expect(stocke.details).toContain("rue des Lilas");
  });
});

describe("③ le contrôleur public emploie bien la règle", () => {
  it("il ne sert plus les tableaux TELS QUELS", () => {
    // On vise l'USAGE, pas l'orthographe : le mot `pickupLocations` apparaît
    // ailleurs dans le fichier (création, mise à jour, gate de publication).
    const controleur = readFileSync(
      resolve(__dirname, "../controllers/trip.controller.ts"),
      "utf8"
    );
    expect(controleur).toMatch(/pickupLocations:\s*lieuxPourLePublic\(trip\.pickupLocations\)/);
    expect(controleur).toMatch(/deliveryLocations:\s*lieuxPourLePublic\(trip\.deliveryLocations\)/);
    expect(controleur).not.toMatch(/pickupLocations:\s*trip\.pickupLocations,/);
  });

  it("et le contrat PUBLIC décrit bien un lieu sans précision", () => {
    const contrat = readFileSync(
      resolve(__dirname, "../../../../packages/libs/api-contracts/src/trip/trip-public.schema.ts"),
      "utf8"
    );
    expect(contrat).toMatch(/PublicTripLocationPointSchema/);
    expect(contrat).not.toMatch(/z\.array\(TripLocationPointSchema\)/);
  });
});
