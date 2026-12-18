/**
 * sans-commentaires.spec.ts — le dépouilleur unique, et la garde qui l'impose (R64).
 * ==================================================================================
 * Cette fiche a deux moitiés, et la seconde est la plus importante.
 *
 * ① **Le dépouilleur fait ce qu'il dit.** Un outil qui dépouille mal est pire
 *    qu'un outil absent, parce qu'il RASSURE — et ici il rassurerait 54 fiches
 *    d'un coup. Chaque règle est épinglée, et chacun des quatre motifs
 *    historiques est rejoué en CONTRE-ESSAI : la fiche montre ce que l'ancien
 *    motif ratait, au lieu d'affirmer qu'il ratait quelque chose.
 *
 * ② **Aucune 55ᵉ copie ne peut entrer.** Sans cette garde, la dette se
 *    reconstitue une fiche à la fois : c'est exactement comme ça qu'elle est
 *    née. *Une source de vérité que l'on n'importe pas est un commentaire*
 *    (D110) — le balayage est ce qui oblige à s'en servir.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { sansCommentaires } from '@packages/source/sans-commentaires';

const DEPOT = resolve(__dirname, '../../../../..');
const MODULE = join(DEPOT, 'packages/libs/source/sans-commentaires.ts');

/* ══ ① LES QUATRE RÈGLES ═══════════════════════════════════════════════ */

describe('① ce que le dépouilleur retire', () => {
  it('le commentaire de bloc part, et laisse un ESPACE à sa place', () => {
    // La règle ③ du module : `''` recollerait les deux jetons, et un jeton
    // recollé peut CRÉER une fausse correspondance autant qu'en détruire une.
    expect(sansCommentaires('foo/* ceci */bar')).toBe('foo bar');
  });

  it('le JSDoc est un commentaire de bloc comme un autre', () => {
    // Deux fiches ne visaient QUE `/**`, donc un `/* … */` ordinaire survivait.
    expect(sansCommentaires('a/** doc */b').trim()).toBe('a b');
    expect(sansCommentaires('a/* simple */b').trim()).toBe('a b');
  });

  it('le commentaire JSX part AVEC ses accolades', () => {
    // Retirer `/* … */` avant `{…}` laisserait une paire d'accolades orpheline,
    // que le texte dépouillé donnerait à lire comme une expression JSX vide.
    const depouille = sansCommentaires('<div>{/* un mot */}</div>');
    expect(depouille).not.toContain('{');
    expect(depouille).not.toContain('}');
  });

  it('⛔ une accolade suivie d’un SAUT DE LIGNE puis d’un bloc n’est pas du JSX', () => {
    // La régression la plus chère du lot, et c'est une fiche EXISTANTE qui l'a
    // dite — mes vingt et une étaient vertes. Avec `\s*` entre `{` et `/*`, le
    // motif voyait un commentaire JSX dans toute accolade suivie d'un bloc de
    // documentation, et courait jusqu'au premier `*/` suivi d'une accolade
    // fermante : `CityAutocomplete.tsx` tombait de 29 634 à 5 654 caractères.
    const source = [
      'export default function Composant({',
      '  /** une prop documentée */',
      '  valeur,',
      '}: Props) {',
      '  return <Balise />;',
      '}',
    ].join('\n');
    expect(sansCommentaires(source)).toContain('<Balise />');
    expect(sansCommentaires(source)).toContain('valeur,');
    expect(sansCommentaires(source)).not.toContain('une prop documentée');
  });

  it('le commentaire qui occupe toute la ligne part', () => {
    expect(sansCommentaires('  // tout seul\nconst a = 1;')).toContain('const a = 1;');
    expect(sansCommentaires('  // tout seul\nconst a = 1;')).not.toContain('tout seul');
  });

  it('le commentaire de FIN de ligne part aussi — 30 motifs le laissaient', () => {
    // `/^[ \t]*\/\/.*$/gm` n'attrape que celui qui commence la ligne. Un
    // `const a = 1; // explication` gardait donc son explication, et une fiche
    // qui cherche un mot interdit le trouvait dans le commentaire qui
    // l'explique — le défaut nommé six fois en un mois.
    expect(sansCommentaires('const a = 1; // explication')).not.toContain('explication');
  });
});

