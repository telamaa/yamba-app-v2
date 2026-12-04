/**
 * revenir.spec.ts — le retour du site retombe quelque part (D193)
 * ===============================================================
 * Le pendant de `apps/mobile/src/lib/un-retour-aboutit.spec.ts`, qui garde la
 * règle du téléphone et VÉRIFIE celle-ci par lecture de texte seulement — *un
 * `import` à travers une frontière de projet Nx est une dépendance de build*
 * (D93). Le comportement se joue donc ici, chez son propriétaire.
 *
 * **Le défaut corrigé** : Next ne tient pas sa propre pile. `router.back()`
 * délègue à l'historique du navigateur, et un membre qui ouvre un lien partagé
 * dans un onglet neuf n'a rien derrière lui — toucher « retour » le fait sortir
 * du site, ou ne fait rien.
 */
import { REPLIS, gesteDeRetour } from "./revenir";

describe("un onglet sans historique part vers le repli", () => {
  it.each([0, 1])("history.length = %s → on va au repli", (longueur) => {
    expect(gesteDeRetour(longueur, "/search")).toEqual({ geste: "aller", vers: "/search" });
  });

  it("un historique existant laisse le retour au navigateur", () => {
    expect(gesteDeRetour(2, "/search")).toEqual({ geste: "revenir" });
    expect(gesteDeRetour(17, "/search")).toEqual({ geste: "revenir" });
  });

  it("au rendu serveur, on ne décide rien", () => {
    /**
     * `undefined` = pas de `window`. Supposer l'absence d'historique y ferait
     * rendre un balisage différent de celui du client — une désynchronisation
     * d'hydratation pour rien.
     */
    expect(gesteDeRetour(undefined, "/search")).toEqual({ geste: "revenir" });
  });

  it("ne rend jamais un geste qui ne fait rien", () => {
    for (const h of [undefined, 0, 1, 2, 50]) {
      const g = gesteDeRetour(h, "/search");
      expect(["revenir", "aller"]).toContain(g.geste);
      if (g.geste === "aller") expect(g.vers.length).toBeGreaterThan(0);
    }
  });
});

describe("les replis sont nommés une fois, et ce sont de vraies routes", () => {
  it("chacun commence par une barre et ne porte pas de préfixe de langue", () => {
    /**
     * Le préfixe est ajouté par le routeur de `@/i18n/navigation`
     * (`localePrefix: "always"`). L'écrire ici le doublerait — `/fr/fr/search`.
     */
    const replis = Object.values(REPLIS);
    expect(replis.length).toBeGreaterThanOrEqual(3);
    for (const r of replis) {
      expect(r.startsWith("/")).toBe(true);
      expect(r).not.toMatch(/^\/(fr|en)\//);
    }
  });
});
