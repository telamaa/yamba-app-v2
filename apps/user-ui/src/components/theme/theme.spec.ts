/**
 * theme.spec.ts — le site n'a plus d'éclair, et plus de défaut inventé (D147)
 * ===========================================================================
 * Trois choses, et la troisième est la seule qui prouve l'absence d'éclair.
 *
 * ① **LE DÉFAUT NE MENT PLUS.** Le site posait `DEFAULT_THEME = "light"` : un
 *    visiteur dont l'appareil annonçait le sombre recevait le clair, et rien ne
 *    le signalait. *Un réglage absent se lit comme un choix alors que personne
 *    ne l'a fait* (D100). La fiche épingle que la valeur vient du CONTRAT
 *    partagé et non d'un littéral local — sans quoi les deux pourraient
 *    redivergeer, Prisma d'un côté et le navigateur de l'autre.
 *
 * ② **L'ARBITRAGE EST CELUI DU CONTRAT.** `localStorage` d'abord (l'appareil
 *    gagne), l'amorce du compte ensuite, le défaut enfin — D147 1A, la MÊME
 *    fonction que le mobile.
 *
 * ③ **LE SCRIPT ANTI-FLASH EST EXÉCUTÉ, PAS RELU.** C'est la seule façon de
 *    prouver ce que l'utilisateur a demandé — « aucun flash de mauvais thème au
 *    chargement ». Un éclair survient exactement quand le script applique une
 *    classe DIFFÉRENTE de celle que React posera ensuite. La fiche exécute donc
 *    la chaîne émise avec des bouchons de `localStorage`, `matchMedia` et
 *    `document`, puis compare la classe obtenue à ce que `themeRetenu` aurait
 *    décidé — **pour les dix-huit combinaisons**, plus le cas où le stockage
 *    lève.
 *
 *    *Relire un script ne dit rien de ce qu'il fait* — c'est la leçon que ce
 *    dépôt a payée sur `transparent` + `pageSheet`, où un `grep` avait trouvé le
 *    mot et conclu à tort.
 */
import { DEFAULT_THEME_PREFERENCE, THEME_PREFERENCES } from "@packages/api-contracts/theme";

import {
  DEFAULT_THEME,
  ORDRE_DAFFICHAGE,
  THEMES,
  THEME_COOKIE,
  THEME_STORAGE_KEY,
  estUnTheme,
  themeInitScript,
  themeRetenu,
  type Theme,
} from "./theme";

describe("① le défaut vient du contrat, et c’est « system »", () => {
  it("le site ne force plus le clair", () => {
    expect(DEFAULT_THEME).toBe("system");
  });

  it("… et la valeur est CELLE du contrat partagé, pas un littéral recopié", () => {
    // Si quelqu'un réintroduit un littéral local, les deux peuvent divergeer :
    // Prisma créerait des comptes en « system » et le navigateur lirait autre chose.
    expect(DEFAULT_THEME).toBe(DEFAULT_THEME_PREFERENCE);
    expect(THEMES).toBe(THEME_PREFERENCES);
  });

  it("l’ordre d’AFFICHAGE est distinct de l’ensemble VALIDE, et couvre la même liste", () => {
    // Deux rôles, deux constantes : l'écran décide de son ordre, le contrat de l'ensemble.
    expect([...ORDRE_DAFFICHAGE].sort()).toEqual([...THEMES].sort());
    expect(ORDRE_DAFFICHAGE[0]).toBe(DEFAULT_THEME);
  });

  it("le nom du cookie est préfixé par le produit — un domaine porte d’autres cookies", () => {
    expect(THEME_COOKIE).toMatch(/^yamba_/);
  });

  it("estUnTheme est un garde STRICT : il ne normalise pas", () => {
    expect(estUnTheme("system")).toBe(true);
    expect(estUnTheme("Light")).toBe(false);
    expect(estUnTheme("auto")).toBe(false); // le mot de React Native, pas le nôtre
    expect(estUnTheme(undefined)).toBe(false);
    expect(estUnTheme(null)).toBe(false);
  });
});

describe("② l’arbitrage : l’appareil gagne, le compte amorce", () => {
  it("le navigateur l’emporte sur le compte", () => {
    expect(themeRetenu("light", "dark")).toBe("light");
  });

  it("« system » mémorisé localement RÉSISTE à la valeur du compte", () => {
    expect(themeRetenu("system", "dark")).toBe("system");
  });

  it("sans rien en local, le compte amorce", () => {
    expect(themeRetenu(null, "dark")).toBe("dark");
  });

  it.each([[null], [undefined], [""], ["Light"], ["auto"], [42]])(
    "une valeur illisible (%p) est ignorée des deux côtés",
    (sale) => {
      expect(themeRetenu(sale, null)).toBe("system");
      expect(themeRetenu(null, sale)).toBe("system");
    }
  );
});

