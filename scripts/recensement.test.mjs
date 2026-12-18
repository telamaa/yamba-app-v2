/**
 * recensement.test.mjs — qui, dans `scripts/`, ne regarde personne ? (R66)
 * ========================================================================
 * `node --test scripts/*.test.mjs`, ou `npm run test:scripts`.
 *
 * **Zéro dépendance** : le lanceur intégré de Node, comme `attendre-ci.test.mjs`.
 *
 * ── CE QUE CE RECENSEMENT EST, ET CE QU'IL N'EST PAS ────────────────────────
 * Ce n'est **pas un seuil de couverture**. Un seuil répond « combien de code
 * tourne » ; celui-ci répond « **quel script nobody watches** », et c'est la
 * seconde question qui a coûté cinq lots à A224. Un seuil de 80 % reste muet
 * sur le fichier entier qu'on vient d'ajouter ; une liste de scripts oubliés,
 * non.
 *
 * Chaque script de `scripts/` est donc **couvert par une fiche** ou **nommé
 * ci-dessous avec sa raison**. Deux détails portent la conception, et tous deux
 * viennent d'A224 lot 5 :
 *
 *   · **la raison est obligatoire** et doit dépasser vingt caractères — *une
 *     exception sans raison est une omission déguisée* ;
 *   · **une exception qui nomme un fichier disparu ROUGIT** — sinon elle
 *     survit à son objet et devient un mensonge silencieux.
 *
 * ── ⚠️ CE QUE CE FICHIER NE RÉSOUT PAS ──────────────────────────────────────
 * **Six scripts sur huit n'ont aucune fiche**, et ce recensement ne les écrit
 * pas. Il rend leur absence **visible et datée**. *Un trou recensé reste une
 * question ouverte ; un trou non recensé est une question fermée par erreur.*
 *
 * ✅ **La plus lourde est soldée (R70)** : `check-i18n-messages.mjs` — le contrôle
 * REQUIS `i18n messages` — a ses fiches depuis le 18/12. Et c'est **ce
 * recensement qui l'a exigé** : la fiche « une exception ne masque pas une fiche
 * qui existe », écrite le matin même, a rougi dès que la couverture est arrivée.
 * *Une exception qui survit à son objet devient un mensonge tranquille.*
 *
 * Reste la seconde : `generate-openapi.ts` **nourrit** le contrôle requis
 * `Contrats OpenAPI`, et sa raison le dit.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));

/**
 * Les scripts que `node --test` POURRAIT éprouver : du JavaScript ou du
 * TypeScript exécuté par Node. Les `.sh` et les `.py` sont hors de portée de ce
 * lanceur et sont traités à part, plus bas.
 */
const EPROUVABLES = /\.(mjs|ts)$/;

/**
 * Les scripts sans fiche, et POURQUOI — vingt caractères minimum, et le nom
 * doit désigner un fichier qui existe.
 */
const SANS_FICHE = {
  'branches-sans-pr.mjs':
    "Interroge l'API GitHub et n'a presque aucune logique pure : son verdict EST la réponse de l'API. Une fiche demanderait de simuler gh, donc d'éprouver le simulateur.",
  'build-legal-content.mjs':
    "Transforme huit markdown en un module généré ; le résultat est SUIVI dans git, donc toute dérive apparaît au diff — la garde existe déjà, ailleurs.",
  'generate-brand-icons.mjs':
    "Écrit des PNG à partir d'un SVG ; son résultat se juge à l'œil et les actifs produits sont suivis dans git.",
  'generate-openapi.ts':
    "⛔ DETTE LOURDE : nourrit le contrôle requis « Contrats OpenAPI (generate + diff) ». Le diff de la CI attrape une dérive de SORTIE, jamais une erreur de sélection des routes.",
  'generate-settings-doc.ts':
    "Rend un markdown à partir du catalogue de paramètres ; le document est suivi, donc une dérive apparaît au diff.",
  'previsualiser-emails.ts':
    "Outil de confort local (ouvre les gabarits dans un navigateur) : il ne décide rien et n'entre dans aucun parcours.",
};

