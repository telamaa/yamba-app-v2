import {
  placeForParty,
  precisionRevelee,
  type PlaceSnapshot,
} from "./place-minimisation";

/**
 * place-minimisation.spec.ts — la précision n'est pas le nom (D232, lot 3c).
 * ============================================================================
 * **La fiche qui compte est la ②** : elle balaie les NEUF statuts de la machine
 * et vérifie qu'aucun d'eux, avant l'acceptation, ne laisse filer la précision.
 *
 * *Une règle de confidentialité qui n'éprouve que les cas auxquels on a pensé
 * n'éprouve rien* : un statut ajouté demain doit être classé d'un côté ou de
 * l'autre, jamais oublié.
 */
const lieu: PlaceSnapshot = {
  kind: "AIRPORT",
  label: "Terminal 2E",
  details: "devant le Relay, après les contrôles",
};

/** Les neuf statuts de la machine (SPECIFICATIONS-WORKFLOW-BOOKING §2.2). */
const TOUS_LES_STATUTS = [
  "PENDING",
  "DECLINED",
  "EXPIRED",
  "CANCELLED",
  "ACCEPTED",
  "PICKED_UP",
  "DELIVERED",
  "COMPLETED",
  "DISPUTED",
];

/** Ceux où le Voyageur n'a PAS (ou plus) dit oui. */
const AVANT_OU_SANS_ACCORD = ["PENDING", "DECLINED", "EXPIRED", "CANCELLED"];

describe("① le nom est servi, toujours ; la précision, non", () => {
  it("le NOM part dès la demande — c'est lui qui permet de se repérer", () => {
    expect(placeForParty(lieu, "PENDING")?.label).toBe("Terminal 2E");
  });

  it("la PRÉCISION ne part pas avant l'acceptation", () => {
    // Le Voyageur n'a pas encore dit oui : rien ne justifie de donner le point
    // de rendez-vous exact à quelqu'un qu'il peut refuser.
    expect(placeForParty(lieu, "PENDING")?.details).toBeNull();
  });

  it("elle part à partir d'ACCEPTED", () => {
    expect(placeForParty(lieu, "ACCEPTED")?.details).toBe("devant le Relay, après les contrôles");
  });

  it("la nature du lieu reste lisible dans tous les cas", () => {
    for (const statut of TOUS_LES_STATUTS) {
      expect(placeForParty(lieu, statut)?.kind).toBe("AIRPORT");
    }
  });
});

describe("② LA GARDE — les neuf statuts sont classés, aucun n'est oublié", () => {
  it("avant ou sans accord : jamais la précision", () => {
    const fuites = AVANT_OU_SANS_ACCORD.filter(
      (statut) => placeForParty(lieu, statut)?.details !== null
    );
    // Le message porte les statuts FAUTIFS : une assertion booléenne aurait dit
    // « false », et il aurait fallu rejouer pour savoir lesquels.
    expect(fuites).toEqual([]);
  });

  it("après accord : toujours la précision", () => {
    const manquantes = TOUS_LES_STATUTS.filter(
      (statut) => !AVANT_OU_SANS_ACCORD.includes(statut)
    ).filter((statut) => placeForParty(lieu, statut)?.details === null);
    expect(manquantes).toEqual([]);
  });

  it("les neuf statuts sont bien couverts, et le balayage le prouve", () => {
    // Un balayage dont la liste se vide passe au vert sans rien vérifier.
    expect(TOUS_LES_STATUTS).toHaveLength(9);
    expect(new Set(TOUS_LES_STATUTS).size).toBe(9);
  });

  it("un statut INCONNU ne révèle rien — le défaut est la discrétion", () => {
    // *Dans le doute, l'option qui reste juste si la réponse est l'inverse.*
    // Un statut ajouté demain et non classé ne doit pas ouvrir la donnée.
    for (const inconnu of ["", "DRAFT", "WHATEVER", "accepted"]) {
      expect(placeForParty(lieu, inconnu)?.details).toBeNull();
      expect(precisionRevelee(inconnu)).toBe(false);
    }
  });
});

describe("③ la forme ne change jamais", () => {
  it("un lieu ABSENT rend `null`, pas un objet à moitié", () => {
    expect(placeForParty(null, "ACCEPTED")).toBeNull();
    expect(placeForParty(undefined as never, "ACCEPTED")).toBeNull();
  });

  it("un lieu SANS nom rend `null`, jamais un champ manquant", () => {
    // *Un client n'a pas à gérer deux formes pour le même champ* — la règle
    // vient de `recipient-minimisation.ts`, dont ce module est le décalque.
    const vue = placeForParty({ kind: "CITY_AREA" }, "ACCEPTED");
    expect(vue).toEqual({ kind: "CITY_AREA", label: null, details: null });
    expect(Object.keys(vue ?? {}).sort()).toEqual(["details", "kind", "label"]);
  });

  it("la vue est CONSTRUITE, jamais une copie amputée", () => {
    // Un `delete` sur une copie oublierait le champ ajouté demain : on vérifie
    // qu'aucune clé inattendue ne traverse.
    const avecDuBruit = {
      kind: "AIRPORT",
      label: "T2E",
      details: "porte 3",
      addressLine: "12 rue des Lilas",
      lat: 48.8,
    } as never;
    expect(Object.keys(placeForParty(avecDuBruit, "ACCEPTED") ?? {}).sort()).toEqual([
      "details",
      "kind",
      "label",
    ]);
  });
});
