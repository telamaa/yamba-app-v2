/**
 * porte-du-compte.spec.ts — l'avatar mène au compte, ici aussi (D149 ter)
 * =======================================================================
 * **Pourquoi cette fiche LIT les sources au lieu de les importer.** Les deux
 * catalogues qu'elle garde — `menu-items.ts` et `dashboard.config.ts` —
 * importent `lucide-react` : les charger ferait entrer un paquet de composants
 * dans un harnais qui tourne en `testEnvironment: "node"` et qui ne rend
 * volontairement aucun React (A224). *Quand un test ne peut pas charger votre
 * code, il vous dit où est la frontière* — et ici on ne déplace pas la
 * frontière, on lit le fichier.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const RACINE = resolve(__dirname, "..");
const lire = (chemin: string) => readFileSync(resolve(RACINE, chemin), "utf8");

const MENU = lire("components/layout/header/menu-items.ts");
const MENU_RENDU = lire("components/layout/header/HeaderUserMenuContent.tsx");
const NAV = lire("app/[locale]/dashboard/dashboard.config.ts");

const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");

describe("l'avatar mène au COMPTE, et pas seulement à l'activité", () => {
  it("le menu porte les trois destinations du compte", () => {
    // Mesuré avant ce lot : ni Paramètres, ni Sécurité, ni Finances. Un membre
    // sur ordinateur ne pouvait pas atteindre les réglages de son compte par le
    // geste qui, sur le téléphone, les ouvre (D149).
    const nu = sansCommentaires(MENU);
    expect(nu).toContain("ACCOUNT_MENU_ITEMS");
    for (const href of ["/dashboard/finances", "/dashboard/settings", "/dashboard/security"]) {
      expect(nu).toContain(href);
    }
  });

  it("et le menu les RÉALISE — un catalogue que personne ne rend ne sert à rien", () => {
    expect(sansCommentaires(MENU_RENDU)).toContain("ACCOUNT_MENU_ITEMS.map");
  });

  it("l'argent est en PREMIER, arbitrage de produit de D149 1B", () => {
    const bloc = MENU.slice(MENU.indexOf("ACCOUNT_MENU_ITEMS"));
    const finances = bloc.indexOf("/dashboard/finances");
    const settings = bloc.indexOf("/dashboard/settings");
    const security = bloc.indexOf("/dashboard/security");
    expect(finances).toBeGreaterThan(-1);
    expect(finances).toBeLessThan(settings);
    expect(settings).toBeLessThan(security);
  });

  it("le libellé de section s'affiche dans les DEUX variantes", () => {
    // Les autres sections ne nomment leur groupe qu'en feuille (`isSheet &&`).
    // Sans nom, ces trois lignes se liraient comme la suite des raccourcis
    // d'activité, juste au-dessus.
    // **ON VISE L'USAGE, PAS LA PREMIÈRE OCCURRENCE.** Un premier jet partait de
    // `indexOf("ACCOUNT_MENU_ITEMS")`, qui tombe sur l'IMPORT en haut du
    // fichier — le découpage ramassait alors l'en-tête et rien d'autre.
    const usage = MENU_RENDU.indexOf("ACCOUNT_MENU_ITEMS.map");
    expect(usage).toBeGreaterThan(-1);
    const bloc = MENU_RENDU.slice(Math.max(0, usage - 400), usage);
    expect(bloc).toContain('renderSectionLabel("myAccount")');
    // …et il n'est PAS conditionné à la variante feuille, contrairement aux autres.
    expect(bloc).not.toMatch(/isSheet && renderSectionLabel\("myAccount"\)/);
  });

  it("« Mon compte » ne nomme plus l'accueil du tableau de bord", () => {
    // Le libellé nommait une chose et en ouvrait une autre (famille de D100) :
    // la CARTE du menu mène déjà au compte (`/dashboard/profile`).
    const nu = sansCommentaires(MENU);
    expect(nu).not.toMatch(/labelKey:\s*"myAccount"/);
    expect(nu).toContain('labelKey: "dashboard", href: "/dashboard/home"');
    expect(sansCommentaires(MENU_RENDU)).toContain('href="/dashboard/profile"');
  });

  it("les raccourcis d'activité RESTENT — ce ne sont pas des doublons", () => {
    // Mesuré : la barre latérale est `hidden md:block` et vit seulement sous
    // `/dashboard`, tandis que ce menu est dans l'en-tête de TOUT le site.
    const nu = sansCommentaires(MENU);
    for (const href of ["/dashboard/shipments", "/dashboard/trips", "/dashboard/favorites"]) {
      expect(nu).toContain(href);
    }
    expect(lire("app/[locale]/dashboard/layout.tsx")).toContain("md:block");
  });
});

describe("aucun groupe de navigation ne compte une seule entrée", () => {
  /** Les groupes relevés dans la source : `labelKey: "x"` suivi de ses `key:`. */
  function groupes(): { nom: string; entrees: number }[] {
    const bloc = NAV.slice(NAV.indexOf("export const NAV_GROUPS"), NAV.indexOf("const SEGMENT_ALIASES"));
    const parts = bloc.split(/labelKey:\s*"([a-zA-Z]+)",\s*\n\s*items:/).slice(1);
    const releve: { nom: string; entrees: number }[] = [];
    for (let i = 0; i < parts.length; i += 2) {
      releve.push({ nom: parts[i], entrees: (parts[i + 1].match(/key:\s*"/g) ?? []).length });
    }
    return releve;
  }

  it("le relevé trouve bien les groupes — sinon il a visé à côté", () => {
    // D199 — quatre depuis que « Compte » a fusionné dans « Réglages ».
    expect(groupes().length).toBeGreaterThanOrEqual(4);
  });

  it.each(groupes().map((g) => [g.nom, g.entrees]))("« %s » en compte %i, donc au moins 2", (_nom, n) => {
    // *Un groupe d'un n'est pas un groupe, c'est un libellé qui coûte une ligne.*
    expect(n as number).toBeGreaterThanOrEqual(2);
  });

  it("le groupe qui porte « Devenir Voyageur » en garde deux une fois masqué", () => {
    /**
     * **D199 — cette garde a changé de NATURE, pas de chiffre.**
     *
     * Elle nommait « Compte », qui n'existe plus : privé de « Finances » et
     * « Versements » partis rejoindre « Suivi », il tombait à Profil +
     * Devenir Voyageur, et la barre masque `yamber` dès que le membre est
     * Voyageur — donc UNE entrée pour tous les Voyageurs, exactement le défaut
     * que D149 ter avait corrigé. Il a donc fusionné dans « Réglages ».
     *
     * Ce que la garde protégeait n'était pas le groupe, c'était la RÈGLE :
     * **aucun groupe ne tombe à une entrée une fois les masquages
     * appliqués.** Elle vise maintenant le groupe qui PORTE `yamber`, quel
     * que soit son nom — ce qui la rend indépendante du prochain
     * réarrangement. *Quand une fiche a tort, on change sa nature* (D110).
     */
    const bloc = NAV.slice(NAV.indexOf("export const NAV_GROUPS"), NAV.indexOf("const SEGMENT_ALIASES"));
    const parts = bloc.split(/labelKey:\s*"([a-zA-Z]+)",\s*\n\s*items:/).slice(1);
    let porteur: { nom: string; entrees: number } | null = null;
    for (let i = 0; i < parts.length; i += 2) {
      if (/key:\s*"yamber"/.test(parts[i + 1])) {
        porteur = { nom: parts[i], entrees: (parts[i + 1].match(/key:\s*"/g) ?? []).length };
      }
    }
    // Un balayage qui ne trouve rien est vert pour la pire des raisons.
    expect(porteur).not.toBeNull();
    // Au moins TROIS, pour qu'il en reste deux une fois `yamber` masqué.
    expect(porteur?.entrees).toBeGreaterThanOrEqual(3);
    expect(lire("components/dashboard/desktop/DashboardSidebar.tsx")).toContain("isCarrier");
  });

  it("l’argent a rejoint le SUIVI, et il y est après les trois destinations", () => {
    /**
     * *« Réglages » est l'endroit où l'on CONFIGURE, « Suivi » celui où l'on
     * regarde ce qui se passe* — et l'argent est la troisième question, après
     * « qu'est-ce qui m'attend » et « où sont mes affaires ».
     */
    const activite = NAV.slice(NAV.indexOf('labelKey: "activity"'), NAV.indexOf('labelKey: "communication"'));
    for (const cle of ["finances", "payouts"]) {
      expect(activite).toContain(`key: "${cle}"`);
    }
    expect(activite.indexOf('key: "shipments"')).toBeLessThan(activite.indexOf('key: "finances"'));
    expect(activite.indexOf('key: "finances"')).toBeLessThan(activite.indexOf('key: "payouts"'));
  });

  it("et le libellé du groupe disparu ne traîne plus dans les dictionnaires", () => {
    /**
     * `groups.account` est une clé CALCULÉE (`t(\`groups.${group.labelKey}\`)`) :
     * ni `tsc` ni le miroir FR/EN ne la voient. Une entrée qui survit à son
     * groupe est une chaîne que plus rien n'affiche — et D190 en a supprimé
     * cinquante-six d'un coup pour cette raison.
     */
    for (const langue of ["fr", "en"]) {
      const d = JSON.parse(lire(`../messages/${langue}/dashboard.json`)) as {
        groups: Record<string, string>;
      };
      expect(d.groups.account).toBeUndefined();
      // Et les quatre qui restent sont bien ceux de la configuration.
      expect(Object.keys(d.groups).sort()).toEqual(
        ["activity", "communication", "lists", "settingsGroup"].sort()
      );
    }
  });
});

describe("les trois souhaits permanents sont dans le MÊME groupe", () => {
  it("favoris, alertes de route et Voyageurs suivis se rejoignent", () => {
    // Un favori, une alerte de route et un Voyageur suivi sont la même chose
    // pour le membre : *ce que j'attends sans rien faire.* Le téléphone l'avait
    // déjà compris (les trois segments de l'onglet Favoris, D46).
    const bloc = NAV.slice(NAV.indexOf('labelKey: "lists"'));
    const groupe = bloc.slice(0, bloc.indexOf("labelKey: \"account\""));
    for (const cle of ["favorites", "savedRoutes", "following"]) {
      expect(groupe).toContain(`key: "${cle}"`);
    }
  });

  it("et « favorites » a quitté le groupe Activité", () => {
    const activite = NAV.slice(NAV.indexOf('labelKey: "activity"'), NAV.indexOf('labelKey: "communication"'));
    expect(activite).not.toContain('key: "favorites"');
  });
});

describe("les deux segments dépréciés ne sont plus des sections vivantes", () => {
  it("ils sortent de l'union `SectionKey`", () => {
    // *Un segment déprécié typé comme une section vivante est une invitation à
    // le réutiliser.*
    const union = NAV.slice(NAV.indexOf("export type SectionKey"), NAV.indexOf("export type NavGroup"));
    expect(sansCommentaires(union)).not.toMatch(/\|\s*"payments"/);
    expect(sansCommentaires(union)).not.toMatch(/\|\s*"wallet"/);
  });

  it("mais les ALIAS d'URL restent — la compatibilité ascendante n'est pas du code mort", () => {
    // `BecomeYamber` pointe encore sur `/dashboard/wallet` : retirer l'alias
    // enverrait ce lien sur l'accueil, en silence.
    expect(NAV).toContain('payments: "finances"');
    expect(NAV).toContain('wallet: "finances"');
  });

  it("et le `switch` du renderer ne les attend plus", () => {
    // *Un garde posé après la conversion garde contre un type qui n'existe
    // plus* : `resolveSectionKey` les résout à la frontière de l'URL.
    const renderer = sansCommentaires(lire("components/dashboard/DashboardSectionRenderer.tsx"));
    expect(renderer).not.toContain('case "payments"');
    expect(renderer).not.toContain('case "wallet"');
  });
});
