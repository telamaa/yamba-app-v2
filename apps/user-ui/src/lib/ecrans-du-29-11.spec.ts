import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * D130 — ce que le regard a trouvé le 29/11, et que 34 fiches vertes n'ont pas vu.
 *
 * Trois défauts d'écran, trois régimes différents :
 *   ① les filtres qui décrochent — une GÉOMÉTRIE (mesurée dans le DOM : 212 px
 *     de course pour 447 px de scroll) ;
 *   ② le séparateur orphelin — une RÈGLE déjà écrite (RG-D127-3), appliquée
 *     ailleurs mais pas ici ;
 *   ③ « 5 Mo max » en anglais — un NOMBRE et son unité, qui s'écrivent dans la
 *     langue du lecteur (D108).
 *
 * Aucun n'était atteignable autrement qu'en REGARDANT, et aucun ne se garde
 * autrement qu'en lisant le composant : ce sont des règles de rendu, et le
 * harnais du site ne rend pas de React (A224, frontière assumée).
 */
const RACINE = join(__dirname, "../../../..");
const lire = (chemin: string) => readFileSync(join(RACINE, chemin), "utf-8");

describe("D130 ① — le panneau de filtres a de quoi coller", () => {
  const vue = () => lire("apps/user-ui/src/components/search/SearchResultsView.tsx");

  it("la hauteur du panneau tient compte de ce qui SUIT la grille", () => {
    // Le correctif qui ne marche pas : agrandir le conteneur. Chaque pixel
    // ajouté à la grille ajoute un pixel de défilement — mesuré inerte avant
    // d'être remplacé. Ce qui règle le décrochage, c'est la HAUTEUR du
    // panneau : fenêtre moins son collage moins ce qui suit la grille.
    const code = vue();
    expect(code).toContain("ESPACE_SOUS_LA_GRILLE");
    expect(code).toContain("maxHeight: `calc(100vh - ${SIDEBAR_TOP + ESPACE_SOUS_LA_GRILLE}px - 24px)`");
    // VÉRIFIÉ DANS LE DOM le 29/11, à 900 px et à 790 px de haut : le panneau
    // reste à 190 px du haut jusqu'au bas de la page (il finissait à 102 px,
    // derrière la barre de recherche fixe).
  });

  it("et la grille garde un plancher, pour une page à zéro résultat", () => {
    // Sans résultats, la colonne de droite est plus courte que le panneau :
    // la course serait négative et le panneau partirait immédiatement.
    expect(vue()).toContain("minHeight: `calc(100vh - ${SIDEBAR_TOP}px)`");
  });

  it("et la hauteur minimale se déduit du MÊME nombre que le collage", () => {
    // Deux littéraux divergeraient (D110). `SIDEBAR_TOP` est calculé depuis la
    // hauteur d'en-tête partagée, pas recopié.
    const code = vue();
    expect(code).toContain("const SIDEBAR_TOP = HEADER_HEIGHT + SEARCH_BAR_FIXED_HEIGHT");
    expect(code).toContain("HAUTEUR_D_EN_TETE");
    expect(code).toContain("top: SIDEBAR_TOP");
  });

  it("l'alignement qui rend le collage possible est toujours là", () => {
    // `items-start` est indispensable : un élément de grille étiré occupe
    // toute la rangée et n'a plus rien à parcourir.
    expect(vue()).toContain("md:items-start");
  });
});

describe("D130 ② et ③ — la ligne d'un document", () => {
  const composant = () =>
    lire("apps/user-ui/src/components/trips/create/TripDocumentsManager.tsx");

  it("le point médian ne s'affiche qu'avec sa valeur", () => {
    // « · Rejeté » — RG-D127-3, troisième occurrence dans ce dépôt.
    const code = composant();
    expect(code).toContain("taille.length > 0");
    expect(code).not.toMatch(/<span>\{formatSize\(doc\.sizeBytes\)\}<\/span>\s*\n\s*<span>·<\/span>/);
  });

  it("le plafond de taille n'a qu'un domicile, et il se traduit", () => {
    const code = composant();
    expect(code).toContain("MAX_SIZE_MB");
    expect(code).toContain('t("detail.documentsHint"');
    // Le nombre et son unité ne sont plus écrits en dur dans le composant.
    expect(code).not.toContain("5 Mo max");
    expect(code).not.toContain("5 MB max");
  });

  it("les deux dictionnaires répondent, chacun dans son unité", () => {
    const fr = JSON.parse(lire("apps/user-ui/messages/fr/myTrips.json")) as { detail: Record<string, string> };
    const en = JSON.parse(lire("apps/user-ui/messages/en/myTrips.json")) as { detail: Record<string, string> };
    expect(fr.detail.documentsHint).toContain("Mo");
    expect(en.detail.documentsHint).toContain("MB");
    // Le nombre est un PARAMÈTRE : il vient du plafond réel, pas du texte.
    for (const texte of [fr.detail.documentsHint, en.detail.documentsHint]) {
      expect(texte).toContain("{max, number}");
      expect(texte).not.toMatch(/\b5\b/);
    }
  });

  it("le statut d'un billet vient du dictionnaire, pas d'un ternaire de langue", () => {
    // D129 3A : il n'en reste qu'un domicile. Les NEUF autres ternaires de
    // langue du composant sont une dette NOMMÉE — comptée ici pour qu'elle ne
    // grossisse pas. Mesurée : 12 avant D129, 3 retirés par D129 3A, et la
    // chaîne corrigée par D130 1D n'en était pas un (c'était du français en dur).
    const code = composant();
    expect(code).toContain("detail.ticketStatus.${status}");
    const ternaires = (code.match(/isFr \?/g) ?? []).length;
    expect(ternaires).toBeLessThanOrEqual(9);
  });
});
