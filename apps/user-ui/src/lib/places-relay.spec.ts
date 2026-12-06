/**
 * places-relay.spec.ts — le site passe enfin par le relais (D233, lot 3d).
 * ===========================================================================
 * **La fiche qui compte est la ③** : « aucun résultat » et « indisponible » ne
 * sont pas la même chose. Une liste vide dit *« aucun lieu ne correspond »* ;
 * `indisponible` dit *« on n'a pas pu demander »*. L'écran les dit avec deux
 * phrases différentes — et *un écran qui les confond fait retaper une saisie
 * juste.*
 *
 * La ② garde l'autre promesse du module : **une erreur ne jette jamais**. Un
 * champ de saisie qui lève une exception à la troisième lettre casse l'écran
 * entier, et le relais est l'un des rares appels dont l'échec est ATTENDU
 * (réseau coupé, quota, Google muet).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  MIN_CARACTERES,
  detailDuLieu,
  nouveauJetonDeSession,
  suggererDesLieux,
} from "@/lib/places-relay";
import { apiFetch } from "@/lib/api";

jest.mock("@/lib/api", () => ({ apiFetch: jest.fn() }));

const appel = apiFetch as unknown as jest.Mock;

beforeEach(() => appel.mockReset());

/** L'URL demandée au dernier appel, découpée en paramètres. */
const parametres = (): URLSearchParams =>
  new URLSearchParams(String(appel.mock.calls.at(-1)?.[0]).split("?")[1] ?? "");

describe("① on ne demande rien avant d'avoir de quoi chercher", () => {
  it(`en dessous de ${MIN_CARACTERES} caractères, AUCUN appel`, async () => {
    // Google rend du bruit sur une lettre, et la requête est facturée.
    for (const trop_court of ["", " ", "a", " a "]) {
      expect(await suggererDesLieux(trop_court, { langue: "fr", jetonDeSession: "j" })).toEqual({
        statut: "ok",
        items: [],
      });
    }
    expect(appel).not.toHaveBeenCalled();
  });

  it("une saisie suffisante est TRIMÉE avant de partir", async () => {
    appel.mockResolvedValue({ items: [] });
    await suggererDesLieux("  Gare de Lyon  ", { langue: "fr", jetonDeSession: "j" });
    expect(parametres().get("input")).toBe("Gare de Lyon");
  });

  it("le GENRE part quand il est demandé, et pas sinon", async () => {
    appel.mockResolvedValue({ items: [] });
    await suggererDesLieux("gare", { langue: "fr", jetonDeSession: "j", genre: "adresses" });
    expect(parametres().get("genre")).toBe("adresses");
    await suggererDesLieux("gare", { langue: "fr", jetonDeSession: "j" });
    expect(parametres().get("genre")).toBeNull();
  });

  it("le JETON DE SESSION voyage — sans lui, Google facture chaque lettre", async () => {
    appel.mockResolvedValue({ items: [] });
    await suggererDesLieux("gare", { langue: "en", jetonDeSession: "abc-123" });
    expect(parametres().get("sessionToken")).toBe("abc-123");
    expect(parametres().get("language")).toBe("en");
  });
});

describe("② une erreur ne JETTE jamais", () => {
  it("une suggestion qui échoue rend `indisponible`", async () => {
    appel.mockRejectedValue(new Error("réseau"));
    expect(await suggererDesLieux("gare", { langue: "fr", jetonDeSession: "j" })).toEqual({
      statut: "indisponible",
    });
  });

  it("un détail qui échoue rend `null` — on garde ce qu'on a déjà", async () => {
    // *On n'efface pas ce que l'utilisateur vient de choisir parce qu'un réseau
    // a hésité.*
    appel.mockRejectedValue(new Error("réseau"));
    expect(await detailDuLieu("ChIJ123", { langue: "fr", jetonDeSession: "j" })).toBeNull();
  });

  it("un `placeId` vide ne part même pas", async () => {
    expect(await detailDuLieu("   ", { langue: "fr", jetonDeSession: "j" })).toBeNull();
    expect(appel).not.toHaveBeenCalled();
  });
});

describe("③ LA GARDE — « aucun résultat » n'est pas « indisponible »", () => {
  it("une réponse VIDE reste un succès", async () => {
    appel.mockResolvedValue({ items: [] });
    expect(await suggererDesLieux("zzzz", { langue: "fr", jetonDeSession: "j" })).toEqual({
      statut: "ok",
      items: [],
    });
  });

  it("une réponse SANS la clé `items` reste un succès, pas une panne", async () => {
    // Le relais peut rendre un objet vide ; le confondre avec une panne
    // afficherait « la recherche est indisponible » sur une recherche qui a
    // parfaitement fonctionné.
    appel.mockResolvedValue({});
    expect(await suggererDesLieux("zzzz", { langue: "fr", jetonDeSession: "j" })).toEqual({
      statut: "ok",
      items: [],
    });
  });

  it("les deux cas sont DISTINGUABLES par l'appelant", async () => {
    appel.mockResolvedValue({ items: [] });
    const vide = await suggererDesLieux("zzzz", { langue: "fr", jetonDeSession: "j" });
    appel.mockRejectedValue(new Error("réseau"));
    const panne = await suggererDesLieux("zzzz", { langue: "fr", jetonDeSession: "j" });
    expect(vide.statut).not.toBe(panne.statut);
  });
});