/** Les scripts hors de portée de `node --test`, par langage. */
const HORS_PORTEE = {
  'build-api-reference.py': "Python : un autre lanceur, et il ne tourne dans aucun contrôle de la CI.",
  'build-doc-pdf.py': "Python : même raison, et sa sortie est un PDF jamais suivi.",
  'download-geolite2.sh': "Shell : télécharge une base externe, rien à éprouver sans le réseau.",
  'redpanda-bootstrap.sh': "Shell : pilote un conteneur, éprouvable seulement avec Docker debout.",
  'smoke-services.sh': "Shell : IL EST la vérification (il démarre les six bundles et lit leur /health).",
};

/** Les fichiers de `scripts/` à sa racine, hors fiches et hors données. */
function scripts() {
  return readdirSync(ICI)
    .filter((nom) => !nom.endsWith('.test.mjs'))
    .filter((nom) => !nom.endsWith('.json'))
    .filter((nom) => /\.(mjs|ts|sh|py)$/.test(nom))
    .sort();
}

test('le recensement a bien recensé — un balayage qui ne balaie rien est vert pour la pire raison', () => {
  const tous = scripts();
  assert.ok(tous.length >= 12, `attendu au moins 12 scripts, trouvé ${tous.length}`);
  assert.ok(tous.includes('attendre-ci.mjs'), 'le juge de CI doit être dans le recensement');
});

test('chaque script est couvert par une fiche, ou nommé avec sa raison', () => {
  const oublies = scripts().filter((nom) => {
    if (nom in SANS_FICHE || nom in HORS_PORTEE) return false;
    return !existsSync(join(ICI, `${nom.replace(EPROUVABLES, '')}.test.mjs`));
  });
  assert.deepEqual(oublies, [], `scripts oubliés : ${oublies.join(', ')}`);
});

test('une raison trop courte est une omission déguisée', () => {
  for (const [nom, raison] of [...Object.entries(SANS_FICHE), ...Object.entries(HORS_PORTEE)]) {
    assert.ok(
      raison.trim().length > 20,
      `${nom} : la raison fait ${raison.trim().length} caractères, il en faut plus de 20`,
    );
  }
});

test('une exception qui nomme un fichier disparu rougit', () => {
  // Sinon elle survit à son objet, et le recensement devient un mensonge.
  const fantomes = [...Object.keys(SANS_FICHE), ...Object.keys(HORS_PORTEE)].filter(
    (nom) => !existsSync(join(ICI, nom)),
  );
  assert.deepEqual(fantomes, [], `exceptions sans objet : ${fantomes.join(', ')}`);
});

test('et une exception ne masque pas une fiche qui existe', () => {
  // Le jour où quelqu'un écrit la fiche, l'exception doit PARTIR — sinon on
  // garde une dette écrite pour un trou comblé, le défaut corrigé au § ④ du
  // HANDOFF le 18/12 (« UserProfileView », close depuis des semaines).
  const perimees = Object.keys(SANS_FICHE).filter((nom) =>
    existsSync(join(ICI, `${nom.replace(EPROUVABLES, '')}.test.mjs`)),
  );
  assert.deepEqual(perimees, [], `exceptions périmées (la fiche existe) : ${perimees.join(', ')}`);
});

test('toute dette lourde restante est NOMMÉE comme telle', () => {
  // Un script qui nourrit un contrôle REQUIS de la CI n'est pas du même ordre
  // qu'un outil de confort local : le recensement doit le dire plutôt que de
  // les aligner.
  //
  // ✅ R70 — elles étaient DEUX. `check-i18n-messages.mjs` est couvert depuis le
  // 18/12, donc son exception a disparu, **et cette fiche a rougi en la
  // réclamant encore**. C'est le bon sens de l'échec : *une fiche qui exige
  // qu'une dette reste écrite empêche de la solder* (R55.1 ⑤, R68).
  const LOURDES = ['generate-openapi.ts'];
  for (const nom of LOURDES) {
    assert.ok(nom in SANS_FICHE, `${nom} : si sa fiche existe, retire-le de cette liste`);
    assert.match(SANS_FICHE[nom], /DETTE/, `${nom} doit porter sa gravité dans sa raison`);
  }
});
