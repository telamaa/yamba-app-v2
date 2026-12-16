import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * anti-flash-du-theme.spec.ts — le script du thème reste là où il ne nuit pas (R60).
 * ==================================================================================
 * **Il n'y a pas de module ici** : la règle à garder n'est pas une fonction, c'est une
 * **contrainte de FICHIER** — même nature, et même patron, que `directive-client.spec.ts`.
 *
 * ── CE QU'ELLE GARDE, ET POURQUOI ÇA N'EST PAS UNE QUESTION DE STYLE ────────
 * Le `<script>` anti-flash de `app/layout.tsx` doit s'exécuter **pendant le parse**, avant
 * tout contenu, sinon la page clignote en clair chez quelqu'un qui a choisi « sombre ». Il
 * est donc rendu par un composant **SERVEUR**, en **premier enfant du `<body>`** : son HTML
 * est **adopté à l'hydratation**, et React ne le crée jamais côté client.
 *
 * C'est exactement ce que `next-themes` faisait mal : il rendait son script **dans un
 * composant client**, donc React le **recréait** à chaque remontage — et le signalait
 * (« Encountered a script tag while rendering React component »). La bibliothèque n'a pas de
 * version corrigée (0.4.6, mars 2025) ; le script est donc maison, et sa place est la règle.
 *
 * ── CE QUE R60 A MESURÉ, ET QUI JUSTIFIE UNE GARDE PLUTÔT QU'UNE CORRECTION ─
 * ① L'avertissement n'existe **que** dans `react-dom-client.development.js` : il ne peut
 *    atteindre aucun membre. ② Il **ne se reproduit pas** (huit pages, anonyme et connecté,
 *    plus un rechargement dur, dans un vrai Chrome). ③ L'échappatoire officielle de React
 *    (`isScriptDataBlock`) ne vaut que pour un script dont le `type` n'est **pas** du
 *    JavaScript exécutable — or celui-ci doit s'exécuter.
 *
 * **Il ne réapparaît que si l'hydratation est ABANDONNÉE**, c'est-à-dire comme *symptôme*
 * d'un vrai écart. *Un avertissement qui ne se déclenche que lorsqu'autre chose est cassé
 * n'est pas du bruit : c'est une alarme* — et la faire taire reviendrait à retirer un
 * détecteur.
 *
 * ── CE QUE CETTE FICHE NE GARDE PAS, ET C'EST ÉCRIT ─────────────────────────
 * Elle ne balaie **pas** les causes d'écart d'hydratation (`Date.now()`, `Math.random()`,
 * `typeof window`, `localStorage` en rendu) : ces appels sont légitimes dans un `useEffect`,
 * un gestionnaire d'événement ou un initialiseur d'état client, et un balayage les
 * ramasserait tous. *Un faux positif dans un balayage coûte autant qu'un trou, parce qu'on
 * finit par le désactiver.* On garde ce qui se garde **sans faux positif**, et on NOMME ce
 * qu'on ne garde pas — le reste est l'affaire de `web-hyd.spec.ts`, dans le harnais
 * navigateur, qui est le seul outil capable de voir un symptôme d'exécution.
 */
const SITE = resolve(__dirname, "..", "..");
const SRC = join(SITE, "src");
const LAYOUT = join(SRC, "app/layout.tsx");

const lire = (chemin: string) => readFileSync(chemin, "utf8");

/**
 * ⚠️ **L'ORDRE DES TROIS RETRAITS EST UNE RÈGLE, PAS UN GOÛT.** Le premier jet retirait les
 * blocs `/* … *\/` AVANT les commentaires JSX `{/* … *\/}` — et laissait donc un `{}` orphelin
 * là où un commentaire JSX se trouvait. La garde « rien ne s'intercale entre `<body>` et le
 * script » rougissait alors sur `"{}"`, c'est-à-dire **sur du code parfaitement juste**.
 *
 * Les commentaires JSX d'abord, accolades comprises.
 */
