/**
 * check-i18n-messages.test.mjs — les fiches du contrôle i18n (R66, R70).
 * ======================================================================
 * `node --test scripts/*.test.mjs`, ou `npm run test:scripts`.
 *
 * **Zéro dépendance** : le lanceur intégré de Node, comme `attendre-ci.test.mjs`.
 *
 * ── POURQUOI CES FICHES EXISTENT, ET POURQUOI MAINTENANT ────────────────────
 * `check-i18n-messages.mjs` **EST** le contexte requis `i18n messages (parse +
 * miroir FR/EN)` : il bloque chaque PR. **Et rien ne l'éprouvait** — R66 l'a
 * nommé comme la plus lourde des sept dettes de `scripts/`.
 *
 * **R70 a montré ce que ça coûtait.** En huit heures, R68 a écrit une fiche
 * entière (`cles-servies.spec.ts`) pour garder une règle que **ce script porte
 * déjà** — sa règle 5, « clé absente de toutes les locales » — et dans une
 * version **plus faible** sur quatre points. Son en-tête portait même la leçon
 * du namespace que j'ai mis **trois jets et 201 faux positifs** à retrouver.
 *
 * > *Un dossier qu'aucun harnais ne traverse est un dossier qu'on cesse de lire.*
 *
 * ── LA MÉTHODE : ON NE REFACTORISE PAS UNE GARDE POUR L'ÉPROUVER ────────────
 * Le script n'exporte **rien** : tout est au niveau module, et il s'exécute à
 * l'import. On pourrait en extraire les fonctions pures — **on ne le fait pas**.
 * *Altérer une garde requise pour la rendre testable, c'est changer ce qu'on
 * voulait vérifier.* Elle est donc lancée **comme la CI la lance**, dans un
 * arbre FABRIQUÉ, et on lit ce qu'elle rapporte.
 *
 * Même choix qu'`attendre-ci.test.mjs` : *on ne vérifie pas l'outil en le
 * lançant sur le vrai dépôt — il faudrait un dépôt fautif sous la main — mais en
 * lui donnant des charges fabriquées.*
 *
 * ⚠️ **Un arbre fabriqué ne peut PAS être vert**, et c'est voulu : la règle 5
 * porte un plancher (`verifiees < 200`) qu'un arbre jouet ne franchit jamais.
 * Chaque fiche demande donc **« ce problème-ci est-il rapporté ? »**, jamais
 * « la sortie est-elle vide ? ». *Une assertion sur un code de retour aurait
 * tout confondu.*
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(ICI, 'check-i18n-messages.mjs');
const LEXIQUE = readFileSync(join(ICI, 'lexique-yamba.json'), 'utf-8');

/** Un arbre minimal : deux locales, un chargeur, et le lexique RÉEL du dépôt. */
function arbre({ messages = {}, sources = {}, requestTs = null, mobile = true } = {}) {
  const racine = mkdtempSync(join(tmpdir(), 'yamba-i18n-'));
  const ecrire = (relatif, contenu) => {
    const p = join(racine, relatif);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, contenu);
  };

  // Le lexique est lu depuis `scripts/` : c'est la SOURCE UNIQUE du vocabulaire,
  // partagée avec la recette navigateur. On copie le vrai, pas une imitation.
  ecrire('scripts/lexique-yamba.json', LEXIQUE);

  // ⚠️ La règle 7 lit le CONTRAT des événements de réservation, et un chemin
  // absent fait JETER le script avant tout rapport — c'est ce qui a rougi les
  // six premières fiches de ce fichier. *Un arbre fabriqué doit porter tout ce
  // que la garde LIT, pas seulement ce qu'on veut mesurer.*
  ecrire(
    'packages/libs/api-contracts/src/booking/booking-events.schema.ts',
    'export const BOOKING_EVENT_TYPES = [\n' +
      EVENEMENTS.map((t) => `  "${t}",`).join('\n') +
      '\n] as const;\n'
  );

  for (const [chemin, contenu] of Object.entries(messages)) {
    ecrire(join('apps/user-ui/messages', chemin), JSON.stringify(contenu, null, 2));
  }
  for (const [chemin, contenu] of Object.entries(sources)) {
    ecrire(join('apps/user-ui/src', chemin), contenu);
  }
  ecrire(
    'apps/user-ui/src/i18n/request.ts',
    requestTs ??
      [
        'export default getRequestConfig(async () => {',
        '  const [common] = await Promise.all([',
        '    import(`../../messages/${locale}/common.json`),',
        '  ]);',
        '  return { messages: {',
        '      common: common.default,',
        '  } };',
        '});',
      ].join('\n')
  );

  if (mobile) {
    // Le bloc mobile ÉCHOUE si son dossier manque : on le pose, vide et miroir,
    // pour que ses erreurs à lui ne se mêlent pas à ce qu'on mesure.
    for (const l of ['fr', 'en']) {
      ecrire(`apps/mobile/messages/${l}/commun.json`, JSON.stringify({ ok: 'ok' }));
    }
    ecrire('apps/mobile/src/i18n/messages.ts', 'export const fr = { commun };\n');
  }
  return racine;
}

