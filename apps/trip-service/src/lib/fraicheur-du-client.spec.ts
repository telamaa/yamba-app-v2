import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  COMMANDE_DE_GENERATION,
  champsDuClient,
  champsDuSchema,
  ecartsDeFraicheur,
  messageDeFraicheur,
} from "@packages/libs/prisma/fraicheur-du-client";

/**
 * fraicheur-du-client.spec.ts — la garde du client Prisma (D234).
 * ==================================================================
 * **Une garde qui ne se déclenche jamais quand tout va bien ne se vérifie que
 * par une fiche.** Celle-ci rejoue le défaut EXACT du 06/12 — le champ `label`
 * présent au schéma et absent du client — et vérifie que la garde le voit.
 *
 * La ⑤ est la plus importante : elle BALAIE les six `main.ts` et exige qu'ils
 * appellent la garde. *Une garde qu'un service peut oublier d'appeler est une
 * garde qui protège cinq services sur six* — c'est ce qu'A178 a nommé pour les
 * crons absents du catalogue.
 */
const RACINE = resolve(__dirname, "../../../..");

describe("① lire un schéma Prisma, grossièrement mais sûrement", () => {
  const schema = `
// un commentaire qui ressemble à un champ : faux String
model Trip {
  id     String @id
  userId String
  /// un commentaire TRIPLE au-dessus d'un champ
  status TripStatus @default(DRAFT)
  @@index([userId])
  @@map("trips")
}

type TripLocationPoint {
  kind        LocationKind
  label       String?
  details     String?
}

enum TripStatus {
  DRAFT
  PUBLISHED
}
`;

  it("rend les champs des `model` ET des `type`", () => {
    const vu = champsDuSchema(schema);
    expect(vu.Trip).toEqual(["id", "userId", "status"]);
    expect(vu.TripLocationPoint).toEqual(["kind", "label", "details"]);
  });

  it("un `enum` n'a pas de champs — il n'entre pas dans l'inventaire", () => {
    expect(champsDuSchema(schema).TripStatus).toBeUndefined();
  });

  it("les attributs de bloc ne sont pas des champs", () => {
    // `@@index` et `@@map` commencent la ligne comme un champ le ferait.
    expect(champsDuSchema(schema).Trip).not.toContain("@@index");
    expect(champsDuSchema(schema).Trip).not.toContain("@@map");
  });

  it("un commentaire ne devient JAMAIS un champ", () => {
    // Le piège : `/// un commentaire TRIPLE` au-dessus d'un champ, et un `//`
    // qui contient le mot `String`. Les deux ressemblent à une déclaration.
    for (const bloc of Object.values(champsDuSchema(schema))) {
      for (const champ of bloc) expect(champ.startsWith("/")).toBe(false);
    }
  });

  it("un schéma vide ne jette pas", () => {
    expect(champsDuSchema("")).toEqual({});
  });
});

describe("② LA GARDE — le défaut du 06/12, rejoué", () => {
  const schema = champsDuSchema(`
type TripLocationPoint {
  kind        LocationKind
  label       String?
  details     String?
  addressLine String?
}
`);
  /** Le client tel qu'il était ce jour-là : sans `label`, sans `addressLine`. */
  const clientPerime = champsDuClient({
    datamodel: {
      types: [{ name: "TripLocationPoint", fields: [{ name: "kind" }, { name: "details" }] }],
    },
  });

  it("elle voit les deux champs que le client ignore", () => {
    expect(ecartsDeFraicheur(schema, clientPerime)).toEqual([
      { bloc: "TripLocationPoint", champ: "label" },
      { bloc: "TripLocationPoint", champ: "addressLine" },
    ]);
  });

  it("CONTRE-ESSAI — un client à jour ne déclenche RIEN", () => {
    // La preuve que la garde ne crie pas en permanence : sans cela, elle serait
    // éteinte à la première semaine.
    const aJour = champsDuClient({
      datamodel: {
        types: [
          {
            name: "TripLocationPoint",
            fields: [{ name: "kind" }, { name: "label" }, { name: "details" }, { name: "addressLine" }],
          },
        ],
      },
    });
    expect(ecartsDeFraicheur(schema, aJour)).toEqual([]);
  });

  it("un champ que le CLIENT connaît en trop est inoffensif — on ne le signale pas", () => {
    // *Une garde qui crie dans les deux sens finit par être éteinte.* Personne
    // n'écrit un champ que le schéma n'a plus ; le signaler ferait rougir la
    // garde sur un simple retour en arrière de branche.
    const enAvance = champsDuClient({
      datamodel: {
        types: [
          {
            name: "TripLocationPoint",
            fields: [
              { name: "kind" }, { name: "label" }, { name: "details" },
              { name: "addressLine" }, { name: "unChampDHier" },
            ],
          },
        ],
      },
    });
    expect(ecartsDeFraicheur(schema, enAvance)).toEqual([]);
  });

  it("un bloc ABSENT du client est ignoré — on ne devine pas", () => {
    expect(ecartsDeFraicheur(schema, {})).toEqual([]);
  });
});

