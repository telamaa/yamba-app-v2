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
 * **Cinq scripts sur huit n'ont aucune fiche**, et ce recensement ne les écrit
 * pas. Il rend leur absence **visible et datée**. *Un trou recensé reste une
 * question ouverte ; un trou non recensé est une question fermée par erreur.*
 *
 * ✅ **LES DEUX DETTES LOURDES SONT SOLDÉES, LE 18/12, ET C'EST CE RECENSEMENT
 * QUI LES A EXIGÉES** — l'une après l'autre, en rougissant chaque fois que sa
 * couverture arrivait :
 *
 *   · `check-i18n-messages.mjs` (R70) — le contrôle REQUIS `i18n messages` ;
 *   · `generate-openapi.ts` (R71) — il nourrit `Contrats OpenAPI`.
 *
 * *Une exception qui survit à son objet devient un mensonge tranquille*, et la
 * fiche « une exception ne masque pas une fiche qui existe », écrite le matin
 * même, l'a dit deux fois dans la journée. **Les cinq qui restent sont des
 * outils de confort ou des sorties suivies par git** — aucune ne nourrit un
 * contrôle de la CI.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, existsSync, readFileSync } from 'node:fs';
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

test('plus aucune exception ne porte le mot DETTE — les deux lourdes sont soldées', () => {
  /**
   * ⚠️ **CETTE FICHE A CHANGÉ DE NATURE, ET C'EST LE TROISIÈME ACTE.**
   *
   * Elle exigeait d'abord que les **deux** scripts nourrissant un contrôle
   * REQUIS portent le mot « DETTE » dans leur raison. R70 en a couvert un
   * (`check-i18n-messages.mjs`) : elle a rougi **en réclamant encore son
   * exception**. R71 a couvert l'autre (`generate-openapi.ts`) : la liste est
   * devenue **vide**, et *une boucle sur une liste vide est verte pour la pire
   * des raisons.*
   *
   * Elle demande donc désormais l'**inverse** : qu'aucune exception ne porte
   * plus ce mot. Le jour où une nouvelle dette lourde apparaît, on la déclare —
   * et cette fiche rougit, ce qui est exactement son rôle.
   *
   * *Une fiche qui exige qu'une dette reste écrite empêche de la solder*
   * (R55.1 ⑤, R68, R70). **Quand une garde n'a plus d'objet, on change sa
   * nature — on ne la laisse pas boucler sur rien.**
   */
  const lourdes = Object.entries(SANS_FICHE).filter(([, raison]) => /DETTE/.test(raison));
  assert.deepEqual(lourdes.map(([nom]) => nom), [],
    'une dette lourde est déclarée : couvre-la, ou assume-la en retirant cette fiche');
});

/**
 * ⛔ AUCUN SCRIPT ÉPROUVÉ NE PORTE UN `import` STATIQUE DE PAQUET (R75.2).
 * ======================================================================
 * **Le job `Fiches des scripts (node --test)` tourne délibérément SANS
 * `npm ci`** — c'est le modèle d'`i18n-messages`, choisi par R66 pour qu'il
 * dure quelques secondes. Il n'a donc **aucun `node_modules`**.
 *
 * Conséquence, mesurée sur la PR **#803** : un `import { MongoClient } from
 * "mongodb"` en tête de `vues-decisionnelles.mjs` a fait échouer le contrôle
 * avec `ERR_MODULE_NOT_FOUND`, alors que **les 90 fiches étaient vertes sur le
 * poste**. *Une fiche verte sur mon poste n'est pas une fiche verte en CI* —
 * frère de « un build vert n'est pas un service démarré », et de D351, où
 * 10 211 fiches étaient vertes parce que jest charge sa propre copie de
 * `minimatch`.
 *
 * ⚠️ **La correction ponctuelle ne suffisait pas** : le prochain script
 * retomberait dedans. La règle est donc posée pour TOUS — un paquet se charge
 * par `await import(...)` **au point d'emploi**, jamais en tête de fichier.
 * *Ce qui empêche la répétition est la structure, pas la mémoire.*
 */
test('aucun script éprouvé ne porte un `import` statique de paquet', () => {
  const fautifs = [];
  for (const nom of scripts()) {
    if (!nom.endsWith('.mjs')) continue; // seuls les .mjs sont chargés par node --test
    const source = readFileSync(join(ICI, nom), 'utf8');
    for (const ligne of source.split('\n')) {
      const m = /^import\s[^'"]*from\s+['"]([^'"]+)['"]/.exec(ligne.trim());
      if (!m) continue;
      const cible = m[1];
      // Les modules intégrés et les chemins relatifs sont toujours résolubles.
      if (cible.startsWith('node:') || cible.startsWith('.') || cible.startsWith('/')) continue;
      fautifs.push(`${nom} → ${cible}`);
    }
  }
  assert.deepEqual(fautifs, [],
    'ce job n\'installe aucune dépendance : charge le paquet par `await import(...)` au point d\'emploi');
});
