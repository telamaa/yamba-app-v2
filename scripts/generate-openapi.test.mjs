/**
 * generate-openapi.test.mjs — les contrats ne se croisent pas (R66, R71).
 * =======================================================================
 * `node --test scripts/*.test.mjs`, ou `npm run test:scripts`.
 *
 * **Zéro dépendance** : le lanceur intégré de Node, comme ses deux voisines.
 *
 * ── LE DÉFAUT QUE LE CONTRÔLE REQUIS NE PEUT PAS VOIR ───────────────────────
 * `generate-openapi.ts` nourrit le contexte **REQUIS** `Contrats OpenAPI
 * (generate + diff)` : la CI régénère les cinq documents et **échoue si le
 * disque diverge**. Cela attrape toute dérive de **SORTIE**.
 *
 * **Cela n'attrape PAS une erreur de SÉLECTION**, et c'est la dette que R66 a
 * nommée. Deux cas :
 *
 *   ① **un service oublié dans `TARGETS`** — son `openapi.json` n'est jamais
 *      réécrit, donc il ne diverge jamais : *le diff compare ce qu'on a
 *      régénéré, pas ce qu'on aurait dû régénérer* ;
 *   ② **un câble CROISÉ** — `{ name: "message-service", out:
 *      "../apps/deal-service/openapi.json" }`.
 *
 * ── ⚠️ ET LE SECOND CAS A ÉTÉ MESURÉ, CE QUI A CORRIGÉ CETTE FICHE ──────────
 * Le premier jet de cet en-tête affirmait que la CI **ne verrait jamais** un
 * câble croisé. **Mesuré en l'injectant pour de vrai : elle le voit.**
 *
 *     apps/deal-service/openapi.json | 398 insertions(+), 2339 deletions(-)
 *
 * Le contrat de `deal` est déjà commité : l'écraser par celui de `message` fait
 * donc un diff énorme, et le contrôle requis échoue. **L'affirmation était trop
 * forte, et elle est corrigée plutôt que défendue.**
 *
 * Ce que le diff ne voit pas, c'est l'**ÉTAT D'APRÈS** : si quelqu'un commet le
 * câble croisé **avec** le fichier régénéré, chaque passe suivante réécrit le
 * même contenu au même endroit, `git diff` est vide, et **la CI reste verte pour
 * toujours** pendant que le contrat d'un service a remplacé celui d'un autre.
 *
 * > **Un diff garde une TRANSITION, jamais un ÉTAT.** Il dit « cela vient de
 * > changer », jamais « cela est juste ». Cette fiche garde l'état.
 *
 * *Un contrôle déterministe sur une sortie fausse est un contrôle qui certifie
 * la faute — dès la deuxième exécution.*
 *
 * ── CE QU'ELLE VÉRIFIE, ET SUR QUOI ─────────────────────────────────────────
 * Elle confronte **trois listes** — les services qui savent construire un
 * document, les entrées de `TARGETS`, les fichiers suivis par git — puis
 * demande à **l'ARTEFACT** de se nommer : `info.title` doit citer son propre
 * service. *On compare deux LISTES, jamais deux totaux* (D164), et on demande au
 * produit plutôt qu'au script quand on le peut.
 *
 * ── POURQUOI ELLE LIT LE SCRIPT COMME DU TEXTE ──────────────────────────────
 * `generate-openapi.ts` est du TypeScript lancé par `tsx` ; `node --test` ne
 * charge que des `.mjs`. **Et c'est très bien ainsi** : ce qu'il faut garder
 * n'est pas sa mécanique interne mais **la table qu'il déclare** et **ce qu'elle
 * produit**. *On ne refactorise pas une garde requise pour l'éprouver* (R70).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const DEPOT = resolve(ICI, '..');
const SCRIPT = readFileSync(join(ICI, 'generate-openapi.ts'), 'utf-8');

/** Les services qui SAVENT construire un document (le fichier existe). */
function servicesQuiConstruisent() {
  return readdirSync(join(DEPOT, 'apps'))
    .filter((app) => existsSync(join(DEPOT, 'apps', app, 'src/openapi/build-openapi.ts')))
    .sort();
}

/**
 * Les entrées de `TARGETS`, lues dans le texte du script.
 *
 * On capture `name` ET `out` dans le MÊME objet, parce que tout l'intérêt est
 * de vérifier qu'ils désignent le même service — deux captures séparées
 * perdraient précisément l'appariement qu'on veut éprouver.
 */