/** Lance la garde comme la CI la lance, et rend ce qu'elle a rapporté. */
function lancer(racine) {
  try {
    const sortie = execFileSync(process.execPath, [SCRIPT], { cwd: racine, encoding: 'utf-8' });
    return { code: 0, texte: sortie };
  } catch (err) {
    return { code: err.status ?? 1, texte: `${err.stdout ?? ''}${err.stderr ?? ''}` };
  }
}

/** Monte l'arbre, lance, démonte — un `finally`, pour ne pas laisser de dossiers. */
function verdict(options) {
  const racine = arbre(options);
  try {
    return lancer(racine);
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
}

/** Dix types suffisent : en dessous, la règle 7 crie que le contrat n'est plus lu. */
const EVENEMENTS = [
  'booking.created', 'booking.accepted', 'booking.rejected', 'booking.cancelled',
  'booking.paid', 'booking.picked_up', 'booking.delivered', 'booking.completed',
  'booking.disputed', 'booking.refunded',
];

/** Les textes que la règle 7 exige, pour que ses erreurs ne polluent pas la mesure. */
const NOTIFICATIONS = {
  copy: Object.fromEntries(
    EVENEMENTS.map((t) => [
      t.replace(/\./g, '_'),
      { SHIPPER: { title: 'T', line: 'L' }, CARRIER: { title: 'T', line: 'L' } },
    ])
  ),
};

const DEUX_LOCALES = (contenu) => ({
  'fr/common.json': contenu,
  'en/common.json': contenu,
  'fr/notifications.json': NOTIFICATIONS,
  'en/notifications.json': NOTIFICATIONS,
});

/* ══ ① LE HARNAIS LUI-MÊME ══════════════════════════════════════════════ */

test('la garde se lance et rapporte — sans quoi toutes les fiches suivantes mentent', () => {
  const { texte } = verdict({ messages: DEUX_LOCALES({ titre: 'Bonjour' }) });
  // Elle rapporte toujours QUELQUE CHOSE sur un arbre jouet (le plancher de la
  // règle 5). Ce qu'on vérifie ici, c'est qu'elle a tourné et parlé.
  assert.match(texte, /i18n check/, `la garde n'a rien dit : ${texte}`);
});

test('un dossier de messages absent est un refus net, pas un silence', () => {
  const { code, texte } = verdict({ messages: {} });
  assert.equal(code, 1);
  assert.match(texte, /Dossier introuvable|introuvable/);
});

/* ══ ② LES RÈGLES, UNE PAR UNE ══════════════════════════════════════════ */

test("règle 4 — une clé qui contient un point est refusée (next-intl rejette TOUT le namespace)", () => {
  // Le défaut réel : `"meetup.proposed"` fait échouer le namespace entier AU
  // RENDU, pas au chargement — donc une page blanche en production (#174).
  const { texte } = verdict({ messages: DEUX_LOCALES({ 'meetup.proposed': 'Proposé' }) });
  assert.match(texte, /meetup\.proposed/);
});

test('le miroir FR/EN — une clé présente d’un seul côté est rapportée', () => {
  const { texte } = verdict({
    messages: { 'fr/common.json': { a: 'A', seuleEnFr: 'ici' }, 'en/common.json': { a: 'A' } },
  });
  assert.match(texte, /seuleEnFr/);
});

test("règle 5 — une clé appelée et absente de TOUTES les locales est rapportée", () => {
  // ⛔ C'est LA règle que `cles-servies.spec.ts` (R68) dupliquait, et R70 l'a
  // supprimée. Le contre-essai est ici, à son vrai domicile.
  const { texte } = verdict({
    messages: DEUX_LOCALES({ titre: 'Bonjour' }),
    sources: {
      'components/Ecran.tsx': 'const t = useTranslations("common");\nexport const X = () => t("cleAbsente");\n',
    },
  });
  assert.match(texte, /cl[ée] absente de toutes les locales\s*:\s*common\.cleAbsente/);
});

test("règle 5 — le NAMESPACE n'est pas le nom du fichier, et la carte est lue dans request.ts", () => {
  // `trip-detail.json` est servi sous `tripDetail`. Un détecteur qui devine par
  // le nom de fichier rend des faux positifs — R68 en a compté 54 avant de lire
  // ce script, qui le faisait déjà.
  const requestTs = [
    '    import(`../../messages/${locale}/trip-detail.json`),',
    '  return { messages: {',
    '      tripDetail: tripDetail.default,',
    '  } };',
  ].join('\n');
  const { texte } = verdict({
    messages: { 'fr/trip-detail.json': { back: 'Retour' }, 'en/trip-detail.json': { back: 'Back' } },
    requestTs,
    sources: {
      'components/Vue.tsx': 'const t = useTranslations("tripDetail");\nexport const X = () => t("back");\n',
    },
  });
  // `tripDetail.back` existe : la carte a donc bien été lue. Si elle ne l'était
  // pas, la clé serait cherchée sous `trip-detail.back` et rapportée absente.
  assert.doesNotMatch(texte, /tripDetail\.back/);
});

test("règle 5 — un préfixe CONCATÉNÉ n'est pas une clé, et n'est pas rapporté", () => {
  // `t("cat." + x)` : la clé n'existe pas telle quelle et n'a pas à exister.
  // *Un garde-fou qui crie sur du code juste finit désactivé.*
  const { texte } = verdict({
    messages: DEUX_LOCALES({ cat: { a: 'A' } }),
    sources: {
      'components/Liste.tsx': 'const t = useTranslations("common");\nexport const X = (k) => t("cat." + k);\n',
    },
  });
  assert.doesNotMatch(texte, /common\.cat\./);
});

test("règle 5 — deux `t` de portées différentes sont résolus PAR PORTÉE, pas abandonnés", () => {
  // La faiblesse exacte de la copie supprimée par R70 : elle écartait le fichier
  // ENTIER dès qu'il portait deux traducteurs. Celui-ci résout chaque appel
  // selon la liaison qui le PRÉCÈDE, et ne renonce que pour un nom ambigu.
  const requestTs = [
    '    import(`../../messages/${locale}/common.json`),',
    '    import(`../../messages/${locale}/autre.json`),',
    '  return { messages: {',
    '      common: common.default,',
    '      autre: autre.default,',
    '  } };',
  ].join('\n');
  const { texte } = verdict({
    messages: {
      'fr/common.json': { premier: 'un' },
      'en/common.json': { premier: 'one' },
      'fr/autre.json': { second: 'deux' },
      'en/autre.json': { second: 'two' },
    },
    requestTs,
    sources: {
      'components/Deux.tsx': [
        'const a = useTranslations("common");',
        'export const A = () => a("premier");',
        'const b = useTranslations("autre");',
        'export const B = () => b("second");',
      ].join('\n'),
    },
  });
  assert.doesNotMatch(texte, /common\.premier/);
  assert.doesNotMatch(texte, /autre\.second/);
});

test("règle 5 — son PLANCHER parle quand le motif ne reconnaît plus les appels", () => {
  // *Un balayage qui ne balaie rien est vert pour la pire raison* : la règle 5
  // se garde elle-même en exigeant 200 clés littérales analysées. Un arbre
  // jouet ne les a pas — et c'est ce qui prouve que le plancher est vivant.
  const { texte } = verdict({ messages: DEUX_LOCALES({ titre: 'Bonjour' }) });
  assert.match(texte, /r[èe]gle 5 inop[ée]rante/);
});

test("règle 6 — un mot de rôle refusé dans une VALEUR est rapporté", () => {
  // Le rôle s'appelle « Voyageur » / « Traveler » (A144). Mesuré en recette :
  // « carrier » dans 23 chaînes anglaises. Le miroir FR/EN n'en voit rien — les
  // deux locales peuvent être également fausses.
  const { texte } = verdict({
    messages: DEUX_LOCALES({ phrase: 'Contacte le transporteur pour ton colis' }),
  });
  assert.match(texte, /transporteur|r[ôo]le refus[ée]/i);
});

test('règle 6 — le lexique vient de `scripts/lexique-yamba.json`, source unique', () => {
  // La recette navigateur (`web-voc.spec.ts`) lit LE MÊME fichier : une
  // exemption ajoutée là vaut pour la CI et pour la recette. La fiche copie le
  // vrai lexique dans l'arbre fabriqué plutôt que d'en imiter un.
  const lexique = JSON.parse(LEXIQUE);
  assert.ok(Array.isArray(lexique.fr) && lexique.fr.length > 0);
  assert.ok(Array.isArray(lexique.en) && lexique.en.length > 0);
  assert.match(lexique._lisezmoi, /SOURCE UNIQUE/);
});
