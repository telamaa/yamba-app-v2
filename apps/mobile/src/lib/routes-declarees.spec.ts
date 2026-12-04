/**
 * routes-declarees.spec.ts — une route déclarée existe (D149, né d'un oubli)
 * ==========================================================================
 * `_layout.tsx` ÉNUMÈRE les écrans de sa pile pour leur donner des options
 * (présentation, animation, en-tête). D149 a supprimé `profile.tsx` et
 * `settings.tsx`, et leurs deux `<Stack.Screen>` sont restées — tandis que la
 * route NEUVE, `parametres`, n'était pas déclarée.
 *
 * **CE QUE RIEN N'A VU.** Ni `tsc` (`name` est une `string`), ni les 2 058
 * fiches, ni l'écran : une déclaration orpheline ne casse rien, et une route
 * non déclarée se rend quand même — elle hérite seulement des options par
 * défaut au lieu de celles de la pile. Le seul à l'avoir dit est **Metro**, en
 * avertissement, au milieu de son journal :
 *
 *     WARN [Layout children]: No route named "settings" exists in nested children
 *
 * *Un avertissement que personne ne lit n'est pas un signal.* D'où cette fiche,
 * et elle vaut pour tout renommage futur, pas seulement pour celui-ci :
 * **un renommage de route se termine dans le fichier qui énumère les routes.**
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const APP = resolve(__dirname, '../app');

function layouts(dossier: string = APP): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) return layouts(chemin);
    return entree === '_layout.tsx' ? [chemin] : [];
  });
}

/** Une route existe si un fichier OU un dossier la porte, à côté de son layout. */
function routeExiste(dossier: string, nom: string): boolean {
  const base = join(dossier, nom);
  return (
    existsSync(`${base}.tsx`) ||
    (existsSync(base) && statSync(base).isDirectory()) ||
    existsSync(join(base, 'index.tsx'))
  );
}

/** Les noms ÉCRITS EN DUR. Les noms calculés (`ONGLETS_NATIFS.map`) sont hors
 *  de portée d'une lecture de source, et c'est `tsc` qui les tient : le tableau
 *  est `as const`, donc un onglet inventé ne compile pas (D143 1C). */
const declarations = layouts().flatMap((chemin) => {
  const source = readFileSync(chemin, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^[ \t]*\/\/.*$/gm, '');
  const noms = [...source.matchAll(/<(?:Stack|Tabs|NativeTabs)\.Screen\s+name="([^"]+)"/g)].map(
    (m) => m[1]
  );
  return noms.map((nom) => ({ layout: chemin, dossier: join(chemin, '..'), nom }));
});

describe('toute route déclarée dans un layout existe', () => {
  it('le balayage trouve des layouts ET des déclarations', () => {
    // Une fiche de balayage qui ne balaie rien est verte pour la pire des
    // raisons : si la syntaxe de déclaration change, c'est ICI qu'on le voit.
    expect(layouts().length).toBeGreaterThanOrEqual(5);
    expect(declarations.length).toBeGreaterThanOrEqual(10);
  });

  it.each(declarations.map((d) => [relative(APP, d.layout), d.nom, d]))(
    '%s déclare « %s », et la route est là',
    (_layout, _nom, d) => {
      const { dossier, nom } = d as { dossier: string; nom: string };
      expect(routeExiste(dossier, nom)).toBe(true);
    }
  );
});

describe('et l’inverse : TOUTE route de premier niveau est déclarée', () => {
  /**
   * **D197 — CETTE MOITIÉ-LÀ NE PINAIT QU'UNE ROUTE, ET IL EN MANQUAIT CINQ.**
   *
   * D149 a nommé le défaut ; D156, D178 et D179 l'ont chacun repayé pour leur
   * propre route, en recopiant la même phrase de commentaire. Et le jour où on
   * a posé la question au PLURIEL — « lesquelles manquent ? » plutôt que
   * « `parametres` y est-il ? » —, la réponse était : `notifications`,
   * `versements`, `suppression-de-compte`, `conversation`, `user`.
   *
   * *« Cherche ton jumeau » contient un singulier tacite* (A224 lot 4) : il ne
   * faut pas chercher LA route oubliée, il faut les COMPTER, et faire compter
   * une fiche, qui ne suppose rien.
   *
   * L'autre moitié du défaut est la plus silencieuse : une route absente de sa
   * pile se rend quand même, avec les options de personne.
   */
  const racine = readFileSync(join(APP, '_layout.tsx'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/^[ \t]*\/\/.*$/gm, ' ');
  const declaresALaRacine = new Set(
    [...racine.matchAll(/<Stack\.Screen\s+name="([^"]+)"/g)].map((m) => m[1])
  );

  /**
   * Les routes que `src/app` offre au premier niveau, **sous le nom
   * qu'expo-router leur donne**.
   *
   * **Première version trop permissive, corrigée par Metro — pas par moi.**
   * Elle tenait tout DOSSIER pour une route de son propre nom, et j'ai donc
   * déclaré `<Stack.Screen name="user" />` : vert dans la fiche, et
   * `No route named "user" exists in nested children` dans le journal au
   * premier rendu. Un dossier ne porte son nom que s'il a un `index.tsx` ou un
   * `_layout.tsx` ; sinon ses écrans s'appellent `dossier/enfant`.
   *
   * *Une fiche qui remplace un avertissement doit en savoir autant que lui* —
   * sinon elle fait taire le signal sans tenir la règle, ce qui est pire que
   * l'avertissement.
   */
  const routesDuPremierNiveau = readdirSync(APP)
    .filter((entree) => entree !== '_layout.tsx' && !entree.startsWith('+'))
    .flatMap((entree) => {
      if (entree.endsWith('.tsx')) return [entree.slice(0, -4)];
      const chemin = join(APP, entree);
      if (!statSync(chemin).isDirectory()) return [];
      // Un groupe `(…)` est une route à part entière, toujours nommable.
      if (entree.startsWith('(')) return [entree];
      const enfants = readdirSync(chemin);
      if (enfants.includes('index.tsx') || enfants.includes('_layout.tsx')) return [entree];
      // Sinon, chaque enfant porte son propre nom composé.
      return enfants
        .filter((enfant) => enfant.endsWith('.tsx'))
        .map((enfant) => `${entree}/${enfant.slice(0, -4)}`);
    });

  it('le balayage voit les deux listes', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(routesDuPremierNiveau.length).toBeGreaterThanOrEqual(15);
    expect(declaresALaRacine.size).toBeGreaterThanOrEqual(15);
  });

  it('aucune route de premier niveau ne manque à la pile racine', () => {
    /**
     * Une route peut être déclarée par son nom nu (`alerte`) ou par un de ses
     * enfants (`trip/[id]`, `deals/mine`) : déclarer l'enfant donne bien les
     * options de la pile à l'écran rendu, donc les deux formes comptent.
     */
    const manquantes = routesDuPremierNiveau.filter(
      (route) =>
        !declaresALaRacine.has(route) &&
        ![...declaresALaRacine].some((declare) => declare.startsWith(`${route}/`))
    );
    expect(manquantes).toEqual([]);
  });

  it('les deux routes supprimées par D149 ne sont pas revenues', () => {
    expect(declaresALaRacine.has('parametres')).toBe(true);
    expect(declaresALaRacine.has('profile')).toBe(false);
    expect(declaresALaRacine.has('settings')).toBe(false);
  });
});
