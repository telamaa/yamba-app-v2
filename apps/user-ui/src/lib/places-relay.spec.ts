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
 *
 * ── D246 — CE QUE CETTE FICHE A LAISSÉ PASSER, ET POURQUOI ──────────────────
 * Elle simulait la réponse du serveur avec `{ items: [{ mainText }] }`, et le
 * module la lisait de la même façon. Les deux étaient d'accord, **et faux** :
 * le serveur envoie `{ suggestions: [{ main }] }`. Résultat, du 05/12 au
 * 07/12 : l'autocomplétion du lieu d'échange ne proposait jamais rien, avec
 * **vingt fiches vertes**.
 *
 * > **Une fiche qui fabrique elle-même la réponse du serveur ne vérifie pas le
 * > contrat : elle vérifie qu'elle est d'accord avec elle-même.**
 *
 * D'où la ⑥, qui ne simule rien : elle lit le **contrat Zod** avec
 * `readFileSync` et confronte les NOMS DE CHAMPS que ce module attend. C'est
 * le remède que le dépôt connaît déjà (D100 lit le DTO du serveur de la même
 * façon, et D93 interdit l'`import` à travers une frontière de projet).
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
    appel.mockResolvedValue({ suggestions: [] });
    await suggererDesLieux("  Gare de Lyon  ", { langue: "fr", jetonDeSession: "j" });
    expect(parametres().get("input")).toBe("Gare de Lyon");
  });

  it("le GENRE part quand il est demandé, et pas sinon", async () => {
    appel.mockResolvedValue({ suggestions: [] });
    await suggererDesLieux("gare", { langue: "fr", jetonDeSession: "j", genre: "adresses" });
    expect(parametres().get("genre")).toBe("adresses");
    await suggererDesLieux("gare", { langue: "fr", jetonDeSession: "j" });
    expect(parametres().get("genre")).toBeNull();
  });

  it("le JETON DE SESSION voyage — sans lui, Google facture chaque lettre", async () => {
    appel.mockResolvedValue({ suggestions: [] });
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
    appel.mockResolvedValue({ suggestions: [] });
    expect(await suggererDesLieux("zzzz", { langue: "fr", jetonDeSession: "j" })).toEqual({
      statut: "ok",
      items: [],
    });
  });

  it("une réponse SANS la clé `suggestions` reste un succès, pas une panne", async () => {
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
    appel.mockResolvedValue({ suggestions: [] });
    const vide = await suggererDesLieux("zzzz", { langue: "fr", jetonDeSession: "j" });
    appel.mockRejectedValue(new Error("réseau"));
    const panne = await suggererDesLieux("zzzz", { langue: "fr", jetonDeSession: "j" });
    expect(vide.statut).not.toBe(panne.statut);
  });
});