const sansCommentaires = (source: string) =>
  source
    .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^[ \t]*\/\/.*$/gm, "");

/** Tous les `.ts`/`.tsx` du site, fiches exclues. */
function fichiers(dossier: string = SRC): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    if (!/\.tsx?$/.test(chemin) || /\.spec\.tsx?$/.test(chemin) || /\.d\.ts$/.test(chemin)) return [];
    return [chemin];
  });
}

describe("① le layout racine est un composant SERVEUR", () => {
  /**
   * ⚠️ **LA GARDE LA PLUS IMPORTANTE DU FICHIER.** Une directive `"use client"` ici ferait
   * de ce script un script de composant client : React le **recréerait** à chaque remontage,
   * l'avertissement deviendrait permanent, **et le clignotement reviendrait** — parce qu'un
   * script créé par `document.createElement` **ne s'exécute pas**.
   */
  it('`app/layout.tsx` ne porte PAS `"use client"`', () => {
    expect(lire(LAYOUT)).not.toMatch(/^\s*["']use client["']/m);
  });

  it("…et il est bien `async`, donc serveur par construction", () => {
    // Un composant client ne peut pas être `async` : c'est une seconde preuve, de nature
    // différente, de la même propriété. *Deux preuves indépendantes valent mieux qu'une
    // formulation à garder.*
    expect(sansCommentaires(lire(LAYOUT))).toMatch(/export default async function RootLayout/);
  });
});

describe("② c'est CE layout qui rend le script, et personne d'autre", () => {
  it("`themeInitScript` n'est appelé que par le layout racine", () => {
    /**
     * *« Grep ton jumeau » contient un singulier tacite : il faut COMPTER les copies*
     * (A224 lot 4). Un second appelant — un fournisseur de thème, un squelette — rendrait un
     * second script, et celui-là serait très probablement dans un composant client.
     */
    /**
     * ⚠️ **ON VISE UN APPEL, PAS UNE OCCURRENCE.** Le premier jet cherchait
     * `themeInitScript(` et ramassait `theme.ts` — c'est-à-dire **sa propre
     * DÉFINITION**. *On vise un usage, jamais une orthographe*, et c'est la énième fois
     * dans ce dépôt, dont plusieurs à l'intérieur du détecteur lui-même (D278 : un
     * détecteur CQS qui rougissait sur le `>=` d'une comparaison juste).
     *
     * `(?<!function )` écarte la déclaration sans écarter le fichier : si `theme.ts` se
     * mettait un jour à s'appeler lui-même, la garde le verrait.
     */
    const appelants = fichiers().filter(
      (chemin) => chemin !== LAYOUT && /(?<!function )themeInitScript\s*\(/.test(sansCommentaires(lire(chemin))),
    );
    expect(appelants.map((c) => c.slice(SITE.length + 1))).toEqual([]);
  });

  it("le layout racine, lui, l'appelle bien — sans quoi la garde garderait le vide", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(sansCommentaires(lire(LAYOUT))).toMatch(/themeInitScript\s*\(/);
  });

  it("et il n'y a qu'UN seul `<script>` dans tout le routeur du site", () => {
    const avecScript = fichiers(join(SRC, "app")).filter((chemin) =>
      /<script[\s>]/.test(sansCommentaires(lire(chemin))),
    );
    expect(avecScript.map((c) => c.slice(SITE.length + 1))).toEqual(["src/app/layout.tsx"]);
  });
});

describe("③ le script est le PREMIER enfant du `<body>`", () => {
  /**
   * L'ordre est la fonction même de ce script : il doit avoir réglé la classe du
   * `documentElement` **avant** que le premier pixel de contenu soit peint. Un bloc inséré
   * au-dessus — un bandeau, un fournisseur, un `<Suspense>` — repousserait son exécution et
   * ramènerait le clignotement **sans aucune erreur, sans aucun test rouge et sans bruit**.
   */
  it("rien ne s'intercale entre `<body …>` et le script", () => {
    const corps = sansCommentaires(lire(LAYOUT));
    const debutBody = corps.indexOf("<body");
    expect(debutBody).toBeGreaterThan(-1);
    const finBalise = corps.indexOf(">", debutBody);
    expect(finBalise).toBeGreaterThan(debutBody);
    const script = corps.indexOf("<script", finBalise);
    expect(script).toBeGreaterThan(-1);
    // Entre la fin de la balise ouvrante et le script : rien que du blanc.
    expect(corps.slice(finBalise + 1, script).trim()).toBe("");
  });

  it("il est injecté par `dangerouslySetInnerHTML`, jamais par un enfant texte", () => {
    /**
     * `<script>{code}</script>` passerait le code comme ENFANT React, que React échappe :
     * le script contiendrait alors du HTML échappé au lieu de JavaScript. C'est la seule
     * façon correcte d'écrire un script inline en React, et elle doit le rester.
     */
    expect(sansCommentaires(lire(LAYOUT))).toMatch(/<script\s+dangerouslySetInnerHTML=/);
  });
});

/**
 * ⚠️ **CE BLOC LIT `node_modules`, ET C'EST UNE ENTRÉE À DÉCLARER.**
 *
 * `nx.json` met les résultats de `test` en cache par empreinte de ses ENTRÉES. Une fiche qui lit
 * un fichier hors de ces entrées serait resservie **verte depuis le cache** — défaut nommé dans le
 * HANDOFF du 15/12 : *« toute nouvelle fiche qui lit `context/`, `node_modules/` ou un autre projet
 * doit y être déclarée »*.
 *
 * `react-dom` a donc été ajouté aux `externalDependencies` de la cible `test` : une montée de
 * version invalide le cache, et c'est exactement la granularité voulue — le contenu de ces deux
 * fichiers ne change qu'avec la version. *Une fiche dont le cache ne voit pas l'entrée est une
 * fiche qui se tait le jour où son sujet bouge.*
 */
describe("④ et l'avertissement de React reste un DÉTECTEUR, pas une nuisance", () => {
  const REACT_DOM = resolve(SITE, "../../node_modules/react-dom");

  it("la chaîne d'avertissement n'existe QUE dans le build de développement", () => {
    /**
     * **C'est la mesure qui a reclassé le retour de recette.** Un avertissement absent du
     * build de production ne peut atteindre **aucun membre** : il était rangé parmi huit
     * défauts réels, et *un avertissement de développement rangé parmi des défauts de produit
     * fait chercher un bug là où il n'y en a pas.*
     *
     * La fiche lit les fichiers plutôt que de le supposer : le jour où React changerait cela,
     * c'est ici qu'on l'apprendrait, et non dans un commentaire périmé.
     */
    const AVERTISSEMENT = "Encountered a script tag";
    const dev = lire(join(REACT_DOM, "cjs/react-dom-client.development.js"));
    const prod = lire(join(REACT_DOM, "cjs/react-dom-client.production.js"));
    expect(dev).toContain(AVERTISSEMENT);
    expect(prod).not.toContain(AVERTISSEMENT);
  });

  it("…et l'échappatoire officielle de React ne s'applique PAS à un script qui doit s'exécuter", () => {
    /**
     * `isScriptDataBlock` tait l'avertissement pour un script dont le `type` n'est pas un
     * type MIME de JavaScript exécutable (`application/json`, etc.). Le nôtre **doit**
     * s'exécuter : il n'existe donc aucune façon CORRECTE de faire taire l'avertissement,
     * ce qui est précisément ce qui rend la garde de placement nécessaire.
     *
     * La fiche vérifie les deux moitiés : l'échappatoire existe, et notre script n'a pas
     * de `type` qui la déclencherait.
     */
    expect(lire(join(REACT_DOM, "cjs/react-dom-client.development.js"))).toContain("isScriptDataBlock");
    expect(sansCommentaires(lire(LAYOUT))).not.toMatch(/<script[^>]*\stype=/);
  });
});
