/**
 * retrait-annulable.spec.ts — la fenêtre d'annulation, éprouvée côté SITE (P1)
 * ============================================================================
 * Le module est dupliqué octet pour octet avec le téléphone, et une fiche du
 * téléphone vérifie cette égalité. **Celle-ci existe quand même**, pour la
 * raison que le CLAUDE.md de ce dépôt énonce : une comparaison octet pour octet
 * garde l'ÉGALITÉ de deux fichiers, jamais le COMPORTEMENT d'une règle — *une
 * règle fausse des deux côtés reste verte.*
 *
 * Cinquième fichier pur dupliqué, après `pricing-example.ts` (D99),
 * `search-facets.ts` (D100), `parcel-weight.ts` (D101) et
 * `etat-de-versement.ts` (D168 lot 1b).
 */
import {
  BORNE_MATERIAL_MAX_MS,
  BORNE_MATERIAL_MIN_MS,
  DUREE_DE_SORTIE_MS,
  FENETRE_DANNULATION_MS,
  bandeauEncoreVisible,
  gesteDeRetrait,
  retraitDefinitif,
} from "./retrait-annulable";

describe("la fenêtre d'annulation", () => {
  it("tient dans les bornes techniques de Material", () => {
    /**
     * Vérifié dans la doc le 04/12/2026 : le délai d'une `Snackbar` Android doit
     * valoir entre 4 000 et 10 000 ms, ou `-1` pour être désactivé. Le site
     * passe cette durée à `sonner`, qui ne l'impose pas — mais les deux
     * produits n'ont pas deux fenêtres, donc la contrainte la plus stricte
     * gagne.
     */
    expect(FENETRE_DANNULATION_MS).toBeGreaterThanOrEqual(BORNE_MATERIAL_MIN_MS);
    expect(FENETRE_DANNULATION_MS).toBeLessThanOrEqual(BORNE_MATERIAL_MAX_MS);
  });

  it("se place au HAUT de la fourchette, et c'est l'arbitrage", () => {
    /**
     * Material dit qu'une snackbar PORTEUSE D'UNE ACTION doit rester jusqu'à ce
     * que l'utilisateur agisse ; le créneau 4-10 s vaut pour celles sans action.
     * On la fait expirer quand même — *l'annulation n'est pas le seul chemin de
     * retour* — donc on honore l'esprit de la règle en prenant le haut de la
     * fourchette.
     */
    expect(FENETRE_DANNULATION_MS).toBeGreaterThan(
      (BORNE_MATERIAL_MIN_MS + BORNE_MATERIAL_MAX_MS) / 2
    );
  });

  it("laisse le temps de lire avant de se refermer", () => {
    // Une fenêtre plus courte que la sortie de l'élément ferait disparaître le
    // toast avant la ligne qu'il commente.
    expect(FENETRE_DANNULATION_MS).toBeGreaterThan(DUREE_DE_SORTIE_MS * 10);
  });
});

describe("les deux prédicats de temps", () => {
  const T0 = 2_000_000;

  it("ouvrent sur le coup, et ferment PILE à l'échéance", () => {
    expect(bandeauEncoreVisible(T0, T0)).toBe(true);
    expect(bandeauEncoreVisible(T0, T0 + FENETRE_DANNULATION_MS - 1)).toBe(true);
    expect(bandeauEncoreVisible(T0, T0 + FENETRE_DANNULATION_MS)).toBe(false);
  });

  it("résistent à une horloge qui recule", () => {
    // Changement d'heure, horloge corrigée par le réseau : une fenêtre fermée
    // ne doit pas se rouvrir.
    expect(bandeauEncoreVisible(T0, T0 - 1)).toBe(false);
  });

  it("`retraitDefinitif` n'est PAS la négation de `bandeauEncoreVisible`", () => {
    /**
     * **Le piège est dans la négation.** Avant l'ouverture, le bandeau n'est pas
     * visible — et le retrait n'est pas définitif pour autant : son horloge n'a
     * pas commencé. Un `!bandeauEncoreVisible(...)` figerait un retrait qui
     * pouvait encore s'annuler.
     */
    expect(bandeauEncoreVisible(T0, T0 - 1)).toBe(false);
    expect(retraitDefinitif(T0, T0 - 1)).toBe(false);
  });
});

describe("« Réduire les animations » retire le mouvement, pas l'information", () => {
  it("le réglage actif, inactif et INCONNU donnent tous une décision", () => {
    expect(gesteDeRetrait(true)).toEqual({ anime: false, dureeMs: 0 });
    expect(gesteDeRetrait(false)).toEqual({ anime: true, dureeMs: DUREE_DE_SORTIE_MS });
    // `null` = « on ne sait pas encore » : on n'anime pas. Dans le doute,
    // l'option qui reste juste si la réponse est l'inverse (D152).
    expect(gesteDeRetrait(null)).toEqual({ anime: false, dureeMs: 0 });
  });

  it("et aucun des trois ne permet de GARDER l'élément", () => {
    // « Réduire les animations » n'est pas « ne rien montrer ». La décision ne
    // porte que sur le mouvement et sa durée — rien d'autre.
    for (const reglage of [true, false, null]) {
      expect(Object.keys(gesteDeRetrait(reglage)).sort()).toEqual(["anime", "dureeMs"]);
    }
  });
});