describe("④ ce que le relais rend est NORMALISÉ", () => {
  it("les trois champs sont toujours des chaînes, même absents", async () => {
    // Un `undefined` traverserait jusqu'au rendu et afficherait « undefined ».
    appel.mockResolvedValue({ suggestions: [{}, { main: "  Gare  ", placeId: " ChIJ " }] });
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

describe("⑦ D246 — ET LA MÊME GARDE POUR L'AUTRE ROUTE", () => {
  /**
   * **Une garde écrite pour une route ne garde pas sa voisine.**
   *
   * La ⑥ confronte le contrat du DÉTAIL, dans les deux sens, et elle était
   * verte — parce que ce contrat-là était bien lu. Pendant ce temps la réponse
   * de l'AUTOCOMPLÉTION était lue sous de faux noms (`items`/`mainText` au lieu
   * de `suggestions`/`main`), et aucune fiche ne regardait de ce côté : les
   * vingt autres **fabriquaient** la réponse du serveur, donc elles étaient
   * d'accord avec le module et fausses avec lui.
   *
   * Cette fiche-ci ne simule rien. Elle lit le contrat Zod et le type que le
   * module attend, et exige qu'ils nomment les MÊMES champs.
   */
  const RACINE = resolve(__dirname, "../../../..");
  const lire = (p: string) => readFileSync(resolve(RACINE, p), "utf8");

  /** Les noms déclarés dans un bloc, commentaires DÉPOUILLÉS. */
  function nomsDuBloc(source: string, ancre: string, fin: string): string[] {
    const debut = source.indexOf(ancre);
    expect(debut).toBeGreaterThanOrEqual(0); // sinon la tranche serait VIDE (D98)
    const borne = source.indexOf(fin, debut);
    expect(borne).toBeGreaterThan(debut);
    const bloc = source
      .slice(debut, borne)
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "");
    return [...bloc.matchAll(/^\s{2,4}([a-zA-Z][a-zA-Z0-9]*)\??\s*:/gm)].map((m) => m[1]).sort();
  }

  it("la réponse de l'autocomplétion : le CONTRAT et ce que le site lit nomment les mêmes champs", () => {
    const contrat = nomsDuBloc(
      lire("packages/libs/api-contracts/src/places/places.schema.ts"),
      "export const PlaceAutocompleteResponseSchema",
      ".strict()"
    );
    const site = nomsDuBloc(lire("apps/user-ui/src/lib/places-relay.ts"), "type ReponseDuRelais = {", "\n};");
    expect(site).toEqual(contrat);
    // Et le nom exact, parce que c'est LUI qui était faux.
    expect(contrat).toEqual(["suggestions"]);
  });

  it("une SUGGESTION : les trois champs portent les noms du contrat", () => {
    const contrat = nomsDuBloc(
      lire("packages/libs/api-contracts/src/places/places.schema.ts"),
      "export const PlaceSuggestionSchema",
      ".strict()"
    );
    expect(contrat).toEqual(["main", "placeId", "secondary"]);
    // Le module lit ces trois noms, et aucun autre.
    const module = lire("apps/user-ui/src/lib/places-relay.ts");
    const lecture = module.slice(module.indexOf("reponse.suggestions"), module.indexOf("} catch"));
    expect(lecture.length).toBeGreaterThan(50); // la tranche n'est pas vide (D98)
    for (const champ of contrat) expect(lecture).toContain(`item.${champ}`);
    expect(lecture).not.toContain("mainText");
    expect(lecture).not.toContain("secondaryText");
  });

  it("**et le TÉLÉPHONE lisait juste** — c'est lui la référence depuis A211", () => {
    /**
     * Le téléphone appelle le même relais depuis A211 et lit `suggestions` /
     * `main`. Quand deux clients d'une même route divergent, le plus ancien en
     * production a raison : *on cherche qui marche avant de décider qui a
     * tort.*
     */
    const telephone = lire("apps/mobile/src/lib/api/places.api.ts");
    expect(telephone).toContain("{ suggestions: CitySuggestion[] }");
    expect(telephone).not.toContain("mainText");
  });

  it("le site sait maintenant ÉMETTRE la restriction par pays (D178, jamais câblée)", async () => {
    // D101 : *un contrat se vérifie aussi par ce que le client sait ÉMETTRE.*
    // Le serveur validait `countryCode` depuis D178 — aucun client du site ne
    // l'envoyait, donc un champ « ta ville » proposait le monde entier.
    appel.mockResolvedValue({ suggestions: [] });
    await suggererDesLieux("par", { langue: "fr", jetonDeSession: "j", codePays: "FR" });
    expect(parametres().get("countryCode")).toBe("fr");
  });

  it("et un code mal formé n'est PAS envoyé — un 400 sur la frappe serait pire", async () => {
    // Le serveur refuse l'alpha-3 (« FRA ») par un 400 `INVALID_QUERY` : on ne
    // lui donne pas l'occasion. *Un filtre ignoré se lit comme « aucune ville
    // ne correspond ».*
    for (const mauvais of ["FRA", "f", "", "  ", "F1", null, undefined]) {
      appel.mockResolvedValue({ suggestions: [] });
      await suggererDesLieux("par", { langue: "fr", jetonDeSession: "j", codePays: mauvais });
      expect(parametres().get("countryCode")).toBeNull();
    }
  });

  it("un pays demandé est NORMALISÉ en minuscules (format ccTLD de l'API Places)", async () => {
    appel.mockResolvedValue({ suggestions: [] });
    await suggererDesLieux("par", { langue: "fr", jetonDeSession: "j", codePays: "  Ci " });
    expect(parametres().get("countryCode")).toBe("ci");
  });
});