describe("③ le message nomme les champs ET la commande", () => {
  const ecarts = [
    { bloc: "TripLocationPoint", champ: "label" },
    { bloc: "TripLocationPoint", champ: "addressLine" },
  ];

  it("il cite chaque champ manquant", () => {
    // *Un message qui dit qu'il y a un problème sans dire lequel oblige à
    // refaire le diagnostic qu'il vient de faire.*
    const m = messageDeFraicheur(ecarts);
    expect(m).toContain("TripLocationPoint.label");
    expect(m).toContain("TripLocationPoint.addressLine");
  });

  it("il donne la commande, mot pour mot", () => {
    expect(messageDeFraicheur(ecarts)).toContain(COMMANDE_DE_GENERATION);
    expect(COMMANDE_DE_GENERATION).toBe("npx prisma generate");
  });

  it("il dit POURQUOI, parce que la cause n'est pas devinable", () => {
    // Le client vit dans node_modules, hors de git : rien dans le dépôt ne
    // laisse soupçonner qu'un changement de branche puisse le périmer.
    expect(messageDeFraicheur(ecarts)).toContain("node_modules");
    expect(messageDeFraicheur(ecarts)).toContain("branche");
  });

  it("au-delà de dix écarts, il BORNE et dit combien il en reste", () => {
    // Au-delà, c'est le client entier qui est périmé : la cinquantième ligne
    // n'apprend plus rien.
    const beaucoup = Array.from({ length: 25 }, (_, i) => ({ bloc: "M", champ: `c${i}` }));
    const m = messageDeFraicheur(beaucoup);
    expect(m).toContain("M.c9");
    expect(m).not.toContain("M.c10");
    expect(m).toContain("15 autre(s)");
  });
});

describe("④ le schéma RÉEL du dépôt se lit, et porte ce que D232 et D233 ont ajouté", () => {
  const vu = champsDuSchema(readFileSync(resolve(RACINE, "prisma/schema.prisma"), "utf8"));

  it("le lieu d'échange porte ses dix champs", () => {
    expect(vu.TripLocationPoint).toEqual([
      "kind", "label", "details", "placeId", "addressLine", "city", "lat", "lng",
      "flexibility", "radiusKm",
    ]);
  });

  it("et la lecture trouve un nombre de blocs crédible", () => {
    // Un analyseur qui rendrait deux blocs sur quarante passerait toutes les
    // fiches ci-dessus en ne gardant rien du tout.
    expect(Object.keys(vu).length).toBeGreaterThan(30);
  });
});

describe("⑤ LE BALAYAGE — les six services appellent la garde", () => {
  const SERVICES = [
    "api-gateway", "auth-service", "trip-service",
    "deal-service", "notification-service", "message-service",
  ];

  it("le balayage balaie bien six services", () => {
    // Une liste qui se vide rendrait la fiche suivante verte sans rien vérifier.
    expect(SERVICES).toHaveLength(6);
  });

  it("aucun `main.ts` n'oublie d'appeler la garde", () => {
    const sans: string[] = [];
    for (const service of SERVICES) {
      const source = readFileSync(resolve(RACINE, `apps/${service}/src/main.ts`), "utf8");
      // On vise l'APPEL, pas l'import : importer sans appeler ne protège rien.
      if (!new RegExp(`verifierLaFraicheurDuClient\\("${service}"\\)`).test(source)) {
        sans.push(service);
      }
    }
    // Le message porte les services FAUTIFS : une assertion booléenne aurait
    // dit « false », et il aurait fallu les chercher un par un.
    expect(sans).toEqual([]);
  });

  it("et chacun la nomme avec SON nom — pas celui du voisin", () => {
    // Un copier-coller qui garderait le nom du service d'à côté rendrait le
    // message d'arrêt trompeur au pire moment.
    for (const service of SERVICES) {
      const source = readFileSync(resolve(RACINE, `apps/${service}/src/main.ts`), "utf8");
      const appels = source.match(/verifierLaFraicheurDuClient\("([^"]+)"\)/g) ?? [];
      expect(appels).toEqual([`verifierLaFraicheurDuClient("${service}")`]);
    }
  });
});
