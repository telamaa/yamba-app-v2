/**
 * attendre-ci.test.mjs — les fiches du juge de CI (A228, R36)
 * ============================================================
 * `node --test scripts/attendre-ci.test.mjs`, ou `npm run test:scripts`.
 *
 * **Zéro dépendance** : le lanceur intégré de Node (`node:test`), comme A223 et
 * A224 avaient refusé d'ajouter jsdom.
 *
 * ── POURQUOI CES FICHES EXISTENT ────────────────────────────────────────────
 * C'est le juge qui a rendu **cinq faux verdicts** dans la même journée, dont
 * un « 21/21 contextes requis » sur un commit portant un échec. On ne vérifie
 * donc pas l'outil en le lançant sur une PR — il faudrait une PR rouge sous la
 * main — mais en lui donnant des charges **fabriquées**.
 *
 * ✅ **DETTE A228 1G SOLDÉE PAR R66 (18/12/2026).** Ce fichier est joué par le
 * contexte `Fiches des scripts (node --test)`, un job **sans `npm ci`** (le
 * lanceur est celui de Node, les imports sont `node:test`, `node:assert` et le
 * script voisin). Il reste **joué et PAS REQUIS** tant que la protection de
 * branche n'est pas cochée — *un job ajouté à `ci.yml` ne devient jamais requis
 * tout seul*, et c'est le cas d'A227 depuis dix jours.
 *
 * Ce qu'il a fallu faire en plus du job, et qui vaut d'être su : une ligne dans
 * le tableau de `CLAUDE.md`, parce que `la-gouvernance-dit-vrai.spec.ts`
 * confronte les deux **nom par nom** — et elle a rougi, deux fois, jusqu'à ce
 * que le nom ET le total y soient. *Une garde qui rougit sur un ajout légitime
 * fait son travail : elle rend l'oubli impossible, pas l'ajout difficile.*
 *
 * ⚠️ **Et `scripts/recensement.test.mjs` dit ce que ce job ne dit pas** : sept
 * scripts sur huit n'ont aucune fiche, dont deux qui nourrissent un contrôle
 * REQUIS. Le job prouve que les fiches TOURNENT ; le recensement dit lesquelles
 * MANQUENT.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { jugerLesControles, toutEstVert, verdictDuContexte } from './attendre-ci.mjs';

const REQUIS = ['A', 'B', 'C'];
const run = (name, status, conclusion) => ({ name, status, conclusion });
const vert = (n) => run(n, 'completed', 'success');
const TOUS_VERTS = REQUIS.map(vert);

const juger = (checkRuns, statuses = []) =>
  jugerLesControles({ requis: REQUIS, checkRuns, statuses });

/* ══ ⑤ LE DÉFAUT QUI A MENTI LE PLUS FORT : présence ≠ succès ═════════════ */

test('un requis en ÉCHEC n’est pas compté vert', () => {
  const b = juger([run('A', 'completed', 'failure'), ...TOUS_VERTS.slice(1)]);
  assert.equal(b.verts.length, 2);
  assert.deepEqual(b.echecs, [['A', 'failure']]);
  assert.equal(toutEstVert(b), false);
  // Le nom EST présent — c'est exactement ce que l'ancien outil comptait.
  assert.equal(b.totalControles, 3);
});

for (const conclusion of ['failure', 'timed_out', 'action_required', 'startup_failure']) {
  test(`la conclusion « ${conclusion} » est un échec`, () => {
    const b = juger([run('A', 'completed', conclusion), ...TOUS_VERTS.slice(1)]);
    assert.deepEqual(b.echecs, [['A', conclusion]]);
  });
}

/* ══ ④ `cancelled` n'est jamais un verdict ════════════════════════════════ */

test('tous les essais annulés : ni vert, ni échec — on attend le remplaçant', () => {
  const b = juger([run('A', 'completed', 'cancelled'), ...TOUS_VERTS.slice(1)]);
  assert.deepEqual(b.annules, ['A']);
  assert.deepEqual(b.echecs, []);
  assert.equal(b.verts.length, 2);
  assert.equal(toutEstVert(b), false);
});

test('annulé PUIS rejoué vert : vert — le plus favorable CONCLUANT gagne', () => {
  // Le cas RÉEL : `ci.yml` se déclenche sur `push` et sur `pull_request`, et la
  // concurrence annule l'un des deux runs du même nom, pour le même SHA.
  const b = juger([
    run('A', 'completed', 'cancelled'),
    run('A', 'completed', 'success'),
    ...TOUS_VERTS.slice(1),
  ]);
  assert.equal(toutEstVert(b), true);
  assert.deepEqual(b.annules, []);
});

test('annulé PUIS rejoué en échec : échec', () => {
  const b = juger([
    run('A', 'completed', 'cancelled'),
    run('A', 'completed', 'failure'),
    ...TOUS_VERTS.slice(1),
  ]);
  assert.deepEqual(b.echecs, [['A', 'failure']]);
});

/* ══ ① « zéro pending » ne veut pas dire « fini » ═════════════════════════ */

test('un requis JAMAIS JOUÉ n’est PAS un échec : on attend', () => {
  // ⚠ CET ATTENDU ÉTAIT FAUX AU PREMIER JET : il portait `echecs: 1`,
  // c'est-à-dire LE COMPORTEMENT DU CODE au lieu de l'intention — et la boucle
  // d'attente s'arrêtait avant que la CI ait démarré. *Un écart ouvert ne
  // s'écrit jamais comme le résultat attendu* (D126).
  const b = juger(TOUS_VERTS.slice(1));
  assert.deepEqual(b.absents, ['A']);
  assert.deepEqual(b.echecs, []);
  assert.equal(toutEstVert(b), false);
});

