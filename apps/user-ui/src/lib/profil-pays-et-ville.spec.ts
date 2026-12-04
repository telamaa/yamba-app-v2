/**
 * profil-pays-et-ville.spec.ts — le lieu déclaré, côté SITE (D178)
 * =================================================================
 * Le harnais du site ne rend aucun composant (A224, `testEnvironment: node`) :
 * cette fiche LIT le code. Ce qu'elle garde n'est donc pas le comportement — les
 * règles sont éprouvées là où elles vivent, dans `profile.rules.spec.ts`
 * (auth-service) et `places.rules.spec.ts` (trip-service) — mais **l'ORDRE et
 * les BRANCHEMENTS de l'écran**, qui ne vivent nulle part ailleurs.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const SITE = resolve(__dirname, "../..");
const brut = (c: string): string => readFileSync(join(SITE, c), "utf8");
const code = (c: string): string =>
  brut(c)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/.*$/gm, " ");

const PROFIL = "src/components/dashboard/sections/Profile.tsx";
const AUTOCOMPLETE = "src/components/search/CityAutocomplete.tsx";
const API = "src/services/profile.api.ts";

describe("① pays PUIS ville, et la ville est restreinte au pays", () => {
  it("le champ pays vient AVANT le champ ville dans l’écran", () => {
    /**
     * L'ordre n'est pas décoratif : la ville est filtrée par le pays, donc un
     * membre qui rencontre la ville d'abord tape dans un champ désactivé.
     */
    const s = code(PROFIL);
    const pays = s.indexOf('genreDeLieu="pays"');
    const ville = s.indexOf('genreDeLieu="villes"');
    expect(pays).toBeGreaterThan(0);
    expect(ville).toBeGreaterThan(0);
    expect(pays).toBeLessThan(ville);
  });

  it("la ville est RESTREINTE au pays choisi, pas seulement orientée", () => {
    /**
     * `regionBias` ne fait que pencher — une recherche de trajet doit pouvoir
     * sortir du pays, un champ « ta ville » non. La restriction est
     * `includedRegionCodes` (doc Places (new), 04/12/2026).
     */
    expect(code(PROFIL)).toContain("restrictToCountry={form.countryCode || null}");
    expect(code(AUTOCOMPLETE)).toContain("includedRegionCodes");
  });

  it("le champ ville DIT pourquoi il attend, au lieu d’être grisé en silence", () => {
    // A209 : un champ fermé que rien n'explique est un cul-de-sac.
    expect(code(PROFIL)).toContain("c.cityNeedsCountry");
  });

  it("changer de pays VIDE la ville", () => {
    /**
     * Une ville d'un autre pays est fausse par construction. Le vidage est dans
     * le `onPlaceSelect` du pays — on compte les deux champs remis à vide.
     */
    const s = code(PROFIL);
    const bloc = s.slice(s.indexOf('genreDeLieu="pays"'), s.indexOf('genreDeLieu="villes"'));
    expect(bloc).toContain('city: ""');
    expect(bloc).toContain('cityPlaceId: ""');
  });

  it("et un lieu de vie n’est jamais un aéroport", () => {
    const s = code(AUTOCOMPLETE);
    const villes = s.slice(s.indexOf("villes:"), s.indexOf("pays:"));
    expect(villes).not.toContain("airport");
  });
});

describe("② le lieu part en BLOC, ou pas du tout", () => {
  it("l’écran n’envoie jamais une ville sans son code pays", () => {
    const s = code(PROFIL);
    const envoi = s.slice(s.indexOf("const lieuChange"), s.indexOf("if (Object.keys(body)"));
    expect(envoi.length).toBeGreaterThan(100);
    // Le seul chemin qui écrit `city` écrit aussi `countryCode`.
    expect(envoi).toContain("body.countryCode = form.countryCode");
    expect(envoi).toContain("body.city = form.city");
    const posCode = envoi.indexOf("body.countryCode = form.countryCode");
    const posVille = envoi.indexOf("body.city = form.city");
    expect(posCode).toBeLessThan(posVille);
  });

  it("vider le pays efface le lieu entier, par `countryCode: null`", () => {
    expect(code(PROFIL)).toContain("body.countryCode = null");
  });

  it("et rien n’est envoyé quand le lieu n’a pas changé", () => {
    /**
     * Le piège inverse, et il est réel : un enregistrement de prénom ne doit pas
     * effacer un lieu que l'écran n'a pas touché.
     */
    expect(code(PROFIL)).toContain("if (lieuChange)");
  });
});

