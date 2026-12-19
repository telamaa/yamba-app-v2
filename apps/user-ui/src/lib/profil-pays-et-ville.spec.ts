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
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SITE = resolve(__dirname, "../..");
/**
 * D247 — la chaîne de la restriction par pays traverse maintenant QUATRE
 * étages, dont deux hors du site : on lit donc aussi depuis la racine.
 * *Un `import` à travers une frontière de projet est une dépendance de BUILD*
 * (D93) — d'où `readFileSync`, comme partout dans ce dépôt.
 */
const RACINE = resolve(SITE, "../..");
const brut = (c: string): string =>
  readFileSync(c.startsWith("apps/") ? join(RACINE, c) : join(SITE, c), "utf8");
const code = (c: string): string =>
  sansCommentaires(brut(c));

const PROFIL = "src/components/dashboard/sections/Profile.tsx";
const AUTOCOMPLETE = "src/components/search/CityAutocomplete.tsx";
const API = "src/services/profile.api.ts";
/** Le client du relais, côté site — il émet `countryCode` depuis D246. */
const RELAIS = "src/lib/places-relay.ts";
/** La table des types de lieux, côté serveur — elle a quitté le composant. */
const TYPES_SERVEUR = "apps/trip-service/src/lib/places.rules.ts";
/** Et l'appel à Google : seul endroit du dépôt où `includedRegionCodes` vit. */
const APPEL_GOOGLE = "apps/trip-service/src/services/places.service.ts";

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
     * Une recherche de trajet doit pouvoir sortir du pays, un champ « ta
     * ville » non. La restriction doit donc traverser toute la chaîne.
     *
     * ── D247 — CETTE FICHE A ROUGI AU PORT, ET C'ÉTAIT UN BON ROUGE ─────────
     * Elle épinglait `includedRegionCodes` **dans le composant** : c'est le nom
     * du paramètre de l'API Places, et il n'y est plus — le site n'appelle plus
     * Google depuis le navigateur. *Une fiche qui épingle le nom d'un paramètre
     * de TRANSPORT rougit quand le transport déménage, et c'est exactement ce
     * qu'on lui demande : poser la question « la règle a-t-elle survécu ? ».*
     *
     * Elle suit donc la chaîne, à chaque étage, par ce que chacun ÉMET :
     *   l'écran → `restrictToCountry` ;
     *   le composant → `codePays` au relais ;
     *   le client du relais → `countryCode` au serveur (D246) ;
     *   et le serveur → `includedRegionCodes` à Google.
     */
    expect(code(PROFIL)).toContain("restrictToCountry={form.countryCode || null}");
    expect(code(AUTOCOMPLETE)).toContain("codePays: restrictToCountry");
    expect(code(RELAIS)).toContain('query.set("countryCode"');
    expect(code(APPEL_GOOGLE)).toContain("includedRegionCodes");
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
    /**
     * ── D247 — CETTE FICHE ÉTAIT DEVENUE SILENCIEUSEMENT VIDE ──────────────
     * Elle découpait la table `TYPES_PAR_GENRE` **du composant**. Le port l'a
     * supprimée (le serveur choisit les types désormais), donc les deux
     * `indexOf` rendaient **−1**, `slice(-1, -1)` rendait **la chaîne vide**,
     * et `not.toContain("airport")` passait. **Verte, et ne gardant plus
     * rien** — le défaut D98, dans sa forme la plus pure.
     *
     * Deux remèdes, et il faut les deux : lire la table **là où elle vit
     * maintenant** (le serveur), et **vérifier les bornes du découpage** avant
     * de conclure. *Un `slice` dont on ne vérifie pas les bornes est un
     * `expect` sur du vide.*
     */
    const s = code(TYPES_SERVEUR);
    const debut = s.indexOf("villes: [");
    expect(debut).toBeGreaterThan(0);
    // UNE SEULE ligne, et c'est le point : le premier jet découpait jusqu'à
    // `} as const`, donc il embarquait `adresses`, qui contient légitimement
    // « airport ». *Une borne de découpage trop large ne rend pas une fiche
    // plus sévère, elle la rend fausse.*
    const fin = s.indexOf("\n", debut);
    expect(fin).toBeGreaterThan(debut);
    const villes = s.slice(debut, fin);
    expect(villes).toContain("locality");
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

  /**
   * ⛔ **R72 ④ — CETTE FICHE A CHANGÉ DE SOURCE, ET ELLE Y GAGNE.**
   *
   * Son commentaire disait : *« Les textes du tableau de bord ne vivent pas dans
   * les dictionnaires JSON mais dans `dashboard.copy.ts` »*. C'était vrai, et la
   * migration l'a rendu faux — les 141 ternaires sont devenus 141 messages.
   *
   * Elle lisait donc la SYNTAXE d'un fichier (`isFr`, un `?`, un `:`), et son
   * propre en-tête raconte **deux faux départs** payés pour cela : un repère
   * choisi par sa FORME, deux fois de suite. Lire les dictionnaires supprime la
   * classe entière — *on vérifie ce que le lecteur REÇOIT, pas ce qu'un fichier
   * contient* (même transformation que R68 et que R72 ③ 3B).
   */
  const dico = (langue: "fr" | "en") =>
    JSON.parse(readFileSync(resolve(SITE, `messages/${langue}/dashboard.json`), "utf8")) as
      Record<string, Record<string, string>>;

  it("les deux libellés existent dans les DEUX langues", () => {
    const manquants: string[] = [];
    for (const langue of ["fr", "en"] as const) {
      const page = dico(langue).profilePage;
      // Le balayage doit avoir quelque chose à balayer : une clé déplacée
      // rendrait `page` indéfini et la boucle verte pour rien.
      expect(typeof page).toBe("object");
      for (const cle of [
        "country", "countryPlaceholder", "city", "cityPlaceholder",
        "cityNeedsCountry", "locationHint", "locationClearHint",
      ]) {
        if (typeof page[cle] !== "string" || page[cle].trim() === "") {
          manquants.push(`${langue}/profilePage.${cle}`);
        }
      }
    }
    expect(manquants).toEqual([]);
  });

  it("et l’aide NOMME ce qui est visible, plutôt que de rassurer dans le vide", () => {
    expect(dico("fr").profilePage.locationHint).toMatch(/ville est visible/i);
    expect(dico("en").profilePage.locationHint).toMatch(/city is visible/i);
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
