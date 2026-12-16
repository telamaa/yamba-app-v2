/**
 * web-hyd.spec.ts — cahier 01-WEB, chapitre « L'hydratation ne se casse pas en silence » (R60)
 * =============================================================================================
 * **Quatre fiches (WEB-HYD-1 à WEB-HYD-4), et elles gardent un DÉTECTEUR, pas un affichage.**
 *
 * ── CE QUI LES A FAIT ÉCRIRE ────────────────────────────────────────────────────────────────
 * Neuvième retour de la recette du 15/12 : *« un `<script>` dans `layout.tsx` »*, avec
 * l'avertissement React 19 « Encountered a script tag while rendering React component ».
 *
 * Mesuré le 16/12 (R60) : cet avertissement **n'existe que dans le build de DÉVELOPPEMENT** de
 * React, donc il ne peut atteindre aucun membre ; il **ne se reproduisait sur aucune** des huit
 * pages essayées ; et l'échappatoire officielle de React (`isScriptDataBlock`) **ne s'applique
 * pas** à un script qui doit s'exécuter. Le script est rendu par un composant SERVEUR, premier
 * enfant du `<body>` : son HTML est adopté à l'hydratation, React ne le crée jamais.
 *
 * **Il ne réapparaît donc que si l'hydratation est ABANDONNÉE.** *Un avertissement qui ne se
 * déclenche que lorsqu'autre chose est cassé n'est pas du bruit : c'est une alarme.*
 *
 * ── ⚠️ LA LIMITE DE CE CHAPITRE, ÉCRITE PLUTÔT QUE DÉCOUVERTE ───────────────────────────────
 * **Ce harnais n'est PAS un contrôle de CI**, et ce dépôt l'a mesuré : une dérive y est restée
 * invisible **dix-sept jours** (le titre de l'inscription, 28/11), et un `next build` cassé **une
 * semaine** (D122). Ces fiches ne protègent donc rien tant que personne ne les joue — elles
 * disent ce qu'il faut regarder, le jour où on regarde.
 *
 * Ce qui, lui, est joué par la CI : `apps/user-ui/src/lib/anti-flash-du-theme.spec.ts`, qui garde
 * la PLACE du script (serveur, premier enfant du `<body>`, un seul rendu). *On garde ce qui se
 * garde sans faux positif dans la CI, et on met dans le navigateur ce que seul le navigateur peut
 * voir.*
 *
 * ── ET ELLES N'EXIGENT PAS UNE CONSOLE MUETTE ───────────────────────────────────────────────
 * Un 401 sur `/auth/me` chez un visiteur anonyme est le fonctionnement NORMAL de l'intercepteur ;
 * un 404 d'actif peut venir d'un seed incomplet. Viser « zéro message » rendrait ces fiches
 * rouges pour des raisons qui ne les regardent pas, et *une fiche qu'on finit par désactiver ne
 * garde plus rien.* Elles visent donc **la famille d'avertissements de l'hydratation**, et elle
 * seule.
 */
import { test, expect, type Navigateur } from "../fixtures/yamba";

/**
 * La famille visée. `script tag` est le symptôme signalé en recette ; les trois autres sont les
 * formulations que React 19 emploie pour un écart d'hydratation, et c'est **la cause** — on
 * attrape le symptôme ET la cause, parce que l'un peut apparaître sans l'autre.
 */
const SIGNES = [
  /Encountered a script tag/i,
  /hydrat(ion|ing|ed)/i,
  /did not match/i,
  /server rendered HTML/i,
];

/** Les messages de console et exceptions qui appartiennent à la famille de l'hydratation. */
function ecouterLHydratation(page: Navigateur["page"]): () => string[] {
  const vus: string[] = [];
  const noter = (texte: string) => {
    if (SIGNES.some((signe) => signe.test(texte)) && !vus.includes(texte)) vus.push(texte);
  };
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") noter(m.text());
  });
  page.on("pageerror", (e) => noter(e.message));
  return () => vus;
}

/**
 * Ce qui, dans le `<body>`, PEINT quelque chose avant le script anti-flash.
 *
 * ⚠️ **LE PREMIER JET DEMANDAIT « le script est le premier enfant du `<body>` » ET ROUGISSAIT
 * SUR DU CODE JUSTE.** React émet avant lui son propre marqueur de frontière —
 * `<div hidden><!--$--><!--/$--></div>` —, vide, masqué, qui ne peint rien.
 *
 * *On vise un usage, jamais une orthographe* : ce qui compte n'est pas le RANG du script, c'est
 * qu'**aucun pixel ne soit peint avant lui**. La fonction rend donc la liste de ce qui le
 * précède **et qui a une surface ou du texte** — et c'est cette liste qui doit être vide.
 */
