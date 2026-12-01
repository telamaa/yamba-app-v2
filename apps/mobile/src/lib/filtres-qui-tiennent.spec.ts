/**
 * filtres-qui-tiennent.spec.ts — un filtre posé ne disparaît pas au geste suivant
 * ================================================================================
 * **LE DÉFAUT, SIGNALÉ SUR UN IPHONE RÉEL LE 01/12/2026 : « les filtres ne
 * fonctionnent pas ».** Il était préexistant — ni le SDK 58 ni D143 n'y sont
 * pour rien ; c'est le premier essai sur un appareil réel qui l'a révélé.
 *
 * **SIX rappels** passaient `trust`, `families` ou `weightKg` à `paramsFor({…})`
 * **sans les déclarer** dans leur tableau de dépendances — et la lecture à l'œil
 * n'en avait trouvé que trois (`pickMode`, `pickSort`, `pickWeight`). Ce
 * balayage a trouvé les trois autres : `runSearch` (l'action « Rechercher »
 * elle-même), `openCorridor` et `loadMore`. *Quand on dit « c'est cassé », on ne
 * corrige pas l'écran montré : on COMPTE les autres* (D105). Une
 * dépendance lue dans le corps et absente du tableau est une **valeur gelée** :
 * poser une famille puis changer le tri renvoyait au serveur la famille d'AVANT,
 * donc le filtre posé disparaissait au geste suivant — en silence, l'écran
 * continuant d'afficher la pastille comme active.
 *
 * `toggleTrust` et `toggleFamily`, dix lignes plus bas, les déclaraient
 * correctement depuis D102 : **les deux moitiés du même écran ne suivaient pas
 * la même règle.** *Lire les lignes voisines ensemble : toute différence est
 * soit une décision, soit un bogue* (A224 lot 4).
 *
 * ── POURQUOI UNE FICHE PLUTÔT QU'UN LINTER ─────────────────────────────────
 * Ce dépôt n'a **aucun** linter (`linter: none` dans les générateurs Nx), donc
 * `react-hooks/exhaustive-deps` ne l'aurait pas vu — et l'ajouter pour une règle
 * serait un chantier d'outillage. La fiche fait le travail là où il se joue :
 * elle compare, pour chaque `useCallback` de l'écran de recherche, les noms que
 * son `paramsFor({…})` LIT à ceux que son tableau DÉCLARE.
 *
 * ── CE QU'ELLE NE PRÉTEND PAS ÊTRE ──────────────────────────────────────────
 * Pas un `exhaustive-deps` complet : elle ne regarde que les arguments de
 * `paramsFor`, qui sont précisément les sept paramètres d'une recherche. C'est
 * une vérification ÉTROITE et sûre, préférée à un analyseur approximatif qui
 * rougirait sur des faux positifs — *un faux positif coûte autant qu'un trou,
 * parce qu'on finit par l'éteindre* (D110).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ACCUEIL = resolve(__dirname, '../app/(tabs)/index.tsx');
const source = readFileSync(ACCUEIL, 'utf8');

/** Le source sans ses commentaires — sinon on lit une explication pour du code (dixième leçon). */
function sansCommentaires(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

type Rappel = { nom: string; lus: string[]; declares: string[] };

/**
 * Le périmètre de chaque `useCallback` est borné par le DÉBUT du suivant, repéré
 * par index et non par un littéral de fermeture — la fragilité qui a fait rougir
 * `last-search.spec.ts` au lot précédent, quand une dépendance de plus a fait
 * disparaître son ancre `'}, [setPreferredLocale]);'`.
 *
 * Le premier jet de cette fiche découpait par `split()` sur l'indentation : il
 * voyait trois rappels sur dix et leur attribuait les dépendances des voisins.
 * *Une fiche intelligente vise le mauvais bloc* (D103) — celle-ci est plus bête
 * et se lira encore dans six mois.
 */
function rappels(): Rappel[] {
  const net = sansCommentaires(source);
  const debuts: { nom: string; index: number }[] = [];
  const motif = /const (\w+) = useCallback\(/g;
  let m: RegExpExecArray | null;
  while ((m = motif.exec(net)) !== null) debuts.push({ nom: m[1], index: m.index });

  const trouves: Rappel[] = [];
  debuts.forEach(({ nom, index }, i) => {
    const region = net.slice(index, debuts[i + 1]?.index ?? net.length);

    // `paramsFor` est le CONSTRUCTEUR des paramètres, pas un consommateur : il
    // reçoit tout en argument. L'inclure comparerait une signature à des
    // dépendances, ce qui n'a pas de sens.
    if (nom === 'paramsFor') return;

    const appels = [...region.matchAll(/paramsFor\(\{([^}]*)\}\)/g)];
    if (appels.length === 0) return; // ce rappel ne construit aucune recherche

    const lus = new Set<string>();
    for (const appel of appels) {
      for (const paire of appel[1].split(',')) {
        const brut = paire.trim();
        if (brut.length === 0) continue;
        // `{ mode: next }` → la VALEUR lue est `next` ; `{ mode }` → `mode`.
        const valeur = brut.includes(':') ? brut.slice(brut.indexOf(':') + 1).trim() : brut;
        // Une variable née DANS le rappel (`next`, `suivant`) n'est pas une
        // dépendance : elle n'existe pas entre deux appels. Un littéral non plus
        // (`'all'`), ni un accès à une propriété (`corridor.fromCity`), dont la
        // dépendance est l'argument du rappel et non l'état de l'écran.
        if (['next', 'suivant'].includes(valeur)) continue;
        if (!/^[a-zA-Z_]\w*$/.test(valeur)) continue;
        lus.add(valeur);
      }
    }

    // Le tableau de dépendances est le PREMIER `},  [ … ]` de la région.
    //
    // **Pas le dernier.** Le premier jet prenait le dernier, et la région d'un
    // rappel s'étend jusqu'au `useCallback` SUIVANT : pour `toggleFamily`, elle
    // englobait deux `useEffect` dont les tableaux de dépendances étaient alors
    // lus à sa place. Le balayage l'a déclaré fautif alors qu'il était juste —
    // et c'est en regardant CE faux positif que le vrai quatrième site du défaut
    // (`runSearch`) est apparu.
    //
    // `\s*` et non une espace : ce dépôt écrit le tableau sur SA PROPRE LIGNE
    // (`},\n    [sort, …]`). Le premier jet exigeait `}, [` et ne trouvait donc
    // JAMAIS de dépendances — il déclarait les dix rappels fautifs, soit un
    // balayage entièrement faux-positif. *Un faux positif coûte autant qu'un
    // trou, parce qu'on finit par l'éteindre* (D110), et celui-là se serait
    // éteint le jour même.
    // Le motif vise la forme INVARIANTE d'un `useCallback` — son tableau est
    // toujours `, [ … ]);` — et non l'accolade qui le précède : `runSearch` a un
    // corps d'EXPRESSION (`() => runSearchWith(…)`), donc aucun `}` avant son
    // tableau. Exiger `},` l'aurait déclaré sans dépendances, et son vrai défaut
    // se serait noyé dans un faux positif.
    const tous = [...region.matchAll(/,\s*\[([^\]]*)\]\s*\);/g)];
    const tableau = tous.length > 0 ? tous[0][1] : '';
    const declares = tableau
      .split(',')
      .map((d) => d.trim())
      .filter((d) => d.length > 0);

    trouves.push({ nom, lus: [...lus], declares });
  });
  return trouves;
}

