/**
 * empreinte-des-fiches.spec.ts — ce que les fiches LISENT entre dans l'empreinte (D191)
 * =====================================================================================
 * **LE DÉFAUT QUE CETTE FICHE EMPÊCHE EST UN FAUX VERT, et un faux vert rassure.**
 *
 * Beaucoup de fiches de ce dépôt lisent un fichier d'un AUTRE projet avec
 * `readFileSync` — c'est voulu : *un `import` à travers une frontière de projet
 * Nx est une dépendance de BUILD* (`test.dependsOn: ["^build"]`, 53,6 s mesurées
 * en D93), donc on lit le fichier plutôt que de l'importer.
 *
 * Le prix de cette bonne décision : **`@nx/jest` construit les entrées d'une
 * cible à partir des imports STATIQUES**, et *un fichier lu à l'exécution est
 * invisible pour un graphe bâti sur les imports*. Résultat mesuré en D190 : une
 * mutation faite dans `apps/mobile/messages/` laissait la suite du site
 * **verte, servie par le cache**, alors qu'elle est rouge sans cache. Il s'en
 * est fallu d'une relance pour conclure qu'une garde correcte ne gardait rien.
 *
 * L'ampleur réelle, mesurée en instrumentant `fs.readFileSync` pendant une
 * exécution complète (et non par un `grep`, qui dit ce qui est ÉCRIT et non ce
 * qui est LU) : **`user-ui:test` lit 112 fichiers hors de son empreinte**,
 * **`mobile:test` en lit 623**, et quatre services en lisent aussi.
 *
 * D'où `fichiersLusParLesFiches`, branchée sur `targetDefaults.test`. Cette
 * fiche garde **la déclaration elle-même** : retirée par inadvertance, elle
 * rendrait muettes toutes les autres fiches inter-projets **sans qu'aucun test
 * ne rougisse** — le pire défaut possible pour un garde-fou est de disparaître
 * en silence.
 *
 * ── CE QU'ELLE NE PEUT PAS GARDER ──────────────────────────────────────────
 * Que la déclaration couvre *tout* ce qui est lu : il faudrait rejouer les
 * suites sous instrumentation, ce qu'un test unitaire ne fait pas. Elle garde
 * donc les ZONES que la mesure du 04/12 a trouvées, et le fait que la
 * déclaration soit branchée. *On garde ce qu'on peut prouver, et on dit le
 * reste.*
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RACINE = resolve(__dirname, '../../../..');

type Nx = {
  namedInputs?: Record<string, unknown[]>;
  targetDefaults?: Record<string, { inputs?: unknown[]; dependsOn?: string[] }>;
};

const nx = JSON.parse(readFileSync(join(RACINE, 'nx.json'), 'utf8')) as Nx;

const ENTREE = 'fichiersLusParLesFiches';

describe('① la déclaration existe et elle est branchée', () => {
  it(`\`${ENTREE}\` est une entrée nommée de nx.json`, () => {
    expect(Array.isArray(nx.namedInputs?.[ENTREE])).toBe(true);
    expect((nx.namedInputs?.[ENTREE] ?? []).length).toBeGreaterThan(5);
  });

  it('elle est branchée sur la cible `test` par défaut, donc sur TOUS les projets', () => {
    /**
     * Une seule déclaration, et non une par projet : *une déclaration par
     * projet doit être pensée à nouveau le jour où une fiche se met à lire
     * ailleurs — et rien ne le rappellera.* On préfère un coût uniforme (trois
     * projets sur-déclarés) à une règle qu'il faut se souvenir d'appliquer.
     */
    expect(nx.targetDefaults?.test?.inputs).toContain(ENTREE);
  });

  it("elle ne touche QUE `test` — ni `build` ni `typecheck` ne la portent", () => {
    /**
     * Un dictionnaire du téléphone modifié ne doit pas faire reconstruire le
     * site (28 s mesurées). *On élargit l'empreinte de la cible qui lit, pas
     * celle du projet* — donc pas `default`, qui sert aussi aux deux autres.
     */
    for (const [cible, config] of Object.entries(nx.targetDefaults ?? {})) {
      if (cible === 'test') continue;
      expect(config.inputs ?? []).not.toContain(ENTREE);
    }
    expect(nx.namedInputs?.default ?? []).not.toContain(ENTREE);
  });
});

