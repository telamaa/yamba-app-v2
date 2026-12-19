/**
 * exchange-places.spec.ts — un principal, un alternatif, côté SITE (D231).
 * ===========================================================================
 * Le téléphone a la sienne et compare les deux copies à l'octet. Celle-ci garde
 * ce que le SITE fait de la règle : sa validation d'étape, et le fait que ses
 * messages d'erreur ne nomment plus un contrôle **qui n'existe plus**.
 *
 * *L'égalité de deux fichiers garde leur ÉGALITÉ, jamais le COMPORTEMENT*
 * (A224).
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { buildCreateTripCopy } from "@/components/trips/create/create-trip.copy";
// R72 ③ — les libellés viennent désormais des dictionnaires RÉELS. Une fiche ne
// peut pas appeler `useTranslations` (un hook, et le harnais ne rend rien) : elle
// fournit donc un traducteur qui LIT `messages/{fr,en}/createTrip.json`.
import { traducteurDeFiche } from "@/lib/i18n/traducteur-de-fiche";
import { validateStep2 } from "@/components/trips/create/create-trip.config";
import {
  MAX_LIEUX_PAR_TYPE,
  contientUnDoublon,
  estLeMemeLieu,
  manquesDeLieux,
} from "@/lib/exchange-places";

const SITE = resolve(__dirname, "../..");
const tFr = traducteurDeFiche("createTrip", "fr") as never;
const fr = buildCreateTripCopy(tFr);

/** Un brouillon minimal qui passe TOUT sauf ce que la fiche veut éprouver. */
const brouillon = (
  pickup: unknown[],
  delivery: unknown[]
): never =>
  ({
    pricePerKg: 10,
    capacityKg: 12,
    checkedBag23Price: "",
    cabinBag12Price: "",
    familyConditions: {},
    pickupLocations: pickup,
    deliveryLocations: delivery,
  }) as never;

const lieuWeb = (p: Record<string, unknown> = {}) => ({
  id: String(Math.random()),
  context: "PICKUP",
  kind: "CITY_AREA",
  enabled: true,
  details: "",
  flexibility: "RADIUS",
  radiusKm: 3,
  ...p,
});

describe("① la validation d'étape lit la règle partagée", () => {
  it("un bloc vide est reproché, bloc par bloc", () => {
    const erreurs = validateStep2(brouillon([], [lieuWeb()]), tFr);
    expect(erreurs.pickupLocations).toBeTruthy();
    expect(erreurs.deliveryLocations).toBeUndefined();
  });

  it("deux lieux IDENTIQUES sont reprochés", () => {
    const a = lieuWeb({ details: "Gare de Lyon" });
    const b = lieuWeb({ details: "  gare de lyon " });
    const erreurs = validateStep2(brouillon([a, b], [lieuWeb()]), tFr);
    expect(erreurs.pickupLocations).toBe(fr.duplicatePlaces);
  });

  it("deux lieux qui DIFFÈRENT ne le sont pas", () => {
    const erreurs = validateStep2(
      brouillon([lieuWeb({ details: "gare" }), lieuWeb({ details: "centre" })], [lieuWeb()]),
      tFr
    );
    expect(erreurs.pickupLocations).toBeUndefined();
  });

  it("et le verdict est EXACTEMENT celui du module partagé", () => {
    const a = lieuWeb();
    const b = lieuWeb();
    expect(contientUnDoublon([{ ...a, actif: true }, { ...b, actif: true }] as never)).toBe(true);
    expect(estLeMemeLieu(a as never, b as never)).toBe(true);
    expect(
      manquesDeLieux({
        remise: [{ ...a, actif: true }, { ...b, actif: true }] as never,
        livraison: [{ ...a, actif: true }] as never,
      })
    ).toEqual(["doublonRemise"]);
  });
});

describe("② les messages ne nomment plus un contrôle disparu", () => {
  it("« Active au moins 1 lieu » décrivait l'interrupteur, qui n'existe plus", () => {
    // *Un message d'erreur qui nomme un contrôle disparu envoie chercher ce
    // qu'on ne trouvera pas.*
    const erreurs = validateStep2(brouillon([], []), tFr);
    for (const message of [erreurs.pickupLocations, erreurs.deliveryLocations]) {
      expect(message).toBeTruthy();
      expect(String(message).toLowerCase()).not.toContain("active");
    }
  });

  it("et la carte propose bien « Ajouter » et « Retirer »", () => {
    expect(fr.addAlternatePlace.trim().length).toBeGreaterThan(0);
    expect(fr.removePlace.trim().length).toBeGreaterThan(0);
  });
});

describe("③ l'interrupteur a disparu du composant, pas seulement de l'écran", () => {
  it("`LocationCard` ne porte plus de bascule d'activation", () => {
    // Un contrôle à deux états dont un seul est jamais visible n'est pas un
    // contrôle. On vise l'USAGE : le nom de la fonction, pas le mot `enabled`
    // (qui reste le champ du brouillon).
    const carte = readFileSync(
      join(SITE, "src/components/trips/create/LocationCard.tsx"),
      "utf8"
    );
    expect(carte).not.toMatch(/const toggleEnabled/);
    expect(carte).not.toMatch(/aria-pressed=\{enabled\}/);
    expect(carte).toMatch(/onRemoveAction/);
  });

  it("et la section ne rend QUE les lieux proposés", () => {
    const section = readFileSync(
      join(SITE, "src/components/trips/create/LocationsSection.tsx"),
      "utf8"
    );
    expect(section).toMatch(/\.filter\(\(loc\) => loc\.enabled\)/);
    expect(section).toMatch(/peutAjouterUnLieu/);
  });
});

describe("④ la borne de deux est la MÊME que celle du contrat", () => {
  it("le contrat partagé l'exporte, et le module la reprend", () => {
    // *Une source de vérité que l'on recopie est un commentaire* (D110).
    const contrat = readFileSync(
      resolve(SITE, "../../packages/libs/api-contracts/src/trip/trip.schema.ts"),
      "utf8"
    );
    expect(contrat).toMatch(/export const MAX_EXCHANGE_PLACES = 2;/);
    expect(contrat).toMatch(/\.max\(MAX_EXCHANGE_PLACES\)/);
    expect(MAX_LIEUX_PAR_TYPE).toBe(2);
  });
});
