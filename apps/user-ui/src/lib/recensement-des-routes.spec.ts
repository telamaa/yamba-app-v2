/**
 * recensement-des-routes.spec.ts — toute route est atteignable, ou NOMMÉE (R02.C3, D265)
 * ================================================================================
 * **R02.C3 DEMANDE UN « INVENTAIRE COMPLET ». UN INVENTAIRE RÉDIGÉ EST PÉRIMÉ À
 * LA ROUTE SUIVANTE, EN SILENCE.**
 *
 * C'est le défaut que D252 (champs d'adresse), D253 (écrans) et A224 lot 5
 * (modules purs) ont appris à remplacer par un **recensement exécuté par la
 * CI** : la couverture répond « combien de code tourne » ; un recensement
 * répond **« qu'est-ce que personne ne regarde »**, et c'est la seconde
 * question qui coûte cher.
 *
 * Chaque route du site est donc **atteignable** — par la navigation du tableau
 * de bord ou par un lien du produit — ou **nommée ici avec sa raison**.
 *
 * ── CE QUE LA MESURE A TROUVÉ, ET QUI N'ÉTAIT PAS CE QUI ÉTAIT ÉCRIT ────────
 * R02.C3 cite en exemple « « Voyageurs suivis » = Favoris → Voyageurs ».
 * Mesuré : **le mobile l'a déjà fusionné** (Favoris porte trois segments) et
 * **le site garde trois entrées distinctes**. Ce n'est donc pas un doublon à
 * supprimer, c'est une **divergence entre les deux fronts** — et un arbitrage
 * de produit, pas une correction. *Deux fronts qui divergent ne sont pas
 * forcément deux fronts dont l'un a tort.*
 *
 * Le seul vrai doublon est **du code mort**, et le bloc ③ le prouve.
 *
 * ── LE DÉTECTEUR A ÉTÉ FAUX D'ABORD, ET C'EST DIT ──────────────────────────
 * Sa première version cherchait des `href` littéraux et déclarait
 * `dashboard/following` orpheline — alors que la navigation fabrique ses URL
 * depuis `NAV_GROUPS` (`item.slug ?? item.key`). *Un faux positif dans un
 * balayage coûte autant qu'un trou, parce qu'on finit par l'éteindre* (D110).
 * Il lit donc la CONFIGURATION, pas des chaînes.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const RACINE = resolve(__dirname, "../..");
const APP = join(RACINE, "src/app/[locale]");
const CONFIG = join(RACINE, "src/app/[locale]/dashboard/dashboard.config.ts");
const DOCUMENTS = join(RACINE, "src/lib/legal/documents-legaux.ts");

const lire = (chemin: string): string => readFileSync(chemin, "utf8");

/** Toutes les routes servies, sous la forme que porte l'URL. */
function routes(): string[] {
  const trouvees: string[] = [];
  const pile = [APP];
  while (pile.length > 0) {
    const dossier = pile.pop() as string;
    for (const entree of readdirSync(dossier)) {
      const chemin = join(dossier, entree);
      if (statSync(chemin).isDirectory()) pile.push(chemin);
      else if (entree === "page.tsx") {
        const relatif = dossier.slice(APP.length + 1);
        // Les groupes `(auth)`, `(marketing)` ne sont pas des segments d'URL.
        trouvees.push(
          relatif
            .split("/")
            .filter((s) => !s.startsWith("("))
            .join("/")
        );
      }
    }
  }
  return trouvees.sort();
}

/**
 * Les segments que la navigation du tableau de bord sait atteindre.
 * **Lus dans la configuration**, jamais devinés : `getNavItemPath` rend
 * `item.slug ?? item.key`, et c'est cette règle-là qu'on reproduit.
 */
function segmentsDeLaNavigation(): string[] {
  const source = lire(CONFIG);
  const items = [...source.matchAll(/\{\s*key:\s*"([a-zA-Z-]+)"([\s\S]*?)\}/g)];
  return items.map(([, cle, corps]) => /slug:\s*"([a-z-]+)"/.exec(corps)?.[1] ?? cle);
}