describe('② elle couvre les zones que la mesure a trouvées', () => {
  const motifs = (nx.namedInputs?.[ENTREE] ?? []).filter((m): m is string => typeof m === 'string');

  /**
   * Les zones viennent du relevé du 04/12 : `user-ui:test` lit admin-ui,
   * mobile, auth-service et trip-service ; `mobile:test` lit user-ui et quatre
   * services ; des fiches lisent aussi `scripts/`, le registre, `.env.example`
   * et `.gitignore`.
   */
  it.each([
    ['les sources de toutes les applications', '{workspaceRoot}/apps/*/src/**/*'],
    ['leurs dictionnaires', '{workspaceRoot}/apps/*/messages/**/*'],
    ['les scripts du dépôt', '{workspaceRoot}/scripts/**/*'],
    ['le fichier d’exemple des variables', '{workspaceRoot}/.env.example'],
  ])('%s', (_zone, motif) => {
    expect(motifs).toContain(motif);
  });

  it('le registre y figure — une fiche du téléphone le lit', () => {
    expect(motifs.some((m) => m.includes('YAMBA-REGISTRE'))).toBe(true);
  });
});

describe('③ ce que le remplacement aurait fait perdre a été réécrit', () => {
  const inputs = nx.targetDefaults?.test?.inputs ?? [];

  /**
   * **Piège payé à l'expérimentation, vérifié par `nx show project --json` :**
   * poser `inputs` dans `targetDefaults` **remplace** la liste inférée par le
   * greffon, il ne s'y ajoute pas. Deux éléments disparaissaient donc en
   * silence. *Quand on remplace une valeur calculée, on commence par lire ce
   * qu'elle contenait.*
   */
  it('le préréglage jest reste une entrée', () => {
    expect(inputs).toContain('{workspaceRoot}/jest.preset.js');
  });

  it('les dépendances externes restent déclarées — sinon une montée de jest n’invalide plus rien', () => {
    const bloc = inputs.find(
      (e): e is { externalDependencies: string[] } =>
        typeof e === 'object' && e !== null && 'externalDependencies' in e
    );
    expect(bloc).toBeDefined();
    expect(bloc?.externalDependencies).toEqual(expect.arrayContaining(['jest', 'ts-jest']));
  });

  it('`default` et `^production` restent en tête', () => {
    expect(inputs[0]).toBe('default');
    expect(inputs).toContain('^production');
  });
});

describe('④ et la raison d’être de tout ceci tient encore', () => {
  it('des fiches lisent bien un autre projet avec `readFileSync` — sinon cette entrée est inutile', () => {
    /**
     * Le jour où plus aucune fiche ne lirait hors de son projet, cette
     * déclaration deviendrait un coût sans contrepartie et devrait être
     * retirée. *Une exception qui survit à son objet est un mensonge
     * silencieux* (A224 lot 5), et une entrée de cache aussi.
     */
    const lecteurs = fichesQuiLisentAilleurs();
    expect(lecteurs.length).toBeGreaterThanOrEqual(10);
  });

  it("`test` dépend toujours de `^build` — c'est ce qui interdit l'`import`", () => {
    /**
     * Si cette dépendance disparaissait, les fiches pourraient importer l'autre
     * projet au lieu de le lire, et cette entrée n'aurait plus lieu d'être.
     * La garde dit donc *pourquoi* on en est là, pas seulement *ce que* c'est.
     */
    expect(nx.targetDefaults?.test?.dependsOn).toContain('^build');
  });
});

/** Les fiches qui remontent au-dessus de leur propre projet pour lire un fichier. */
function fichesQuiLisentAilleurs(): string[] {
  const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
  const trouvees: string[] = [];
  const pile = [join(RACINE, 'apps')];
  while (pile.length > 0) {
    const dossier = pile.pop() as string;
    for (const entree of readdirSync(dossier)) {
      if (entree === 'node_modules' || entree === 'dist' || entree === 'out-tsc') continue;
      const complet = join(dossier, entree);
      if (statSync(complet).isDirectory()) {
        pile.push(complet);
      } else if (complet.endsWith('.spec.ts')) {
        const source = readFileSync(complet, 'utf8');
        if (!source.includes('readFileSync')) continue;
        // Une remontée au-dessus du projet : `../..` suivi d'un nom de projet,
        // ou un chemin qui commence par `apps/` ou `packages/`.
        if (/\.\.\/\.\.\/\.\.\/|['"`](?:apps|packages|scripts|context)\//.test(source)) {
          trouvees.push(complet.slice(RACINE.length + 1));
        }
      }
    }
  }
  return trouvees;
}
