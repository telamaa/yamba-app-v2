/**
 * nettoyage-de-session.spec.ts — qu'aucune donnée ne survive au compte, côté site (P0)
 * ====================================================================================
 * Le défaut mesuré : la déconnexion du site faisait
 * `queryClient.setQueryData(["user"], null)` et **rien d'autre** — une clé sur
 * dix-huit, et aucune des dix-huit n'est cloisonnée par utilisateur. Avec un
 * `gcTime` de dix minutes, le compte suivant lisait les trajets, envois,
 * alertes et Voyageurs suivis du précédent.
 *
 * Ces fiches éprouvent la règle depuis le harnais du site, sans monter un seul
 * composant (frontière d'A223/A224 : une règle qu'on veut tester SORT de
 * l'écran).
 */
import {
  CLES_A_OUBLIER,
  CLES_CONSERVEES,
  nettoyerLaSession,
} from "./nettoyage-de-session";

/** Un faux cache : le module n'exige qu'un `clear()`, et c'est délibéré. */
function cacheFactice(options: { jette?: boolean } = {}) {
  let vide = 0;
  return {
    clear: () => {
      if (options.jette) throw new Error("cache récalcitrant");
      vide += 1;
    },
    get fois() {
      return vide;
    },
  };
}

describe("le cache de requêtes est vidé EN ENTIER", () => {
  it("`clear()` est appelé, une fois", () => {
    const cache = cacheFactice();
    const { cacheVide } = nettoyerLaSession(cache);
    expect(cache.fois).toBe(1);
    expect(cacheVide).toBe(true);
  });

  it("un cache qui JETTE n’empêche pas le reste de partir", () => {
    /**
     * Ce serait le pire moment pour abandonner à moitié : les clés de stockage
     * doivent partir même si le cache refuse.
     */
    const cache = cacheFactice({ jette: true });
    const resultat = nettoyerLaSession(cache);
    expect(resultat.cacheVide).toBe(false);
    // Et la fonction ne jette pas : un appelant peut remonter l'échec.
    expect(resultat).toHaveProperty("clesOubliees");
  });

  it("la fonction ne jette JAMAIS", () => {
    expect(() => nettoyerLaSession(cacheFactice({ jette: true }))).not.toThrow();
  });
});

describe("les deux listes sont disjointes, et c’est la décision relisible", () => {
  it("aucune clé conservée ne figure dans les clés effacées", () => {
    /**
     * **La fiche qui protège l'arbitrage.** `CLES_CONSERVEES` n'est pas
     * appliquée par le code — elle est lue ici. Elle existe pour qu'une clé
     * ajoutée aux effacements par distraction (le thème, la langue, le
     * consentement) fasse rougir la CI au lieu de changer l'apparence du
     * visiteur suivant ou de lui reposer une question qu'il avait refusée.
     */
    for (const gardee of CLES_CONSERVEES) {
      expect(CLES_A_OUBLIER as readonly string[]).not.toContain(gardee);
    }
  });

  it("le thème, la langue et le consentement sont NOMMÉS comme conservés", () => {
    // D147 — thème et langue sont des propriétés du NAVIGATEUR, pas de la
    // personne. Le consentement doit survivre aussi : un refus oublié ferait
    // reposer la question, ce qu'un refus interdit.
    expect(CLES_CONSERVEES).toContain("theme");
    expect(CLES_CONSERVEES).toContain("lang");
    expect(CLES_CONSERVEES).toContain("yamba_consent");
  });

  it("les clés effacées portent bien quelque chose de la personne", () => {
    // Un jeton court et une adresse e-mail de parcours, plus le poids du colis
    // (une préférence de recherche, donc de la personne).
    expect(CLES_A_OUBLIER).toContain("pwd_reset_email");
    expect(CLES_A_OUBLIER).toContain("pwd_reset_token");
    expect(CLES_A_OUBLIER).toContain("register_verification_email");
    expect(CLES_A_OUBLIER).toContain("register_verification_token");
    expect(CLES_A_OUBLIER).toContain("yamba.search.weightKg");
  });

  it("aucune clé n’est vide ni dupliquée", () => {
    const vues = new Set(CLES_A_OUBLIER);
    expect(vues.size).toBe(CLES_A_OUBLIER.length);
    for (const cle of CLES_A_OUBLIER) expect(cle.trim().length).toBeGreaterThan(3);
  });
});

