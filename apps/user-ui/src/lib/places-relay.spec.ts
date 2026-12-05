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