/* ── ③ le script anti-flash, EXÉCUTÉ ──────────────────────────────────────── */

type Resultat = { classe: string; colorScheme: string };

/**
 * Exécute la chaîne émise dans un environnement bouché. On ne simule que ce que
 * le script touche réellement — c'est précisément pourquoi il doit rester
 * autonome : la liste des bouchons EST son contrat avec le navigateur.
 */
function executer(
  script: string,
  { stocke, systemeSombre, stockageLeve = false }: { stocke: string | null; systemeSombre: boolean; stockageLeve?: boolean }
): Resultat {
  const classes = new Set<string>(["une-classe-deja-la"]);
  const style: Record<string, string> = {};
  const contexte = {
    localStorage: {
      getItem: (cle: string) => {
        if (stockageLeve) throw new Error("navigation privée");
        return cle === THEME_STORAGE_KEY ? stocke : null;
      },
    },
    matchMedia: (requete: string) => ({ matches: requete.includes("dark") && systemeSombre }),
    document: {
      documentElement: {
        classList: {
          remove: (...noms: string[]) => noms.forEach((n) => classes.delete(n)),
          add: (nom: string) => classes.add(nom),
        },
        style,
      },
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function("localStorage", "matchMedia", "document", script)(
    contexte.localStorage,
    contexte.matchMedia,
    contexte.document
  );
  const posee = [...classes].find((c) => c === "light" || c === "dark") ?? "";
  return { classe: posee, colorScheme: style.colorScheme ?? "" };
}

/** Ce que React posera : la même résolution, plus le repli système. */
function attendu(stocke: string | null, amorce: string | null, systemeSombre: boolean): string {
  const retenu: Theme = themeRetenu(stocke, amorce);
  return retenu === "system" ? (systemeSombre ? "dark" : "light") : retenu;
}

const VALEURS: (string | null)[] = [null, "light", "dark", "system"];

describe("③ le script anti-flash applique EXACTEMENT ce que React appliquera", () => {
  it("il reste autonome : la chaîne émise ne référence aucun identifiant du module", () => {
    const script = themeInitScript("dark");
    for (const interdit of ["DEFAULT_THEME", "THEME_STORAGE_KEY", "import", "require", "choisirLeTheme"]) {
      expect(script).not.toContain(interdit);
    }
    // La clé et l'amorce y sont INTERPOLÉES, pas référencées.
    expect(script).toContain('"theme"');
    expect(script).toContain('"dark"');
  });

  const combinaisons: [string | null, string | null, boolean][] = [];
  for (const stocke of VALEURS) {
    for (const amorce of VALEURS) {
      for (const sombre of [false, true]) combinaisons.push([stocke, amorce, sombre]);
    }
  }

  it("le balayage couvre bien les combinaisons — un balayage vide est vert pour la pire raison", () => {
    expect(combinaisons.length).toBe(32);
  });

  it.each(combinaisons)(
    "stocké=%p amorce=%p systèmeSombre=%p → la même classe que React",
    (stocke, amorce, sombre) => {
      const r = executer(themeInitScript(amorce), { stocke, systemeSombre: sombre });
      expect(r.classe).toBe(attendu(stocke, amorce, sombre));
    }
  );

  it("`color-scheme` est posé avec la classe — sinon les ascenseurs et les formulaires natifs restent clairs", () => {
    const r = executer(themeInitScript("dark"), { stocke: null, systemeSombre: false });
    expect(r.classe).toBe("dark");
    expect(r.colorScheme).toBe("dark");
  });

  it("il RETIRE l’autre classe au lieu d’empiler — deux classes et Tailwind choisit au hasard", () => {
    const script = themeInitScript(null);
    expect(script).toContain('c.remove("light","dark")');
  });

  /**
   * Le cas qui donne tout son sens à l'amorce : stockage indisponible (navigation
   * privée, cookies bloqués). *Le compte sait encore quelque chose quand l'appareil
   * ne sait plus rien.*
   */
  it("un `localStorage` qui LÈVE laisse l’amorce décider, sans planter la page", () => {
    const r = executer(themeInitScript("dark"), { stocke: "light", systemeSombre: false, stockageLeve: true });
    expect(r.classe).toBe("dark");
  });

  it("… et sans amorce ni stockage, il suit l’appareil", () => {
    expect(executer(themeInitScript(null), { stocke: null, systemeSombre: true, stockageLeve: true }).classe).toBe("dark");
    expect(executer(themeInitScript(null), { stocke: null, systemeSombre: false, stockageLeve: true }).classe).toBe("light");
  });

  it("une amorce illisible ne traverse pas : elle retombe sur le défaut", () => {
    const script = themeInitScript("sombre");
    expect(script).toContain('"system"');
    expect(script).not.toContain('"sombre"');
  });
});
