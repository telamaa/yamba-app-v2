/**
 * exchange-radius.spec.ts — la souplesse d'un lieu, côté SITE (D230, lot 3a).
 * =============================================================================
 * Le téléphone a la sienne et elle compare les deux copies à l'octet. Celle-ci
 * garde ce que le SITE fait de la règle — et c'est là que vivait la divergence :
 * ce front proposait un rayon de **15 km** que le téléphone ignorait.
 *
 * *L'égalité de deux fichiers garde leur ÉGALITÉ, jamais le COMPORTEMENT de la
 * règle* (A224).
 */
import { buildCreateTripCopy } from "@/components/trips/create/create-trip.copy";
// R72 ③ — les libellés viennent désormais des dictionnaires RÉELS. Une fiche ne
// peut pas appeler `useTranslations` (un hook, et le harnais ne rend rien) : elle
// fournit donc un traducteur qui LIT `messages/{fr,en}/createTrip.json`.
import { traducteurDeFiche } from "@/lib/i18n/traducteur-de-fiche";
import {
  RAYONS_DUNE_ZONE,
  RAYONS_DUN_POINT,
  RAYONS_OFFERTS,
  catalogueDeSouplesses,
  memeSouplesse,
  souplessesPour,
  type LocationKind,
} from "@/lib/exchange-radius";

const fr = buildCreateTripCopy(traducteurDeFiche("createTrip", "fr") as never, "fr-FR");
const en = buildCreateTripCopy(traducteurDeFiche("createTrip", "en") as never, "en-GB");
const NATURES: readonly LocationKind[] = ["AIRPORT", "TRAIN_STATION", "CITY_AREA"];

describe("① le libellé d'un rayon se CALCULE", () => {
  it("il tient pour n'importe quelle valeur, pas seulement pour une liste", () => {
    // C'était la cause structurelle de la divergence : quatre clés figées
    // (flexRadius5, …10, …15, …20) là où le téléphone avait un libellé
    // paramétré. *Un libellé qui demande une clé par valeur fait diverger les
    // listes qu'il nomme.*
    for (const km of [2, 3, 5, 10, 15, 20, 42]) {
      expect(fr.flexRadius(km)).toContain(String(km));
      expect(en.flexRadius(km)).toContain(String(km));
      expect(fr.flexRadius(km).trim().length).toBeGreaterThan(0);
    }
  });

  it("et les deux langues disent des choses différentes", () => {
    expect(fr.flexRadius(5)).not.toBe(en.flexRadius(5));
  });
});

describe("② les rayons offerts sont EXACTEMENT ceux du module partagé", () => {
  it("aucune liste n'est écrite deux fois", () => {
    const depuisLeCatalogue = new Set<number>();
    for (const kind of NATURES) {
      for (const o of catalogueDeSouplesses(kind)) {
        if (o.flexibility === "RADIUS" && typeof o.radiusKm === "number") {
          depuisLeCatalogue.add(o.radiusKm);
        }
      }
    }
    expect([...depuisLeCatalogue].sort((a, b) => a - b)).toEqual(
      [...new Set(RAYONS_OFFERTS)].sort((a, b) => a - b)
    );
  });

  it("le 15 km, qui n'existait QUE sur le site, a disparu", () => {
    // La divergence mesurée, épinglée dans le sens où elle s'est produite.
    expect(RAYONS_OFFERTS).not.toContain(15);
    expect(RAYONS_OFFERTS).not.toContain(20);
    expect(RAYONS_DUN_POINT).toEqual([2, 5]);
    expect(RAYONS_DUNE_ZONE).toEqual([3, 10]);
  });
});

describe("③ un rayon DÉJÀ publié reste sélectionnable sur le site aussi", () => {
  it("20 km, posé sur une zone, revient dans la liste", () => {
    const courante = { flexibility: "RADIUS" as const, radiusKm: 20 };
    const options = souplessesPour("CITY_AREA", courante);
    expect(options.some((o) => memeSouplesse(o, courante))).toBe(true);
  });

  it("et il porte un libellé — il n'est pas rendu VIDE", () => {
    // `TripPublicPreview` rendait `""` pour tout rayon hors de sa liste figée :
    // l'aperçu public affichait un lieu SANS sa souplesse, sans rien signaler.
    // *Le dernier `return` d'une cascade n'est pas un cas, c'est un fourre-tout.*
    expect(fr.flexRadius(20).trim().length).toBeGreaterThan(0);
  });
});