function cibles() {
  const bloc = /const TARGETS = \[([\s\S]*?)\n\];/.exec(SCRIPT);
  assert.ok(bloc, 'TARGETS introuvable : la fiche ne garde plus rien');
  return [...bloc[1].matchAll(/\{\s*name:\s*"([^"]+)",\s*out:\s*"([^"]+)"/g)].map((m) => ({
    name: m[1],
    out: m[2],
  }));
}

/** Les `openapi.json` réellement SUIVIS par git. */
function suivisParGit() {
  return execFileSync('git', ['ls-files', '*openapi.json'], { cwd: DEPOT, encoding: 'utf-8' })
    .split('\n')
    .filter(Boolean)
    .sort();
}

const CIBLES = cibles();

/* ══ ① LES TROIS LISTES CONCORDENT ═════════════════════════════════════ */

test('le balayage a bien balayé — un plancher, sinon tout est vert pour rien', () => {
  const services = servicesQuiConstruisent();
  assert.ok(services.length >= 5, `attendu au moins 5 services, trouvé ${services.length}`);
  assert.equal(CIBLES.length, services.length, 'TARGETS et les services ne font pas le même compte');
});

test('tout service qui sait construire un document est dans TARGETS, et réciproquement', () => {
  // ① Le cas « service oublié » : son contrat n'est jamais réécrit, donc il ne
  // diverge jamais, donc le diff de la CI ne dira jamais rien.
  assert.deepEqual(CIBLES.map((c) => c.name).sort(), servicesQuiConstruisent());
});

test('chaque contrat généré est SUIVI par git — sinon le diff ne compare rien', () => {
  const attendus = CIBLES.map((c) => `apps/${c.name}/openapi.json`).sort();
  assert.deepEqual(suivisParGit(), attendus);
});

/* ══ ② AUCUN CÂBLE CROISÉ ══════════════════════════════════════════════ */

test('⛔ le `out` de chaque cible désigne SON service, pas celui du voisin', () => {
  // ② Le cas vicieux : deux cibles qui écrivent au même endroit produisent un
  // diff VIDE dès la seconde passe. La CI certifierait la faute.
  for (const { name, out } of CIBLES) {
    assert.equal(out, `../apps/${name}/openapi.json`, `cible « ${name} » : chemin croisé (${out})`);
  }
  const chemins = CIBLES.map((c) => c.out);
  assert.equal(new Set(chemins).size, chemins.length, 'deux cibles écrivent au MÊME fichier');
});

test("⛔ …et l'ARTEFACT le confirme : chaque document nomme son propre service", () => {
  // On demande au PRODUIT, pas au script : un câble croisé qui aurait échappé à
  // la lecture du texte se verrait ici, dans le titre du document livré.
  for (const { name } of CIBLES) {
    const chemin = join(DEPOT, 'apps', name, 'openapi.json');
    const doc = JSON.parse(readFileSync(chemin, 'utf-8'));
    const mot = name.replace('-service', ''); // « deal », « trip », « auth »…
    assert.match(
      doc.info.title.toLowerCase(),
      new RegExp(mot),
      `${name}/openapi.json s'intitule « ${doc.info.title} » : ce n'est pas son service`
    );
    assert.ok(Object.keys(doc.paths ?? {}).length > 0, `${name} : document sans aucune route`);
  }
});

/* ══ ③ LE TRI DES SCHÉMAS (D327) ═══════════════════════════════════════ */

test('les schémas sont TRIÉS à la génération — D327, 15 211 lignes de bruit', () => {
  // L'ordre venait de l'ordre d'ÉVALUATION des modules : ajouter un `import`
  // entre deux fichiers de contrats réordonnait les 414 schémas des cinq
  // documents. *Du bruit dans un diff n'est pas inoffensif : c'est là qu'un
  // vrai changement va se cacher.*
  assert.match(SCRIPT, /Object\.keys\(schemas\)\.sort\(\)/);
});

test('…et les artefacts sur disque SONT triés — la règle vaut par son résultat', () => {
  for (const { name } of CIBLES) {
    const doc = JSON.parse(readFileSync(join(DEPOT, 'apps', name, 'openapi.json'), 'utf-8'));
    const cles = Object.keys(doc.components?.schemas ?? {});
    assert.ok(cles.length > 0, `${name} : aucun schéma`);
    assert.deepEqual(cles, [...cles].sort(), `${name}/openapi.json : schémas non triés`);
  }
});

/* ══ ④ LES CONTRE-ESSAIS : LA FICHE SAIT ROUGIR ════════════════════════ */

test('le détecteur de câble croisé sait rougir', () => {
  // *Un détecteur qui ne peut pas rougir est indiscernable d'un détecteur
  // absent.* On lui donne la table fautive qu'on redoute.
  const croise = [
    { name: 'message-service', out: '../apps/deal-service/openapi.json' },
    { name: 'deal-service', out: '../apps/deal-service/openapi.json' },
  ];
  const fautifs = croise.filter((c) => c.out !== `../apps/${c.name}/openapi.json`);
  assert.equal(fautifs.length, 1);
  const chemins = croise.map((c) => c.out);
  assert.notEqual(new Set(chemins).size, chemins.length);
});

test('le lecteur de TARGETS sait rougir sur une table absente', () => {
  assert.throws(() => {
    const bloc = /const TARGETS = \[([\s\S]*?)\n\];/.exec('const AUTRE_CHOSE = [];');
    assert.ok(bloc, 'TARGETS introuvable : la fiche ne garde plus rien');
  }, /TARGETS introuvable/);
});