describe("③ l’écran dit à quoi sert le lieu, et ce qui est public", () => {
  it("l’aide est affichée sous le champ ville", () => {
    expect(code(PROFIL)).toContain("c.locationHint");
    expect(code(PROFIL)).toContain("c.locationClearHint");
  });

  it("les deux libellés existent dans les DEUX langues", () => {
    /**
     * Les textes du tableau de bord ne vivent pas dans les dictionnaires JSON
     * mais dans `dashboard.copy.ts` (`isFr ? … : …`). La fiche vérifie donc que
     * chaque clé porte bien ses deux branches.
     */
    const copie = brut("src/app/[locale]/dashboard/dashboard.copy.ts");
    /**
     * **CETTE FICHE A VISÉ UNE FORME AVANT DE VISER UN USAGE, et elle a rougi
     * pour rien.** Le premier jet cherchait `isFr ?` sur la LIGNE de la clé —
     * vrai pour une entrée courte, faux pour les deux longues, dont le `?` est
     * sur la ligne suivante. *Sixième fois ce mois-ci qu'un repère choisi par sa
     * forme se trompe.* On lit donc l'ENTRÉE, jusqu'à la clé suivante.
     */
    const entree = (cle: string): string => {
      const debut = copie.indexOf(`      ${cle}: `);
      // `expect(valeur, message)` est une API de VITEST : jest refuse le second
      // argument (« Expect takes at most one argument »). Le nom de la clé est
      // donc porté par le `it` et par cette ligne, pas par l'assertion.
      expect(debut).toBeGreaterThan(0);
      /**
       * **DEUXIÈME FOIS DANS LA MÊME FICHE, et c'est la même erreur.** La borne
       * de fin était `\n` + six espaces — or la branche anglaise d'une entrée
       * longue commence par HUIT espaces, dont les six premiers correspondaient.
       * La tranche s'arrêtait donc avant le `?`. La borne est maintenant la
       * CLÉ SUIVANTE (six espaces puis un identifiant puis `:`), c'est-à-dire la
       * structure, et non un nombre d'espaces.
       */
      const suite = copie.slice(debut + 10).search(/\n {6}[a-zA-Z]+:/);
      return suite === -1 ? copie.slice(debut) : copie.slice(debut, debut + 10 + suite);
    };
    for (const cle of [
      "country",
      "countryPlaceholder",
      "city",
      "cityPlaceholder",
      "cityNeedsCountry",
      "locationHint",
      "locationClearHint",
    ]) {
      const bloc = entree(cle);
      expect(bloc).toContain("isFr");
      // Les deux branches : « ? » pour le français, « : » pour l'anglais.
      expect(bloc).toMatch(/\?[\s\S]*:/);
    }
  });

  it("et l’aide NOMME ce qui est visible, plutôt que de rassurer dans le vide", () => {
    const copie = brut("src/app/[locale]/dashboard/dashboard.copy.ts");
    const fr = copie.slice(copie.indexOf("locationHint:"), copie.indexOf("locationClearHint:"));
    expect(fr).toMatch(/ville est visible/i);
  });
});

describe("④ le contrat du client ne promet pas une adresse postale", () => {
  it("quatre champs et pas un de plus : ni rue, ni code postal, ni coordonnées", () => {
    /**
     * *La précision qu'on ne demande pas est la fuite qu'on n'aura pas.* Le
     * modèle `Address` existe et garde son objet — l'adresse d'une boutique.
     */
    const s = code(API);
    const maj = s.slice(s.indexOf("export type UpdateMyProfile"), s.length);
    for (const interdit of ["streetLine1", "postalCode", "lat", "lng", "formattedAddress"]) {
      expect(maj).not.toContain(interdit);
    }
    for (const attendu of ["countryCode", "country", "city", "cityPlaceId"]) {
      expect(maj).toContain(attendu);
    }
  });
});