describe("④ ce que le relais rend est NORMALISÉ", () => {
  it("les trois champs sont toujours des chaînes, même absents", async () => {
    // Un `undefined` traverserait jusqu'au rendu et afficherait « undefined ».
    appel.mockResolvedValue({ items: [{}, { mainText: "  Gare  ", placeId: " ChIJ " }] });
    const resultat = await suggererDesLieux("gare", { langue: "fr", jetonDeSession: "j" });
    expect(resultat).toEqual({
      statut: "ok",
      items: [
        { nom: "", contexte: "", placeId: "" },
        { nom: "Gare", contexte: "", placeId: "ChIJ" },
      ],
    });
  });
});

describe("⑤ le jeton de session", () => {
  it("deux jetons tirés de suite diffèrent", () => {
    // Deux saisies qui partageraient un jeton seraient facturées comme une
    // seule session… et Google finirait par refuser.
    expect(nouveauJetonDeSession()).not.toBe(nouveauJetonDeSession());
  });

  it("il respecte la forme que le contrat accepte", () => {
    // `PlaceDetailsQuerySchema` : /^[A-Za-z0-9._~-]{1,36}$/ — un jeton plus
    // long ou plus exotique serait refusé par le serveur, après le geste.
    for (let i = 0; i < 50; i += 1) {
      expect(nouveauJetonDeSession()).toMatch(/^[A-Za-z0-9._~-]{1,36}$/);
    }
  });
});

describe("⑥ D239 — LES DEUX FRONTS SAVENT LIRE TOUT CE QUE LE CONTRAT ENVOIE", () => {
  /**
   * **Le contrat se vérifie dans les DEUX sens** (D102) : ce que chaque client
   * sait émettre, et ce qu'il sait LIRE. Le défaut de D102, mot pour mot :
   * `GET /trips/search/facets` rendait sept champs, le type mobile en déclarait
   * deux, et cinq compteurs étaient abandonnés au `JSON.parse` à chaque appel.
   *
   * Ici le serveur rend quatre champs de plus (`streetLine1`, `postalCode`,
   * `region`, `regionCode`) depuis des composants Google **déjà demandés** :
   * sans ces lignes dans les deux types, ils traverseraient le réseau pour
   * rien.
   *
   * On lit les fichiers plutôt que de les importer : *un `import` à travers une
   * frontière de projet est une dépendance de BUILD* (D93), et le contrat vit
   * dans un paquet que le programme Metro du téléphone ne déclare même pas.
   */
  const RACINE = resolve(__dirname, "../../../..");

  /** Les noms de champs déclarés dans un bloc `{ … }` de type ou de schéma. */
  function champs(source: string, ancre: string, fin: string): string[] {
    const debut = source.indexOf(ancre);
    expect(debut).toBeGreaterThanOrEqual(0); // sans cette garde, la tranche serait VIDE (D98)
    const borne = source.indexOf(fin, debut);
    expect(borne).toBeGreaterThan(debut);
    const bloc = source
      .slice(debut, borne)
      // On DÉPOUILLE les commentaires : ils citent des noms de champs, et une
      // fiche qui compte doit compter des déclarations, pas des explications.
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "");
    return [...bloc.matchAll(/^\s{2,4}([a-zA-Z][a-zA-Z0-9]*)\s*:/gm)].map((m) => m[1]).sort();
  }

  const duContrat = champs(
    readFileSync(
      resolve(RACINE, "packages/libs/api-contracts/src/places/places.schema.ts"),
      "utf8"
    ),
    "export const PlaceDetailsResponseSchema",
    ".strict()"
  );

  it("le contrat porte bien les quatre champs d'adresse, et la fiche l'a vérifié", () => {
    // *Toute fiche qui compte doit prouver qu'elle a compté.*
    expect(duContrat).toContain("streetLine1");
    expect(duContrat).toContain("postalCode");
    expect(duContrat).toContain("region");
    expect(duContrat).toContain("regionCode");
    expect(duContrat.length).toBeGreaterThanOrEqual(10);
  });

  it("le type du SITE déclare exactement les champs du contrat", () => {
    const site = champs(
      readFileSync(resolve(RACINE, "apps/user-ui/src/lib/places-relay.ts"), "utf8"),
      "export type DetailDeLieu = {",
      "\n};"
    );
    expect(site).toEqual(duContrat);
  });

  it("le type du TÉLÉPHONE déclare exactement les mêmes", () => {
    const telephone = champs(
      readFileSync(resolve(RACINE, "apps/mobile/src/lib/api/places.api.ts"), "utf8"),
      "export type CityDetails = {",
      "\n};"
    );
    expect(telephone).toEqual(duContrat);
  });
});