const LISTE = rappels();

describe('l’écran de recherche : ce qu’un rappel LIT, il le DÉCLARE', () => {
  it('le balayage trouve bien des rappels — un balayage qui ne balaie rien est vert pour la pire raison', () => {
    // pickMode, pickSort, pickWeight, runSearch, openCorridor, loadMore,
    // toggleTrust, toggleFamily — huit au moment de D147.
    expect(LISTE.length).toBeGreaterThanOrEqual(8);
  });

  it('les trois rappels du défaut sont bien dans le périmètre', () => {
    const noms = LISTE.map((r) => r.nom);
    for (const attendu of ['pickMode', 'pickSort', 'pickWeight']) {
      expect(noms).toContain(attendu);
    }
  });

  it.each(LISTE.map((r) => [r.nom, r]))(
    '« %s » déclare chaque paramètre de recherche qu’il lit',
    (_nom, rappel) => {
      const r = rappel as Rappel;
      const manquants = r.lus.filter((v) => !r.declares.includes(v));
      // Le message nomme les absents : un rouge qui dit QUOI vaut dix minutes.
      expect(manquants).toEqual([]);
    }
  );

  /**
   * La non-régression nominale du défaut trouvé. Elle est redondante avec le
   * balayage ci-dessus — et c'est voulu : si quelqu'un affaiblit un jour le
   * balayage, ces trois noms restent épinglés.
   */
  it.each([['pickMode'], ['pickSort'], ['pickWeight'], ['runSearch'], ['openCorridor'], ['loadMore']])(
    '%s déclare `trust` ET `families` (non-régression du 01/12/2026)',
    (nom) => {
      const r = LISTE.find((x) => x.nom === nom);
      expect(r).toBeDefined();
      expect(r?.declares).toContain('trust');
      expect(r?.declares).toContain('families');
    }
  );
});