describe("hors navigateur, la fonction ne fait rien — et ne jette pas", () => {
  it("le harnais `node` n’a ni localStorage ni sessionStorage", () => {
    /**
     * **C'est aussi le cas réel de la navigation privée**, où l'accès au
     * stockage peut jeter : *un nettoyage qui plante en navigation privée
     * laisse la session à moitié ouverte.* Le harnais node reproduit ce cas
     * sans le simuler.
     */
    const resultat = nettoyerLaSession(cacheFactice());
    expect(resultat.cacheVide).toBe(true);
    expect(resultat.clesOubliees).toEqual([]);
  });
});

describe("le module reste éprouvable sans rien monter", () => {
  it("il n’importe ni React, ni Next, ni TanStack", () => {
    /**
     * A224 — le harnais du site n'exécute aucun composant. Le `QueryClient` est
     * donc pris en PARAMÈTRE, réduit au seul `clear()` dont ce module a besoin :
     * *une règle qui exige tout le type qu'elle reçoit ne peut plus être
     * éprouvée sans lui.*
     */
    const code = require("node:fs").readFileSync(
      require("node:path").join(__dirname, "nettoyage-de-session.ts"),
      "utf8"
    ) as string;
    const sansCommentaires = code
      .replace(/\/\*[\s\S]*?\*\//g, " ")
      .replace(/\/\/.*$/gm, " ");
    expect(sansCommentaires).not.toMatch(/from ["']react["']/);
    expect(sansCommentaires).not.toMatch(/@tanstack/);
    expect(sansCommentaires).not.toMatch(/from ["']next/);
  });
});

describe("les TROIS chemins de sortie du site nettoient", () => {
  const SRC = require("node:path").join(__dirname, "..");
  const lire = (c: string): string =>
    require("node:fs").readFileSync(require("node:path").join(SRC, c), "utf8") as string;
  const sansCommentaires = (code: string): string =>
    code.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/.*$/gm, " ");

  it("① la déconnexion vide le cache ENTIER, pas une clé", () => {
    const code = sansCommentaires(
      lire("components/layout/header/HeaderUserMenuContent.tsx")
    );
    expect(code).toContain("nettoyerLaSession(queryClient)");
    // La ligne d'origine : une clé sur dix-huit.
    expect(code).not.toContain('setQueryData(["user"], null)');
  });

  it("② la connexion nettoie AVANT d’entrer", () => {
    /**
     * Un compte peut remplacer un autre sans déconnexion visible. *Le nettoyage
     * appartient au changement d’identité, pas au geste de déconnexion.*
     */
    const code = sansCommentaires(lire("components/auth/forms/LoginForm.tsx"));
    expect(code).toContain("nettoyerLaSession(queryClient)");
    expect(code.indexOf("nettoyerLaSession(queryClient)")).toBeLessThan(
      code.indexOf('invalidateQueries({ queryKey: ["user"] })')
    );
  });

  it("③ l’EXPIRATION nettoie, et c’est le chemin du rapport", () => {
    /**
     * **Le troisième chemin, celui qu’on oublie.** Le membre a été « déconnecté
     * après une période d’inactivité » : ni la déconnexion ni la connexion
     * n’avaient tourné. La fenêtre « ta session a expiré » s’ouvrait par-dessus
     * un cache intact.
     */
    const code = sansCommentaires(lire("components/providers/SessionExpiredGate.tsx"));
    const bloc = code.slice(code.indexOf("const onExpired"), code.indexOf("addEventListener"));
    expect(bloc.length).toBeGreaterThan(20);
    expect(bloc).toContain("nettoyerLaSession(queryClient)");
  });

  it("et une INVALIDATION n’est jamais prise pour un nettoyage", () => {
    /**
     * `invalidateQueries()` marque périmé et recharge ; elle ne RETIRE rien, donc
     * les données restent lisibles pendant le rechargement. Elle subsiste dans la
     * porte de session — mais après un vrai nettoyage, jamais à sa place.
     */
    const code = sansCommentaires(lire("components/providers/SessionExpiredGate.tsx"));
    expect(code.indexOf("nettoyerLaSession(queryClient)")).toBeLessThan(
      code.lastIndexOf("invalidateQueries()")
    );
  });
});