async function peintAvantLeScript(page: Navigateur["page"]): Promise<string[]> {
  return page.evaluate(() => {
    const enfants = [...document.body.children];
    const rang = enfants.findIndex((e) => e.tagName.toLowerCase() === "script");
    if (rang === -1) return ["AUCUN SCRIPT DANS LE BODY"];
    return enfants.slice(0, rang).flatMap((e) => {
      const invisible = (e as HTMLElement).hidden || getComputedStyle(e).display === "none";
      const vide = (e.textContent ?? "").trim() === "" && e.getClientRects().length === 0;
      return invisible || vide ? [] : [`${e.tagName.toLowerCase()}${e.className ? "." + e.className : ""}`];
    });
  });
}

test.describe("L'hydratation ne se casse pas en silence (R60)", () => {
  /**
   * WEB-HYD-1 — **le cas le plus simple, et celui où le retour a été signalé** : l'accueil
   * anonyme, dans les deux langues.
   */
  test("WEB-HYD-1 — l'accueil, FR et EN, n'avertit pas sur l'hydratation", async ({
    navigateurVisiteur,
  }) => {
    for (const chemin of ["/fr", "/en"]) {
      const { page } = await navigateurVisiteur();
      const lire = ecouterLHydratation(page);
      await page.goto(chemin, { waitUntil: "networkidle" });
      await page.waitForTimeout(1200);
      expect(lire(), `page ${chemin}`).toEqual([]);
    }
  });

  /**
   * WEB-HYD-2 — **rien n'est PEINT avant le script anti-flash, dans le navigateur.**
   *
   * La fiche de CI garde ce que le FICHIER écrit ; celle-ci garde ce que le navigateur
   * REÇOIT. *Un gabarit juste et un rendu faux sont deux choses différentes* — un bandeau
   * injecté par un fournisseur, un `<Suspense>` qui remonte, et l'ordre change sans qu'une
   * ligne de `layout.tsx` ait bougé.
   *
   * L'ordre est la fonction même de ce script : il règle la classe du thème **avant** le
   * premier pixel. Le repousser ramène le clignotement, sans aucune erreur ni test rouge.
   *
   * ⚠️ **Elle ne demande PAS « le premier enfant »** : React émet avant lui son propre
   * marqueur de frontière, masqué et vide. Le premier jet l'exigeait et rougissait sur du
   * code juste — *on vise ce qui PEINT, pas un rang.*
   */
  test("WEB-HYD-2 — rien n'est peint avant le script anti-flash", async ({
    navigateurVisiteur,
  }) => {
    const { page } = await navigateurVisiteur();
    await page.goto("/fr", { waitUntil: "domcontentloaded" });
    expect(await peintAvantLeScript(page)).toEqual([]);
  });

  /**
   * WEB-HYD-3 — **la bascule de thème**, parce qu'elle touche exactement ce que le script
   * règle (`documentElement.classList`) et qu'elle est le geste le plus susceptible de
   * provoquer un écart entre ce que le serveur a peint et ce que le client veut peindre.
   */
  test("WEB-HYD-3 — basculer le thème n'avertit pas sur l'hydratation", async ({
    navigateurVisiteur,
  }) => {
    const { page } = await navigateurVisiteur();
    const lire = ecouterLHydratation(page);
    await page.goto("/fr", { waitUntil: "networkidle" });
    /**
     * ⚠️ **LA BASCULE EST EXIGÉE, PAS TENTÉE.** Le premier jet l'enveloppait dans un
     * `if (count() > 0)` : le jour où le bouton change de nom accessible, la fiche serait
     * passée **sans rien éprouver**. *Une fiche qui se saute elle-même est verte pour la pire
     * des raisons* — et ce dépôt l'a payé assez de fois pour ne pas le réécrire.
     */
    const bascule = page
      .getByRole("button", { name: /th[eè]me|theme/i })
      .filter({ visible: true })
      .first();
    await expect(bascule).toBeVisible();
    await bascule.click();
    await page.waitForTimeout(800);
    await bascule.click();
    await page.waitForTimeout(800);
    expect(lire()).toEqual([]);
  });

  /**
   * WEB-HYD-4 — **un RECHARGEMENT DUR sur une page connectée.**
   *
   * C'est là que l'hydratation se joue vraiment : le serveur peint un arbre qui dépend des
   * cookies (thème, session, langue), et le client le reprend. *Une navigation interne ne
   * rejoue pas l'hydratation ; seul un chargement complet le fait* — et c'est pourquoi cette
   * fiche recharge au lieu de naviguer.
   */
  test("WEB-HYD-4 — un rechargement dur, connecté, n'avertit pas sur l'hydratation", async ({
    navigateurConnecte,
  }) => {
    const { page } = await navigateurConnecte("aminata");
    const lire = ecouterLHydratation(page);
    await page.goto("/fr/dashboard/messages", { waitUntil: "networkidle" });
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    expect(lire()).toEqual([]);
  });
});