test('aucun contrôle du tout : on ATTEND, on ne conclut pas', () => {
  const b = juger([]);
  assert.equal(b.absents.length, 3);
  assert.deepEqual(b.echecs, []);
});

for (const statut of ['queued', 'in_progress', 'waiting', 'pending']) {
  test(`un requis au statut « ${statut} » est en cours`, () => {
    const b = juger([run('A', statut, null), ...TOUS_VERTS.slice(1)]);
    assert.deepEqual(b.enCours, ['A']);
    assert.deepEqual(b.echecs, []);
  });
}

/* ══ Les contextes qui ne sont pas des check-runs ═════════════════════════ */

test('un requis servi comme STATUT de commit compte', () => {
  const b = juger(TOUS_VERTS.slice(1), [{ context: 'A', state: 'success' }]);
  assert.equal(toutEstVert(b), true);
});

for (const [etat, attendu] of [
  ['failure', 'failure'],
  ['error', 'failure'],
]) {
  test(`un STATUT « ${etat} » est un échec`, () => {
    const b = juger(TOUS_VERTS.slice(1), [{ context: 'A', state: etat }]);
    assert.deepEqual(b.echecs, [['A', attendu]]);
  });
}

test('un STATUT « pending » fait attendre', () => {
  const b = juger(TOUS_VERTS.slice(1), [{ context: 'A', state: 'pending' }]);
  assert.deepEqual(b.enCours, ['A']);
});

/* ══ Ce qui doit rester vrai ══════════════════════════════════════════════ */

test('tout vert', () => {
  const b = juger(TOUS_VERTS);
  assert.equal(toutEstVert(b), true);
  assert.deepEqual(b.echecs, []);
  assert.deepEqual(b.absents, []);
  assert.deepEqual(b.annules, []);
  assert.deepEqual(b.enCours, []);
});

test('« skipped » et « neutral » comptent verts', () => {
  const b = juger([
    run('A', 'completed', 'skipped'),
    run('B', 'completed', 'neutral'),
    TOUS_VERTS[2],
  ]);
  assert.equal(toutEstVert(b), true);
});

test('un NON requis en échec ne compte pas comme un échec requis', () => {
  // C'est le cas de `Branches sans PR` et de `Tests unitaires (api-gateway)` :
  // joués, pas requis. *La règle est « les 21 requis sont tous verts », pas
  // « 21 = 21 »* — on compare deux LISTES, jamais deux totaux (D164).
  const b = juger([...TOUS_VERTS, run('Z', 'completed', 'failure')]);
  assert.equal(toutEstVert(b), true);
  assert.deepEqual(b.echecs, []);
  assert.deepEqual(b.jouesNonRequis, ['Z']);
});

test('les joués non requis sont NOMMÉS, pas comptés', () => {
  const b = juger([...TOUS_VERTS, vert('Z'), vert('Y')]);
  assert.deepEqual(b.jouesNonRequis, ['Y', 'Z']);
  assert.equal(b.requis, 3);
});

test('une liste requise VIDE ne rend pas « tout vert »', () => {
  // Garde-fou : sans contexte requis, `verts.length === requis` serait vrai à
  // vide. Le lanceur refuse d'ailleurs de démarrer dans ce cas (exit 2) — mais
  // le juge ne doit pas non plus rassurer.
  const b = jugerLesControles({ requis: [], checkRuns: TOUS_VERTS });
  assert.equal(b.requis, 0);
  assert.deepEqual(b.jouesNonRequis, ['A', 'B', 'C']);
});

/* ══ Le verdict d'un contexte, isolé ══════════════════════════════════════ */

test('verdictDuContexte : l’ordre des tests EST la règle', () => {
  assert.equal(verdictDuContexte([]), 'absent');
  assert.equal(verdictDuContexte([{ statut: 'queued', conclusion: '' }]), 'en cours');
  // Un essai en cours l'emporte sur un essai terminé : on ne conclut pas tant
  // qu'un run du même nom peut encore changer d'avis.
  assert.equal(
    verdictDuContexte([
      { statut: 'completed', conclusion: 'failure' },
      { statut: 'in_progress', conclusion: '' },
    ]),
    'en cours'
  );
  assert.equal(verdictDuContexte([{ statut: 'completed', conclusion: 'cancelled' }]), 'annulé');
  assert.equal(
    verdictDuContexte([{ statut: 'completed', conclusion: 'cancelled' }, { statut: 'completed', conclusion: 'success' }]),
    'vert'
  );
  assert.equal(verdictDuContexte([{ statut: 'completed', conclusion: '' }]), 'échec:inconnu');
});

/* ══ Le module ne doit RIEN faire à l'import ══════════════════════════════ */

test('importer ce module n’attend rien et ne sort pas', () => {
  // S'il appelait `principal()` à l'import, ce fichier ne pourrait pas exister :
  // il lancerait `gh` et terminerait le processus. *Un module qui agit à
  // l'import n'est pas testable.* La preuve est qu'on est encore là.
  assert.equal(typeof jugerLesControles, 'function');
  assert.equal(typeof toutEstVert, 'function');
});
