/**
 * places.controller.spec.ts — GET /places/autocomplete (A211).
 * =============================================================
 * Le point de la journée du 13/10 : un service tiers muet ne doit PAS se
 * lire « aucune ville trouvée » côté client. D'où un 503 porteur d'un code,
 * distinct d'une liste vide.
 */
const lookupPlaces = jest.fn();
const lookupPlaceDetails = jest.fn();
jest.mock("../services/places.service", () => ({
  lookupPlaces: (...args: unknown[]) => lookupPlaces(...args),
  lookupPlaceDetails: (...args: unknown[]) => lookupPlaceDetails(...args),
}));

import { autocompletePlaces, getPlaceDetails } from "./places.controller";

type Captured = { status: number | null; body: unknown; headers: Record<string, string> };

function run(
  query: Record<string, unknown>,
  headers: Record<string, unknown> = {},
  user?: { preferredLocale?: string | null }
) {
  const captured: Captured = { status: null, body: null, headers: {} };
  const next = jest.fn();
  const res = {
    setHeader: (k: string, v: string) => {
      captured.headers[k] = v;
    },
    status: (code: number) => {
      captured.status = code;
      return {
        json: (body: unknown) => {
          captured.body = body;
        },
      };
    },
  };
  return autocompletePlaces({ query, headers, user } as never, res as never, next).then(() => ({
    captured,
    next,
  }));
}

beforeEach(() => {
  lookupPlaces.mockReset();
  lookupPlaceDetails.mockReset();
});

describe("GET /places/autocomplete", () => {
  it("rend les propositions du service, sans enveloppe superflue", async () => {
    lookupPlaces.mockResolvedValue([{ main: "Paris", secondary: "France" }]);
    const { captured, next } = await run({ input: "Par", language: "fr" });
    expect(next).not.toHaveBeenCalled();
    expect(captured.status).toBe(200);
    expect(captured.body).toEqual({ suggestions: [{ main: "Paris", secondary: "France" }] });
    expect(captured.headers["Cache-Control"]).toBe("no-store");
  });

  it("une liste VIDE reste un 200 : aucune ville ne correspond, le service va bien", async () => {
    lookupPlaces.mockResolvedValue([]);
    const { captured } = await run({ input: "zzzz" });
    expect(captured.status).toBe(200);
    expect(captured.body).toEqual({ suggestions: [] });
  });

  it("service indisponible → 503 PLACES_UNAVAILABLE (jamais une liste vide)", async () => {
    lookupPlaces.mockResolvedValue(null);
    const { captured, next } = await run({ input: "Paris" });
    expect(captured.status).toBeNull();
    const error = next.mock.calls[0][0];
    expect(error.statusCode).toBe(503);
    expect(error.details).toEqual({ type: "places", code: "PLACES_UNAVAILABLE" });
  });

  it("moins de deux caractères → 400 INVALID_QUERY, sans appeler Google", async () => {
    const { next } = await run({ input: "P" });
    expect(lookupPlaces).not.toHaveBeenCalled();
    const error = next.mock.calls[0][0];
    expect(error.statusCode).toBe(400);
    expect(error.details).toEqual({ type: "places", code: "INVALID_QUERY" });
  });

  it("paramètre inconnu refusé (contrat strict) et jeton de session mal formé refusé", async () => {
    const { next: n1 } = await run({ input: "Paris", radius: "20" });
    expect(n1.mock.calls[0][0].statusCode).toBe(400);
    const { next: n2 } = await run({ input: "Paris", sessionToken: "jeton avec espaces" });
    expect(n2.mock.calls[0][0].statusCode).toBe(400);
  });

  it("sans `language`, la langue de l'écran (x-locale) décide — défaut FR", async () => {
    lookupPlaces.mockResolvedValue([]);
    await run({ input: "Paris" }, { "x-locale": "en" });
    /**
     * **D178 — `objectContaining` et non l'objet ENTIER.** Ces quatre
     * assertions ont rougi à l'ajout de deux paramètres optionnels
     * (`pays`, `genre`) qui ne les concernent pas : elles épinglaient la FORME
     * de l'argument là où elles testent la résolution de la LANGUE.
     *
     * *Une fiche épingle ce qu'elle teste ; tout le reste est une dépendance
     * qu'elle s'invente* — et une fiche qui rougit pour un ajout légitime finit
     * par être désactivée (D110).
     */
    expect(lookupPlaces).toHaveBeenCalledWith(
      expect.objectContaining({ input: "Paris", language: "en" })
    );
    await run({ input: "Paris" }, {});
    expect(lookupPlaces).toHaveBeenLastCalledWith(
      expect.objectContaining({ input: "Paris", language: "fr" })
    );
  });

  it("la langue du COMPTE prime sur celle de l'appareil (D44, règle commune)", async () => {
    lookupPlaces.mockResolvedValue([]);
    await run({ input: "Paris" }, { "x-locale": "fr" }, { preferredLocale: "en" });
    expect(lookupPlaces).toHaveBeenCalledWith(
      expect.objectContaining({ input: "Paris", language: "en" })
    );
  });

  it("…mais le paramètre explicite prime sur tout", async () => {
    lookupPlaces.mockResolvedValue([]);
    await run({ input: "Paris", language: "fr" }, { "x-locale": "en" }, { preferredLocale: "en" });
    expect(lookupPlaces).toHaveBeenCalledWith(
      expect.objectContaining({ input: "Paris", language: "fr" })
    );
  });

  it("le jeton de session est RELAYÉ tel quel : c'est lui qui groupe la facturation Google", async () => {
    lookupPlaces.mockResolvedValue([]);
    await run({ input: "Paris", sessionToken: "m4k2x9-ab12cd34" });
    expect(lookupPlaces).toHaveBeenCalledWith(
      expect.objectContaining({
        input: "Paris",
        language: "fr",
        sessionToken: "m4k2x9-ab12cd34",
      })
    );
  });

  /* ── D178 — les deux filtres additifs ─────────────────────────────────── */

  it("le pays et le genre de lieu sont RELAYÉS au service", async () => {
    lookupPlaces.mockResolvedValue([]);
    await run({ input: "Pointe", countryCode: "cg", genre: "villes" });
    expect(lookupPlaces).toHaveBeenCalledWith(
      expect.objectContaining({ pays: "cg", genre: "villes" })
    );
  });

  it("sans filtre, le comportement de la RECHERCHE ne change pas", async () => {
    /**
     * La non-régression du lot : villes ET aéroports, aucun pays. Un trajet part
     * d'un terminal, et il traverse les frontières.
     */
    lookupPlaces.mockResolvedValue([]);
    await run({ input: "Paris" });
    expect(lookupPlaces).toHaveBeenCalledWith(
      expect.objectContaining({ pays: null, genre: "villesEtAeroports" })
    );
  });

  it("un code pays à TROIS lettres est refusé, pas ignoré", async () => {
    /**
     * « FRA » est l'alpha-3, la confusion la plus fréquente. Le laisser passer
     * ferait partir une requête sans filtre : *un filtre ignoré se lit comme
     * « aucune ville ne correspond ».*
     */
    lookupPlaces.mockResolvedValue([]);
    // Le refus passe par `next(error)`, comme les autres refus de ce
    // contrôleur : `run` rend `{ captured, next }`, pas une réponse HTTP.
    const { next } = await run({ input: "Paris", countryCode: "FRA" });
    expect(lookupPlaces).not.toHaveBeenCalled();
    expect(next.mock.calls[0][0].statusCode).toBe(400);
    expect(next.mock.calls[0][0].details).toEqual({ type: "places", code: "INVALID_QUERY" });
  });

  it("un genre inconnu est refusé, pas replié en silence sur le défaut", async () => {
    lookupPlaces.mockResolvedValue([]);
    const { next } = await run({ input: "Paris", genre: "communes" });
    expect(lookupPlaces).not.toHaveBeenCalled();
    expect(next.mock.calls[0][0].statusCode).toBe(400);
  });
});

