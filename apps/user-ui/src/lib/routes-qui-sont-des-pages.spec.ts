/**
 * routes-qui-sont-des-pages.spec.ts — une route rend une page, ou elle n'existe pas (R32.7, D291)
 * ================================================================================================
 * **CE BALAYAGE AURAIT ROUGI LE 17 JUIN 2026, et il coûte huit lignes.**
 *
 * `app/[locale]/carrier/deals/[dealId]/accepted/page.tsx` faisait **0 octet** —
 * né d'un commit de squelette — et la route répondait **HTTP 500** (*« The
 * default export is not a React Component »*), **pendant six mois**, sans que
 * rien ne le dise.
 *
 * ── POURQUOI LA CI NE L'A PAS VU ────────────────────────────────────────────
 * `Build des fronts (next)` était **vert**. La construction ne valide pas
 * l'export par défaut d'une page **dynamique** : seule une requête le fait.
 *
 * *Un contrôle qui construit ne prouve pas qu'une page s'affiche.*
 *
 * Et aucun lien de l'interface ne menait à cette route, donc aucune recette ne
 * pouvait tomber dessus : *une route sans entrée ne se découvre pas en
 * naviguant, elle se découvre en COMPTANT les routes.*
 *
 * ── CE QUE LA FICHE VISE, ET CE QU'ELLE NE VISE PAS ─────────────────────────
 * Elle vise l'EXISTENCE d'un export par défaut, pas sa nature : vérifier qu'il
 * s'agit bien d'un composant React demanderait un rendu, que le harnais du site
 * ne fait pas (frontière A224). Ce niveau suffit — le seul défaut de cette
 * classe en 55 routes était un fichier **vide**.
 *
 * *Le bon moment pour écrire un balayage est le jour où l'on découvre ce qu'il
 * aurait attrapé.*
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const APP = resolve(__dirname, "..", "app");

/** Les cinq noms que Next traite comme des points d'entrée de route. */
const FICHIERS_DE_ROUTE = [
  "page.tsx",
  "layout.tsx",
  "not-found.tsx",
  "error.tsx",
  "template.tsx",
] as const;

function routes(dossier: string = APP): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) return routes(chemin);
    return (FICHIERS_DE_ROUTE as readonly string[]).includes(entree) ? [chemin] : [];
  });
}

describe("R32.7 — chaque fichier de route exporte quelque chose à rendre", () => {
  const tous = routes();

  it("le balayage a vraiment lu les routes du site", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire raison* (A224 lot 5).
    expect(tous.length).toBeGreaterThanOrEqual(40);
  });

  it("aucun fichier de route n’est vide", () => {
    const vides = tous
      .filter((c) => readFileSync(c, "utf8").trim().length === 0)
      .map((c) => relative(APP, c));
    expect(vides).toEqual([]);
  });

  it("chaque fichier de route porte un `export default`", () => {
    const sans = tous
      .filter((c) => !/export\s+default\s+(async\s+)?(function|class|\w+|\()/.test(readFileSync(c, "utf8")))
      .map((c) => relative(APP, c));
    expect(sans).toEqual([]);
  });

  /**
   * **ET LA ROUTE SUPPRIMÉE NE REVIENT PAS.** `/carrier/deals/[dealId]/accepted`
   * nommait un **ÉTAT** que `DealClient.tsx` choisit déjà par `deal.status`.
   * *Une URL nomme un geste ; un état choisit une vue* (D291) — ses trois
   * voisines (`pickup`, `deliver`, `rate`) nomment des gestes, et restent.
   */
  it("la route qui doublait un état n’existe plus, et ses voisines restent", () => {
    const deal = join(APP, "[locale]", "carrier", "deals", "[dealId]");
    const dossiers = readdirSync(deal).filter((e) => statSync(join(deal, e)).isDirectory());
    expect(dossiers).not.toContain("accepted");
    /**
     * ⛔ **CHAQUE ROUTE DIT POURQUOI ELLE N'EST PAS UN ÉTAT.** La liste nue
     * rougissait dès qu'on ajoutait un voisin légitime — *une garde ancrée sur
     * une liste épingle un instant, pas une propriété* (R78.2 2C). Elle porte
     * donc la RAISON de chacune, et un cinquième dossier devra écrire la sienne.
     */
    const POURQUOI_UNE_ROUTE: Record<string, string> = {
      deliver: "un formulaire d'action (code de livraison, photos) : il a sa propre pile de navigation et son propre retour",
      pickup: "un formulaire d'action (checklist, photos, notes), avec une contrainte de hauteur assumée (D242)",
      rate: "un parcours de notation en plusieurs écrans, qui ne doit pas pouvoir être quitté par accident",
      // R43.4 — le journal MONTRE, il n'offre rien (D219) : il n'y a donc aucun
      // état de deal qui lui corresponde, et la page du Deal garde sa hauteur.
      suivi: "le journal du colis de bout en bout : il MONTRE et n'offre rien (D219), donc aucun statut ne le choisit — et la page du Deal garde sa contrainte de hauteur (D242)",
    };
    expect(dossiers.sort()).toEqual(Object.keys(POURQUOI_UNE_ROUTE).sort());
    for (const raison of Object.values(POURQUOI_UNE_ROUTE)) {
      // *Une exception sans raison est une omission déguisée* (A224 lot 5).
      expect(raison.length).toBeGreaterThan(40);
    }
    // La vue, elle, existe toujours — c'est le statut qui la choisit.
    const client = readFileSync(
      resolve(__dirname, "..", "components", "carrier", "deal", "DealClient.tsx"),
      "utf8"
    );
    expect(client).toContain('deal.status === "ACCEPTED"');
    expect(client).toContain("DealAcceptedDesktop");
  });
});
