#!/usr/bin/env node
/**
 * attendre-ci.mjs — attendre la CI d'une PR, et rendre un verdict HONNÊTE (A228, R36)
 * ====================================================================================
 * Usage :
 *   node scripts/attendre-ci.mjs <numéro de PR> [tours] [secondes entre deux tours]
 *   npm run attendre-ci -- 648
 *   DEPOT=owner/nom node scripts/attendre-ci.mjs 648      # hors du dépôt
 *
 * **Code de sortie : 0 si et seulement si CHAQUE contexte requis est VERT sur la
 * tête courante de la PR. Sinon 1** (2 pour un usage ou un dépôt impossible).
 * Un outil d'attente qui sort toujours 0 ne sert à rien dans un `&&`.
 *
 * ── POURQUOI IL EST VERSIONNÉ ───────────────────────────────────────────────
 * Il a vécu dans un répertoire de travail, où il a été **réparé cinq fois et
 * perdu cinq fois**. *Un outil qui ne survit pas à la session est un outil
 * qu'on réécrira — et qu'on réécrira avec ses défauts.*
 *
 * Un seul fichier, et non un couple bash + python : **deux des défauts du
 * 12/12 venaient de la frontière entre les deux** — un `heredoc` dont une
 * injection cassait la syntaxe, et un juge qu'on ne pouvait nourrir que par un
 * tube. `jugerLesControles` est donc **exporté et pur** : *une règle qu'on veut
 * éprouver sort du script qui l'emploie* (frontière A223/A224, transposée).
 *
 * ── LES SIX FAUX VERDICTS PAYÉS, ET CE QUE CHACUN A IMPOSÉ ──────────────────
 * ① « zéro pending » peut vouloir dire « pas encore démarré »
 *      → un contexte **absent** est un état à part : il fait ATTENDRE, et il est
 *        NOMMÉ au verdict (un nom mal orthographié dans la protection bloque
 *        toutes les PR, et cela doit se voir).
 * ② les contrôles peuvent appartenir au commit PRÉCÉDENT
 *      → la tête est relue à CHAQUE tour ; si elle bouge, l'attente repart.
 * ③ `mergeable: UNKNOWN` peut vouloir dire « PR déjà fusionnée »
 *      → l'état de la PR est lu et interprété, pas recopié.
 * ④ un run `cancelled` n'est pas un verdict : un push l'a remplacé
 *      → il ne compte JAMAIS comme vert. Et comme `ci.yml` se déclenche sur
 *        `push` ET sur `pull_request`, un même nom porte deux runs pour un même
 *        SHA, dont un annulé par la concurrence : on retient le plus favorable
 *        CONCLUANT.
 * ⑤ **LE DÉFAUT QUI A MENTI LE PLUS FORT** : le verdict comptait
 *    `len(noms & requis)`, c'est-à-dire la PRÉSENCE d'un nom, et l'affichait
 *    « 21/21 contextes requis ». Un contexte en ÉCHEC y comptait pour un
 *    succès. Mesuré sur `d975e9cf` (le commit rouge de #642) : l'ancien outil
 *    écrivait 21/21, celui-ci écrit 20/21 et nomme le fautif.
 *      → le compte se calcule sur les VERTS. *Un indicateur rassurant posé à
 *        côté de la vérité est pire qu'une absence d'indicateur : c'est lui
 *        qu'on lit.*
 * ⑥ la liste requise vivait dans un fichier de `/tmp`, qui peut pourrir
 *      → elle est lue sur `branches/<base>/protection` à chaque appel, la base
 *        venant de la PR et non d'un `dev` supposé. *Une source de vérité que
 *        l'on recopie est une source de vérité qui divergera* (D110).
 *
 * ── CE QU'IL NE FAIT PAS ────────────────────────────────────────────────────
 * Il ne fusionne pas. La fusion revient à l'utilisateur.
 */
import { execFileSync } from 'node:child_process';

/* ══ LE JUGE — pur, exporté, éprouvé par `attendre-ci.test.mjs` ═══════════ */

/** Les conclusions qui valent « vert ». `skipped` et `neutral` en font partie. */
const BONNES = new Set(['success', 'skipped', 'neutral']);

/**
 * **Le verdict d'UN contexte, à partir de TOUS ses essais sur un même SHA.**
 *
 * L'ordre des tests est la règle :
 *   · aucun essai           → `absent`   (il n'a pas démarré : on ATTEND)
 *   · un essai non terminé  → `en cours` (idem)
 *   · un essai bon          → `vert`     (le plus favorable CONCLUANT gagne)
 *   · tous annulés          → `annulé`   (un push les a remplacés : on attend)
 *   · sinon                 → `échec:<conclusion>`
 *
 * *Une condition d'arrêt qui confond « pas commencé » et « raté » rend un
 * verdict dans les deux cas, et les deux sont faux.*
 */
