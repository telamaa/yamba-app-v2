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

describe('et l’inverse : la page du compte est bien déclarée', () => {
  it('`parametres` figure dans la pile racine', () => {
    // L'autre moitié du défaut, et la plus silencieuse : une route absente de
    // sa pile se rend quand même, avec les options de personne.
    const racine = readFileSync(join(APP, '_layout.tsx'), 'utf8');
    expect(racine).toContain('<Stack.Screen name="parametres" />');
    expect(racine).not.toContain('name="profile"');
    expect(racine).not.toContain('name="settings"');
  });
});
