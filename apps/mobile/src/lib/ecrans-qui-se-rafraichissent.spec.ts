/**
 * ecrans-qui-se-rafraichissent.spec.ts — un onglet reste MONTÉ (recette iPhone, 03/12)
 * =====================================================================================
 * **Deux défauts signalés en recette, une seule racine.**
 *
 *   « l'ajout au favori ne fonctionne toujours pas, le voyage ne s'ajoute pas »
 *   « j'ai ajouté un voyage voiture mais le décompte Voiture est toujours à 0 »
 *
 * Dans les deux cas **le serveur avait raison** — mesuré : la ligne `TripFavorite` était
 * écrite, et `/trips/search/facets` rendait `modeCount.car = 1`. Mesuré aussi dans le
 * journal du gateway : après le `POST .../favorite` (200), **aucun `GET /trips/favorites`
 * ne suivait**. L'application ne redemandait rien.
 *
 * ── LA RACINE ──────────────────────────────────────────────────────────────────────────
 * Un onglet d'`expo-router` reste **monté** quand on le quitte. Un `useEffect(…, [])`
 * ne s'exécute donc qu'à la PREMIÈRE visite : *un écran qui ne se recharge qu'au montage
 * affiche l'état du monde au moment où on l'a ouvert la première fois.*
 *
 * ── CE QUI TRANSFORME L'INTUITION EN CONSTAT ───────────────────────────────────────────
 * **Vingt-huit écrans de cette application utilisaient déjà `useFocusEffect`.** Les deux
 * qui ne le faisaient pas sont exactement les deux que la recette a signalés. *Un défaut
 * se COMPTE : la collection dit ce que la lecture d'un fichier ne dit pas* (D105, où neuf
 * boutons de retour portaient quatre tailles).
 *
 * Cette fiche garde donc la règle à l'échelle des onglets, pas d'un écran.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const DOSSIER_ONGLETS = resolve(__dirname, '../app/(tabs)');
const lire = (fichier: string) => readFileSync(join(DOSSIER_ONGLETS, fichier), 'utf8');

/** Les onglets, lus sur le disque : un onglet ajouté entre dans le balayage tout seul. */
const onglets = readdirSync(DOSSIER_ONGLETS).filter((f) => f.endsWith('.tsx') && f !== '_layout.tsx');

describe('les onglets se rafraîchissent au FOCUS, pas au seul montage', () => {
  it('le balayage trouve bien les onglets (sinon il est vert pour la pire raison)', () => {
    expect(onglets.length).toBeGreaterThanOrEqual(4);
    expect(onglets).toEqual(expect.arrayContaining(['favorites.tsx', 'index.tsx']));
  });

  it.each(['favorites.tsx', 'index.tsx'])(
    '%s — les deux onglets signalés en recette lisent le focus',
    (fichier) => {
      const source = lire(fichier);
      expect(source).toContain('useFocusEffect');
      expect(source).toMatch(/from 'expo-router'/);
    }
  );

  it('l’onglet Favoris recharge sa LISTE au focus', () => {
    const code = lire('favorites.tsx')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/.*$/gm, '$1');
    expect(code).toMatch(/useFocusEffect\(\s*useCallback\(\s*\(\)\s*=>\s*\{\s*void load\(\);/);
    // …et plus au seul montage : c'était tout le défaut.
    expect(code).not.toMatch(/useEffect\(\(\) => \{\s*void load\(\);\s*\}, \[load\]\);/);
  });

  it('l’accueil rafraîchit ses COMPTEURS au focus — et rien d’autre', () => {
    const code = lire('index.tsx')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/.*$/gm, '$1');
    const bloc = /useFocusEffect\(\s*useCallback\([\s\S]*?\)\s*\);/.exec(code)?.[0] ?? '';
    expect(bloc).toContain('getSearchFacets(');
    // **Jamais la recherche** : la relancer au focus rouvrirait le clignotement du 11/10
    // que `keepResults` a fermé (D106 — ne rejouer que sur un écran au repos).
    expect(bloc).not.toContain('runSearchWith');
    expect(bloc).not.toContain('searchTrips(');
    // Et la panne ne casse pas l'écran : on garde les derniers comptes.
    expect(bloc).toContain('.catch(() => {})');
  });

  it('les bornes de date sont DÉRIVÉES comme celles de la recherche', () => {
    // Deux façons de dériver une date depuis le même état finiraient par diverger —
    // c'est la leçon de D110, et elle vaut pour une fonction autant que pour une classe.
    const code = lire('index.tsx');
    const bloc = /useFocusEffect\(\s*useCallback\([\s\S]*?\)\s*\);/.exec(code)?.[0] ?? '';
    expect(bloc).toContain('dateBounds(date)');
    expect(bloc).not.toMatch(/toISOString\(\)/); // aucune arithmétique de date recopiée ici
  });
});

describe('la règle vaut pour la collection, pas pour deux fichiers', () => {
  it('aucun onglet ne charge ses données au SEUL montage', () => {
    // Le défaut ne se voyait pas en lisant `favorites.tsx` : il se voit en COMPTANT.
    // Un onglet qui appelle l'API dans un `useEffect` de montage, sans `useFocusEffect`,
    // affichera l'état du monde de sa première visite.
    const fautifs = onglets.filter((fichier) => {
      const code = lire(fichier)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
      const appelleLApi = /\b(load|charger|fetch[A-Z]\w*|get[A-Z]\w*|search[A-Z]\w*)\(/.test(code);
      return appelleLApi && !code.includes('useFocusEffect');
    });
    expect(fautifs).toEqual([]);
  });
});