describe('② ce que le dépouilleur NE retire PAS', () => {
  it('⛔ une URL survit — c’est la régression à ne jamais rejouer', () => {
    // Cinq fiches portaient `/\/\/.*$/gm`, sans ancre : il coupe au `//` du
    // protocole et emporte tout ce qui suit. Une fiche qui vérifie qu'un lien
    // est absolu et en https était alors aveuglée par son propre dépouilleur.
    const source = 'const lien = "https://yamba.app/legal/cgv";';
    expect(sansCommentaires(source)).toBe(source);
  });

  it('une URL en fin de ligne survit, commentaire ou pas', () => {
    expect(sansCommentaires('fetch("http://localhost:8080/api"); // appel')).toContain(
      'http://localhost:8080/api',
    );
    expect(sansCommentaires('fetch("http://localhost:8080/api"); // appel')).not.toContain('appel');
  });

  it('⛔ un `//` après un GUILLEMET survit — mesuré sur un fichier de sécurité', () => {
    // `apps/user-ui/src/lib/auth/safe-redirect.ts` refuse les redirections
    // ouvertes en testant `value.startsWith("//")`. La seule garde `[^:]`
    // laissait passer le `"`, et la ligne devenait `…startsWith(" ` : toute
    // fiche cherchant cette protection ne la trouvait plus. Un faux négatif
    // laisse un commentaire ; un faux positif MUTILE le code.
    const source = 'if (value.startsWith("//") || value.includes("://")) return null;';
    expect(sansCommentaires(source)).toBe(source);
  });

  it('le saut de ligne survit — 16 motifs l’avalaient', () => {
    // `\s` contient `\n` : `/^\s*\/\/.*$/gm` mange le saut de ligne qui
    // PRÉCÈDE le commentaire, et recolle deux lignes. Une fiche qui compte des
    // lignes compte alors faux, sans rien dire.
    //
    // ⚠️ Le cas doit porter une LIGNE VIDE avant le commentaire : c'est le seul
    // endroit où `\s*` a un saut de ligne à manger. Mon premier jet écrivait un
    // commentaire collé à la ligne précédente — les deux motifs rendaient 3,
    // et le contre-essai de ③ est parti au ROUGE en me le disant. *Un
    // contre-essai qui ne rougit pas ne dit pas que le code est juste ; un
    // contre-essai qui rougit peut aussi dire que la DÉMONSTRATION est fausse.*
    const lignes = sansCommentaires('const a = 1;\n\n// milieu\nconst b = 2;').split('\n');
    expect(lignes).toHaveLength(4);
  });

  it('le code hors commentaire est rendu intact', () => {
    const source = 'export const MAX = 60;\nexport const MIN = 1;\n';
    expect(sansCommentaires(source)).toBe(source);
  });
});

/* ══ ③ LES CONTRE-ESSAIS : CE QUE CHAQUE ANCIEN MOTIF RATAIT ════════════ */

describe('③ les quatre motifs historiques, rejoués sur le cas qui les prend en défaut', () => {
  /** Les motifs tels qu'ils étaient écrits dans les fiches, au 18/12/2026. */
  const ANCIENS = {
    'ancre stricte (30 fiches)': (s: string) =>
      s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, ''),
    'ancre \\s (16 fiches)': (s: string) =>
      s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''),
    'sans ancre (5 fiches)': (s: string) =>
      s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''),
    'JSDoc seul (2 fiches)': (s: string) =>
      s.replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''),
  };

  it('⛔ « sans ancre » détruit l’URL, le nouveau non', () => {
    const source = 'const lien = "https://yamba.app";';
    expect(ANCIENS['sans ancre (5 fiches)'](source)).not.toContain('yamba.app');
    expect(sansCommentaires(source)).toContain('yamba.app');
  });

  it('⛔ « ancre stricte » garde le commentaire de fin de ligne, le nouveau non', () => {
    const source = 'const r = ROLE; // ici on explique le mot interdit : transporteur';
    expect(ANCIENS['ancre stricte (30 fiches)'](source)).toContain('transporteur');
    expect(sansCommentaires(source)).not.toContain('transporteur');
  });

  it('⛔ « ancre \\s » recolle deux lignes, le nouveau non', () => {
    // La ligne vide est le cœur du cas, pas un ornement : voir ② pour
    // pourquoi un commentaire collé ne distingue PAS les deux motifs.
    const source = 'const a = 1;\n\n// milieu\nconst b = 2;';
    expect(ANCIENS['ancre \\s (16 fiches)'](source).split('\n')).toHaveLength(3);
    expect(sansCommentaires(source).split('\n')).toHaveLength(4);
  });

  it('⛔ « JSDoc seul » laisse passer un bandeau de section, le nouveau non', () => {
    // Et ce dépôt écrit ses bandeaux exactement comme ça.
    const source = '/* ══ le mot interdit : transporteur ══ */\nconst a = 1;';
    expect(ANCIENS['JSDoc seul (2 fiches)'](source)).toContain('transporteur');
    expect(sansCommentaires(source)).not.toContain('transporteur');
  });

  it('⛔ AUCUN des quatre ne retire le commentaire JSX en entier', () => {
    const source = '<p>{/* le mot interdit : transporteur */}</p>';
    for (const [nom, ancien] of Object.entries(ANCIENS)) {
      // Le texte du commentaire part parfois, mais les accolades restent.
      expect([nom, ancien(source).includes('{')]).toEqual([nom, true]);
    }
    expect(sansCommentaires(source)).not.toContain('{');
  });
});