/**
 * Les documents légaux atteints par la table, et non par un `href` littéral.
 *
 * **C'est exactement le faux positif que l'en-tête de ce fichier raconte** : son
 * premier détecteur cherchait des `href` littéraux et déclarait
 * `dashboard/following` orpheline, alors que la navigation FABRIQUE ses URL
 * depuis `NAV_GROUPS`. La leçon écrite était *« il lit donc la CONFIGURATION,
 * pas des chaînes »* — et R41.6 (D342) vient de produire une seconde
 * configuration du même genre : `adresseDuDocument(slug)` construit
 * `/legal/<slug>` depuis `SLUGS_DE_DOCUMENT`.
 *
 * *Une leçon écrite n'est pas une leçon apprise tant qu'elle n'est pas
 * STRUCTURELLE* : le détecteur apprend la seconde source plutôt que d'inscrire
 * trois exceptions — **trois exceptions auraient été fausses**, ces pages étant
 * bel et bien atteignables depuis le tunnel de réservation.
 */
function segmentsDesDocumentsLegaux(): string[] {
  const source = lire(DOCUMENTS);
  const bloc = /SLUGS_DE_DOCUMENT = \[([\s\S]*?)\] as const;/.exec(source)?.[1] ?? "";
  return [...bloc.matchAll(/"([a-z-]+)"/g)].map(([, slug]) => `legal/${slug}`);
}

/**
 * Les routes qu'aucun lien ne désigne, **avec leur raison**. La raison est
 * obligatoire : *une exception sans raison est une omission déguisée*
 * (A224 lot 5).
 */
const NON_ATTEIGNABLES: Record<string, string> = {
  "dashboard/home/preview":
    "Aperçu de développement : sert à ouvrir une section hors de son cadre pour la regarder seule. Aucun lien du produit n'y mène, à dessein.",
  "dashboard/messages/preview":
    "Aperçu de développement, même régime que les quatre autres : on l'ouvre à la main pour travailler la section isolément.",
  "dashboard/notifications/preview":
    "Aperçu de développement, même régime : ouvert à la main, jamais proposé à un membre.",
  "dashboard/finances/preview":
    "Aperçu de développement, même régime : ouvert à la main, jamais proposé à un membre.",
  "dashboard/trips/preview":
    "Aperçu de développement, même régime : ouvert à la main, jamais proposé à un membre.",
  "dev/erreur":
    "Page de diagnostic : elle jette volontairement pour éprouver la frontière d'erreur et la remontée Sentry.",
  "bookings/dev-erreur":
    "Même diagnostic, à l'intérieur du segment des réservations — la frontière d'erreur n'y est pas la même qu'à la racine.",
  share:
    "Cible d'un partage sortant : on y arrive par un lien reçu, jamais depuis une page du produit.",
  "carrier/onboarding/stripe/callback":
    "Adresse de retour de Stripe : on y arrive depuis l'EXTÉRIEUR du produit, à la fin de l'onboarding. Aucun lien interne n'y mène, et il ne doit pas y en avoir.",
  "become/shipper":
    "Page d'atterrissage « devenir Expéditeur », jumelle de become/carrier : destinée à une campagne ou à un lien direct, pas à la navigation interne.",
  "become/carrier":
    "Page d'atterrissage « devenir Voyageur », jumelle de become/shipper : même régime, atteinte par un lien externe ou une campagne.",
  "[...rest]":
    "Attrape-tout de fin de routage : il n'est désigné par rien, c'est sa fonction même.",
};

/* ══ ① Le recensement ════════════════════════════════════════════════════ */