export function verdictDuContexte(essais) {
  if (essais.length === 0) return 'absent';
  if (essais.some((e) => e.statut !== 'completed')) return 'en cours';
  if (essais.some((e) => BONNES.has(e.conclusion))) return 'vert';
  if (essais.every((e) => e.conclusion === 'cancelled')) return 'annulé';
  const mauvais = essais.find((e) => !BONNES.has(e.conclusion) && e.conclusion !== 'cancelled');
  // `inconnu` est le repli d'une conclusion VIDE autant que d'un essai absent :
  // l'API peut rendre `conclusion: null` sur un run terminé, et « échec: » sans
  // raison est le défaut que ce dépôt refuse partout ailleurs (*un refus dit
  // pourquoi*). Trouvé par la fiche qui isole `verdictDuContexte`.
  return `échec:${mauvais?.conclusion || 'inconnu'}`;
}

/** Les états d'un statut de commit, ramenés à ceux d'un check-run. */
const DEPUIS_LE_STATUT = {
  success: { statut: 'completed', conclusion: 'success' },
  failure: { statut: 'completed', conclusion: 'failure' },
  error: { statut: 'completed', conclusion: 'failure' },
  pending: { statut: 'in_progress', conclusion: '' },
};

/**
 * **L'état de la CI pour un SHA, confronté PAR NOM à la liste requise.**
 *
 * `statuses` existe parce qu'un contexte requis peut être un **statut de
 * commit** et non un check-run (une intégration tierce, un bot). Les ignorer
 * ferait passer un requis vert pour un requis absent.
 */
export function jugerLesControles({ requis, checkRuns = [], statuses = [] }) {
  const parNom = new Map();
  const ajouter = (nom, essai) => {
    if (!parNom.has(nom)) parNom.set(nom, []);
    parNom.get(nom).push(essai);
  };
  for (const r of checkRuns) {
    ajouter(r.name, { statut: r.status ?? '', conclusion: r.conclusion ?? '' });
  }
  for (const s of statuses) {
    ajouter(s.context, DEPUIS_LE_STATUT[s.state] ?? { statut: 'completed', conclusion: 'failure' });
  }

  const etats = new Map(requis.map((nom) => [nom, verdictDuContexte(parNom.get(nom) ?? [])]));
  const avec = (quoi) => [...etats].filter(([, e]) => e === quoi).map(([n]) => n).sort();

  return {
    requis: requis.length,
    totalControles: parNom.size,
    verts: avec('vert'),
    absents: avec('absent'),
    enCours: avec('en cours'),
    annules: avec('annulé'),
    echecs: [...etats]
      .filter(([, e]) => e.startsWith('échec:'))
      .map(([n, e]) => [n, e.slice('échec:'.length)])
      .sort(),
    jouesNonRequis: [...parNom.keys()].filter((n) => !etats.has(n)).sort(),
  };
}

/** Tout vert ? La seule question dont dépend le code de sortie. */
export function toutEstVert(bilan) {
  return bilan.verts.length === bilan.requis;
}

/* ══ LE LANCEUR ═══════════════════════════════════════════════════════════ */