/* ══ ④ LA LIMITE QUI N'EXISTE PLUS, ET CELLE QUI RESTE ═════════════════ */

describe('④ les chaînes sont inviolables — la limite a été RETIRÉE, pas documentée', () => {
  it('⛔ `value.startsWith("//")` survit — mesuré sur un fichier de sécurité', () => {
    // `apps/user-ui/src/lib/auth/safe-redirect.ts` refuse les redirections
    // ouvertes par ce test. Un dépouilleur à expressions régulières coupait au
    // `//` et la ligne devenait `…startsWith(" ` : toute fiche cherchant cette
    // protection ne la trouvait plus.
    const source = 'if (value.startsWith("//") || value.includes("://")) return null;';
    expect(sansCommentaires(source)).toBe(source);
  });

  it('⛔ un `/*` dans une chaîne n’ouvre PLUS un faux commentaire', () => {
    // Le premier jet de ce module documentait fièrement ce défaut comme une
    // « limite assumée, qu'aucune fiche ne rencontre ». Le dépôt portait un
    // démenti en SEPT exemplaires : sept fiches avaient écrit le parcours
    // caractère par caractère, parce qu'elles en avaient besoin.
    // *Une limite qu'on documente sans la mesurer est une limite qu'on invente.*
    const source = 'const motif = "/*";\nconst vrai = 1;\nconst fin = "*/";';
    expect(sansCommentaires(source)).toBe(source);
  });

  it('un gabarit et une apostrophe sont des chaînes comme les autres', () => {
    expect(sansCommentaires('const a = `http://x // y`;')).toBe('const a = `http://x // y`;');
    expect(sansCommentaires("const a = '// pas un commentaire';")).toBe(
      "const a = '// pas un commentaire';",
    );
  });

  it('un guillemet ÉCHAPPÉ ne ferme pas la chaîne', () => {
    // Sans la règle de l'échappement, `"\\""` fermerait la chaîne sur son
    // propre guillemet et tout le reste du fichier serait lu hors chaîne.
    const source = 'const a = "il dit \\"// bonjour\\"";';
    expect(sansCommentaires(source)).toBe(source);
  });

  it('⛔ UN LITTÉRAL D’EXPRESSION RÉGULIÈRE N’EST PAS UNE CHAÎNE — le défaut des SEPT', () => {
    // `apps/mobile/src/lib/export-de-mes-donnees.ts:105` écrit
    // `/filename="([^"]*)"/.exec(…)`. Un parcours qui ne connaît que les
    // chaînes y voit une ouverture jamais refermée : tout le reste du fichier
    // devient « contenu de chaîne » et plus rien n'y est dépouillé.
    //
    // ⚠️ Les SEPT lexeurs que ce module remplace portaient tous ce défaut, et
    // aucune de leurs fiches ne le montrait — *chacune ne lisait que SES
    // fichiers.* C'est le regroupement qui l'a rendu visible, et c'est
    // `export-de-mes-donnees.spec.ts` qui est partie au rouge en le disant.
    const source = [
      'const entre = /filename="([^"]*)"/.exec(disposition);',
      '/** un commentaire qui vient APRÈS le littéral */',
      'const a = 1;',
    ].join('\n');
    const nu = sansCommentaires(source);
    expect(nu).toContain('/filename="([^"]*)"/');
    expect(nu).not.toContain('un commentaire qui vient APRÈS');
  });

  it('une classe de caractères met le `/` en sommeil, et les drapeaux suivent', () => {
    expect(sansCommentaires('const r = /[/]/g; // note')).toBe('const r = /[/]/g; ');
  });

  it('une DIVISION n’est pas un littéral — c’est le jeton précédent qui tranche', () => {
    // Après une valeur (identifiant, nombre, `)`, `]`), un `/` divise.
    expect(sansCommentaires('const x = total / 2; // note')).toBe('const x = total / 2; ');
    expect(sansCommentaires('const x = f(a) / b; // note')).toBe('const x = f(a) / b; ');
  });

  it('⛔ LES DEUX LIMITES QUI RESTENT sont ÉPINGLÉES, et dites dans l’en-tête', () => {
    // Pourquoi des cas et non un balayage : un balayage sain exigerait
    // l'analyseur COMPLET de TypeScript. Trois harnais ont été essayés sur les
    // 1 957 fichiers du dépôt — plages de commentaires, flux de jetons,
    // re-analyse du résultat — et les trois rendaient des faux positifs (38 à
    // 765), tous nés de la même cause : un analyseur BRUT ne sait lire ni le
    // JSX ni un gabarit `${…}`. *Un balayage à faux positifs finit désactivé ;
    // mieux vaut un cas qui dit vrai qu'un balayage qu'on ne croit plus.*
    const entete = readFileSync(MODULE, 'utf-8').slice(0, 6000);
    expect(entete).toContain('CE QUI RESTE HORS DE PORTÉE');
    expect(entete).toContain('gabarit');
  });
});