describe("recensement — toute route est atteignable ou nommée", () => {
  it("le recensement a bien recensé quelque chose", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(routes().length).toBeGreaterThanOrEqual(40);
  });

  it("la navigation déclare un nombre plausible de destinations", () => {
    expect(segmentsDeLaNavigation().length).toBeGreaterThanOrEqual(10);
  });

  it("la table des documents légaux est bien lue — contre-mesure du compte", () => {
    // *Un balayage qui ne trouve rien est vert pour la pire des raisons*, et
    // celui-ci rendrait l'autre garde muette sur cinq routes.
    expect(segmentsDesDocumentsLegaux().length).toBeGreaterThanOrEqual(5);
  });

  it("aucune route n’est à la fois orpheline et non nommée", () => {
    const nav = new Set(segmentsDeLaNavigation());
    const documents = new Set(segmentsDesDocumentsLegaux());
    const orphelines = routes().filter((route) => {
      if (NON_ATTEIGNABLES[route] !== undefined) return false;
      // ① une section du tableau de bord, atteinte par la navigation
      const segment = route.startsWith("dashboard/") ? route.slice("dashboard/".length) : null;
      if (segment !== null && nav.has(segment)) return false;
      // ② un document légal, atteint par `adresseDuDocument` depuis la table
      if (documents.has(route)) return false;
      // ③ une route paramétrée : on y arrive depuis une liste, par construction
      if (route.includes("[")) return false;
      // ④ une racine de section (dashboard, search, trips/create…) : citée ailleurs
      return !citeeQuelquePart(route);
    });
    expect(orphelines).toEqual([]);
  });

  it("une raison d’exception est une PHRASE, pas un mot", () => {
    for (const [route, raison] of Object.entries(NON_ATTEIGNABLES)) {
      expect(`${route} → ${raison}`.length).toBeGreaterThan(40);
      expect(raison.length).toBeGreaterThan(40);
    }
  });

  it("une exception qui ne désigne plus aucune route rougit", () => {
    // Sinon elle survit à son objet et devient un mensonge silencieux — le
    // défaut qu'A224 lot 5 a trouvé dans son propre recensement.
    const existantes = new Set(routes());
    const orphelines = Object.keys(NON_ATTEIGNABLES).filter((r) => !existantes.has(r));
    expect(orphelines).toEqual([]);
  });
});

/** Une route citée quelque part dans le code du site (lien, redirection, test). */
function citeeQuelquePart(route: string): boolean {
  const pile = [join(RACINE, "src")];
  const aChercher = `/${route}`;
  while (pile.length > 0) {
    const dossier = pile.pop() as string;
    for (const entree of readdirSync(dossier)) {
      const chemin = join(dossier, entree);
      if (statSync(chemin).isDirectory()) {
        pile.push(chemin);
        continue;
      }
      if (!/\.tsx?$/.test(entree) || entree.endsWith(".spec.ts")) continue;
      if (chemin.includes(join("app", "[locale]", route))) continue;
      if (lire(chemin).includes(aChercher)) return true;
    }
  }
  return false;
}

/* ══ ② Le seul VRAI doublon, et il est mort ══════════════════════════════ */

describe("un concept, une implémentation servie", () => {
  const RENDERER = join(RACINE, "src/components/dashboard/DashboardSectionRenderer.tsx");

  /** Les sections que le rendu dynamique sait peindre. */
  function casDuRenderer(): string[] {
    return [...lire(RENDERER).matchAll(/case\s+"([a-zA-Z]+)":/g)].map((m) => m[1]);
  }

  /** Les sections du tableau de bord qui ont AUSSI une page statique. */
  function pagesStatiques(): string[] {
    return routes()
      .filter((r) => r.startsWith("dashboard/") && !r.includes("["))
      .map((r) => r.slice("dashboard/".length))
      .filter((s) => !s.includes("/"));
  }

  it("le balayage voit les deux côtés", () => {
    expect(casDuRenderer().length).toBeGreaterThanOrEqual(10);
    expect(pagesStatiques().length).toBeGreaterThanOrEqual(4);
  });

  it("AUCUNE section n’a à la fois une page statique et une branche dynamique", () => {
    // **En App Router, un segment STATIQUE l'emporte sur un segment dynamique.**
    // Une section qui a les deux a donc une implémentation que personne ne voit :
    // deux composants pour un concept, dont un mort.
    //
    // Mesuré avant ce lot : `trips` était dans les deux — `/dashboard/trips`
    // rendait `MyTripsList`, et `case "trips": <MyTrips …>` n'était atteignable
    // par aucune URL.
    const statiques = new Set(pagesStatiques());
    const doubles = casDuRenderer().filter((c) => statiques.has(c));
    expect(doubles).toEqual([]);
  });
});