// `stderr: 'pipe'` est délibéré : par défaut `execFileSync` HÉRITE de stderr, et
// `gh` écrivait sa propre erreur (« GraphQL: Could not resolve to a PullRequest »)
// juste avant notre message. *Un outil dit ce qui lui manque, il ne relaie pas
// l'erreur de son outil* — la phrase était écrite dix lignes plus bas, et à
// moitié fausse.
const gh = (args) =>
  execFileSync('gh', args, {
    encoding: 'utf-8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
const ghJson = (args) => JSON.parse(gh(args));
const ghSilencieux = (args, repli) => {
  try {
    return gh(args);
  } catch {
    return repli;
  }
};

function depot() {
  if (process.env.DEPOT) return process.env.DEPOT;
  // `gh repo view` hors d'un dépôt git crache « fatal: not a git repository »,
  // illisible dans la sortie d'un outil d'attente. *Un outil dit ce qui lui
  // manque, il ne relaie pas l'erreur de son outil.*
  const vu = ghSilencieux(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'], '');
  const nom = vu.trim();
  if (nom) return nom;
  console.error('dépôt inconnu : lance-moi depuis le dépôt, ou passe DEPOT=owner/nom');
  process.exit(2);
}

/** Les contextes requis, lus sur la protection de branche — jamais recopiés. */
function contextesRequis(DEPOT, base) {
  const brut = ghSilencieux(
    ['api', `repos/${DEPOT}/branches/${base}/protection/required_status_checks`, '--jq', '.contexts[]'],
    ''
  );
  const liste = brut.split('\n').map((l) => l.trim()).filter(Boolean);
  if (liste.length === 0) {
    console.error(
      `protection de « ${base} » illisible : sans la liste requise, aucun verdict n'est possible.`
    );
    process.exit(2);
  }
  return liste;
}

function etatDuSha(DEPOT, sha, requis) {
  const runs = JSON.parse(
    ghSilencieux(['api', `repos/${DEPOT}/commits/${sha}/check-runs?per_page=100`], '{}')
  );
  const statuts = JSON.parse(
    ghSilencieux(['api', `repos/${DEPOT}/commits/${sha}/status`], '{}')
  );
  return jugerLesControles({
    requis,
    checkRuns: runs.check_runs ?? [],
    statuses: statuts.statuses ?? [],
  });
}

function dors(secondes) {
  // Pause SANS dépendance et sans `await` au niveau module : un `Atomics.wait`
  // sur un entier partagé bloque le fil, ce qu'on veut ici.
  const tampon = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(tampon, 0, 0, secondes * 1000);
}

function principal(argv) {
  const pr = argv[0];
  if (!pr || !/^\d+$/.test(pr)) {
    console.error('usage : node scripts/attendre-ci.mjs <numéro de PR> [tours] [secondes]');
    process.exit(2);
  }
  const tours = Number(argv[1] ?? 90);
  const pause = Number(argv[2] ?? 20);
  const DEPOT = depot();

  let pr_ = {};
  try {
    pr_ = ghJson(['pr', 'view', '-R', DEPOT, pr, '--json', 'baseRefName,headRefOid,state']);
  } catch {
    console.error(`PR #${pr} introuvable dans ${DEPOT}`);
    process.exit(2);
  }
  const base = pr_.baseRefName;
  let sha = process.env.SHA_FORCE || pr_.headRefOid;
  const requis = contextesRequis(DEPOT, base);
  console.log(
    `PR #${pr} → ${base} · tête ${sha} · ${requis.length} contextes requis (lus sur la protection)`
  );

  let conclu = false;
  let bilan = etatDuSha(DEPOT, sha, requis);
  for (let tour = 1; tour <= tours; tour += 1) {
    if (!process.env.SHA_FORCE) {
      const tete = ghJson(['pr', 'view', '-R', DEPOT, pr, '--json', 'headRefOid']).headRefOid;
      if (tete !== sha) {
        // ② Tout ce qu'on a observé concerne un autre commit : on ne conclut
        //    pas, on recommence — et on le DIT.
        console.log(
          `↻ tour ${tour} : la tête est passée de ${sha.slice(0, 8)} à ${tete.slice(0, 8)} — l'attente repart`
        );
        sha = tete;
      }
    }
    bilan = etatDuSha(DEPOT, sha, requis);
    console.log(
      `tour ${tour} · ${bilan.totalControles} contrôles · ${bilan.verts.length}/${bilan.requis} verts` +
        ` · ${bilan.enCours.length} en cours · ${bilan.absents.length} absents` +
        ` · ${bilan.annules.length} annulés · ${bilan.echecs.length} en échec`
    );
    // On s'arrête quand tout est vert, ou dès qu'un échec est ACQUIS :
    // attendre après un échec ne le fera pas disparaître. Un requis absent ou
    // en cours fait ATTENDRE — c'est le défaut ① avec le signe opposé.
    if (toutEstVert(bilan) || bilan.echecs.length > 0) {
      conclu = true;
      break;
    }
    if (tour < tours) dors(pause);
  }

  console.log('--- verdict ---');
  console.log(`tête jugée : ${sha}`);
  console.log(`contrôles joués : ${bilan.totalControles}`);
  if (bilan.echecs.length > 0) {
    console.log('ÉCHECS :');
    for (const [nom, pourquoi] of bilan.echecs) console.log(`  ✗ ${nom} — ${pourquoi}`);
  }
  for (const [cle, titre] of [
    ['absents', 'requis JAMAIS JOUÉS (nom absent de la CI ?)'],
    ['enCours', 'requis encore EN COURS'],
    ['annules', 'requis ANNULÉS sans remplaçant'],
  ]) {
    if (bilan[cle].length > 0) {
      console.log(`${titre} :`);
      for (const nom of bilan[cle]) console.log(`  · ${nom}`);
    }
  }
  console.log(`joués non requis : ${bilan.jouesNonRequis.join(', ') || 'aucun'}`);
  // ⑤ Le compte porte sur les VERTS, jamais sur les noms présents.
  const vert = toutEstVert(bilan);
  console.log(`${bilan.verts.length}/${bilan.requis} contextes requis VERTS, confrontés par nom`);
  console.log(`VERDICT : ${vert ? 'tout vert' : 'PAS vert — voir ci-dessus'}`);

  const fin = ghJson(['pr', 'view', '-R', DEPOT, pr, '--json', 'state,mergeable,mergeStateStatus']);
  console.log(`PR : état ${fin.state} · fusionnable ${fin.mergeable} · ${fin.mergeStateStatus}`);
  // ③ `UNKNOWN` sur une PR déjà fusionnée n'est pas un conflit.
  if (fin.state === 'MERGED') console.log('PR : déjà FUSIONNÉE — « fusionnable » n’a plus de sens ici');
  if (!conclu) console.log(`⚠ sorti sur la limite de ${tours} tours, pas sur une conclusion`);

  process.exit(vert ? 0 : 1);
}

// Importé par les fiches, il n'exécute rien ; lancé en ligne de commande, il
// attend. *Un module qui agit à l'import n'est pas testable.*
if (process.argv[1] && process.argv[1].endsWith('attendre-ci.mjs')) {
  principal(process.argv.slice(2));
}