/* ══ ⑤ LE MODULE RESTE PARTAGEABLE ═════════════════════════════════════ */

describe('⑤ le module reste PUR', () => {
  it('aucun `import` — sinon les deux harnais `node` ne peuvent pas le charger', () => {
    // A223 / A224 : les harnais du site et du téléphone tournent sans rendu.
    // Un module qu'ils ne peuvent pas charger est un module qu'ils ne peuvent
    // pas partager, et la dette renaît projet par projet.
    expect(/^\s*import\s/m.test(readFileSync(MODULE, 'utf-8'))).toBe(false);
  });
});

/* ══ ⑥ LA GARDE : AUCUNE COPIE, SOUS AUCUN NOM ═════════════════════════ */

/**
 * Ce qui FAIT un dépouilleur, quel que soit le nom de la variable qui le porte.
 *
 * Les deux `.replace` qui citent un délimiteur de commentaire **sans dépouiller**
 * ne sont pas visés : `https?:\/\/\S+` retire des URL, et `\/\*\*|\*\/` ne
 * retire que les délimiteurs — il EXTRAIT le texte d'un commentaire au lieu de
 * l'enlever. *Un faux positif dans un balayage coûte autant qu'un trou, parce
 * qu'on finit par le désactiver.*
 */
const MOTIFS_DE_DEPOUILLAGE = [
  /\.replace\(\s*\/\\\/\\\*\[\\s\\S\]/, //  /\/\*[\s\S]*?\*\//g
  /\.replace\(\s*\/\\\{\\\/\\\*/, //          /\{\/\*…\*\/\}/g
  /\.replace\(\s*\/\\\{\\s\*\\\/\\\*/, //    /\{\s*\/\*…/g
  /\.replace\(\s*\/\^\[ \\t\]\*\\\/\\\//, //  /^[ \t]*\/\/.*$/gm
  /\.replace\(\s*\/\^\\s\*\\\/\\\//, //        /^\s*\/\/.*$/gm
  /\.replace\(\s*\/\\\/\\\/\[\^\\n\]/, //     /\/\/[^\n]*/g
  /\.replace\(\s*\/\\\/\\\/\.\*\$/, //          /\/\/.*$/gm
  /\.replace\(\s*\/\(\^\|\[\^:/, //              /(^|[^:…])\/\/…/gm
  /\.replace\(\s*\/\(\?<!\[:/, //                 /(?<![:"'])\/\/…/g
  /\.replace\(\s*\/\(\^\|\[\\s\{\(\]\)\\\/\\\*/, // /(^|[\s{(])\/\*…/g
];


/** Toutes les fiches du dépôt, tous projets confondus. */
function fiches(): string[] {
  const trouvees: string[] = [];
  const descendre = (dossier: string): void => {
    for (const nom of readdirSync(dossier)) {
      if (nom === 'node_modules' || nom === 'dist' || nom === 'out-tsc') continue;
      const chemin = join(dossier, nom);
      if (statSync(chemin).isDirectory()) descendre(chemin);
      else if (/\.spec\.tsx?$/.test(nom)) trouvees.push(chemin);
    }
  };
  for (const projet of readdirSync(join(DEPOT, 'apps'))) {
    const src = join(DEPOT, 'apps', projet, 'src');
    try {
      if (statSync(src).isDirectory()) descendre(src);
    } catch {
      /* un projet sans `src` : rien à balayer */
    }
  }
  return trouvees;
}

describe('⑥ le dépouilleur n’a qu’un domicile', () => {
  const toutes = fiches();

  it('le balayage a bien balayé — une fiche qui compte prouve qu’elle a compté', () => {
    // Sans ce plancher, un chemin faux rendrait la garde VERTE sur zéro fiche.
    expect(toutes.length).toBeGreaterThan(400);
  });

  it('aucune fiche ne redéclare un dépouilleur, sous AUCUN nom', () => {
    // ⚠️ La garde vise la DÉCLARATION, et elle a dû l'apprendre trois fois.
    // Le recensement d'origine cherchait `const sansCommentaires` : il a raté
    // un dépouilleur nommé `code`, puis TRENTE déclarés en `function`, puis
    // les vingt-deux autres noms (`nu` à lui seul en portait 60).
    // *On vise un usage, jamais une orthographe* — ici l'usage est le MOTIF.
    const fautives = toutes.filter((chemin) => {
      if (chemin === __filename) return false;
      return MOTIFS_DE_DEPOUILLAGE.some((m) => m.test(readFileSync(chemin, 'utf-8')));
    });
    expect(fautives.map((c) => c.replace(DEPOT + '/', ''))).toEqual([]);
  });

  it('…et la garde se prouve sur un cas fabriqué, sinon elle ne garde rien', () => {
    // Contre-essai : une garde qui ne rougit jamais est indiscernable d'une
    // garde absente. On lui donne les quatre formes historiques.
    const faux = [
      `const nu = (s) => s.replace(/\\/\\*[\\s\\S]*?\\*\\//g, '');`,
      `function code(s) { return s.replace(/^[ \\t]*\\/\\/.*$/gm, ''); }`,
      `const src = x.replace(/\\{\\/\\*[\\s\\S]*?\\*\\/\\}/g, '');`,
      `const nu = s.replace(/\\/\\/[^\\n]*/g, ' ');`,
    ];
    for (const cas of faux) {
      expect([cas, MOTIFS_DE_DEPOUILLAGE.some((m) => m.test(cas))]).toEqual([cas, true]);
    }
    // …et elle laisse passer les deux `.replace` qui ne dépouillent RIEN.
    for (const legitime of [
      `const sansLiens = s.replace(/https?:\\/\\/\\S+/g, "");`,
      `const texte = s.replace(/\\/\\*\\*|\\*\\//g, "");`,
    ]) {
      expect([legitime, MOTIFS_DE_DEPOUILLAGE.some((m) => m.test(legitime))]).toEqual([
        legitime,
        false,
      ]);
    }
  });

  it('toute fiche qui s’en sert l’IMPORTE de son domicile unique', () => {
    const utilisatrices = toutes.filter(
      (chemin) =>
        chemin !== __filename &&
        sansCommentaires(readFileSync(chemin, 'utf-8')).includes('sansCommentaires'),
    );
    // Les 189 d'origine, moins celles qui auraient disparu depuis.
    expect(utilisatrices.length).toBeGreaterThan(150);
    for (const chemin of utilisatrices) {
      expect([chemin.replace(DEPOT + '/', ''), readFileSync(chemin, 'utf-8')]).toEqual([
        chemin.replace(DEPOT + '/', ''),
        expect.stringContaining('@packages/source/sans-commentaires'),
      ]);
    }
  });
});