/* ── Détail d'un lieu (D111 ter) ──────────────────────────────────────── */

function runDetails(
  query: Record<string, unknown>,
  headers: Record<string, unknown> = {},
  user?: { preferredLocale?: string | null }
) {
  const captured: Captured = { status: null, body: null, headers: {} };
  const next = jest.fn();
  const res = {
    setHeader: (k: string, v: string) => {
      captured.headers[k] = v;
    },
    status: (code: number) => {
      captured.status = code;
      return {
        json: (body: unknown) => {
          captured.body = body;
        },
      };
    },
  };
  return getPlaceDetails({ query, headers, user } as never, res as never, next).then(() => ({
    captured,
    next,
  }));
}

const PARIS = { city: "Paris", country: "France", countryCode: "FR", lat: 48.85, lng: 2.35 };

describe("GET /places/details", () => {
  it("rend le détail tel quel, sans enveloppe", async () => {
    lookupPlaceDetails.mockResolvedValue(PARIS);
    const { captured, next } = await runDetails({ placeId: "abc", language: "fr" });
    expect(next).not.toHaveBeenCalled();
    expect(captured.status).toBe(200);
    expect(captured.body).toEqual(PARIS);
    expect(captured.headers["Cache-Control"]).toBe("no-store");
  });

  it("relaie le jeton de session — c'est lui qui groupe la facturation", async () => {
    lookupPlaceDetails.mockResolvedValue(PARIS);
    await runDetails({ placeId: "abc", sessionToken: "jeton-123", language: "fr" });
    expect(lookupPlaceDetails).toHaveBeenCalledWith(
      expect.objectContaining({ placeId: "abc", sessionToken: "jeton-123" })
    );
  });

  it("un identifiant INCONNU rend 404, pas 503 — il faut refaire la saisie, pas réessayer", async () => {
    lookupPlaceDetails.mockResolvedValue("unknown");
    const { captured, next } = await runDetails({ placeId: "perime" });
    expect(captured.status).toBeNull();
    const erreur = next.mock.calls[0][0] as { statusCode?: number; details?: { code?: string } };
    expect(erreur.statusCode).toBe(404);
    expect(erreur.details?.code).toBe("PLACE_NOT_FOUND");
  });

  it("un service MUET rend 503 : le parcours continue sans fourchette", async () => {
    lookupPlaceDetails.mockResolvedValue(null);
    const { next } = await runDetails({ placeId: "abc" });
    const erreur = next.mock.calls[0][0] as { statusCode?: number; details?: { code?: string } };
    expect(erreur.statusCode).toBe(503);
    expect(erreur.details?.code).toBe("PLACES_UNAVAILABLE");
  });

  it("une requête sans `placeId` est refusée avant tout appel facturé", async () => {
    const { next } = await runDetails({});
    expect(lookupPlaceDetails).not.toHaveBeenCalled();
    const erreur = next.mock.calls[0][0] as { details?: { code?: string } };
    expect(erreur.details?.code).toBe("INVALID_QUERY");
  });

  it("la langue du COMPTE prime sur celle de l'appareil (D44)", async () => {
    lookupPlaceDetails.mockResolvedValue(PARIS);
    await runDetails({ placeId: "abc" }, { "x-locale": "en" }, { preferredLocale: "fr" });
    expect(lookupPlaceDetails).toHaveBeenCalledWith(expect.objectContaining({ language: "fr" }));
  });
});
