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

import { sansCommentaires, sourcePiegeuse } from '@packages/source/sans-commentaires';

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

/* ══ ④ LA LIMITE, DITE PLUTÔT QUE TUE ══════════════════════════════════ */

describe('④ ce que le module ne sait pas faire, et qu’il écrit', () => {
  it('un `/*` dans une chaîne ouvre un faux commentaire — épinglé, pas nié', () => {
    // Ce n'est pas un analyseur lexical. Le comportement est ÉPINGLÉ pour
    // qu'il ne surprenne personne : une fiche qui balaie une source inconnue
    // doit demander `sourcePiegeuse` avant de croire son dépouillage.
    const source = 'const motif = "/*";\nconst vrai = 1;\nconst fin = "*/";';
    expect(sansCommentaires(source)).not.toContain('vrai');
  });

  it('`sourcePiegeuse` nomme le cas, et sa propre limite', () => {
    expect(sourcePiegeuse('const motif = "/*";')).toBe(true);
    expect(sourcePiegeuse('const a = 1; // rien de piégeux')).toBe(false);
    // Elle est GROSSIÈRE et le dit : un déséquilibre prouve, l'équilibre non.
    expect(sourcePiegeuse('const a = "/*"; const b = "*/";')).toBe(false);
  });

  it('l’en-tête du module NOMME la limite — une limite tue est un piège', () => {
    const entete = readFileSync(MODULE, 'utf-8').slice(0, 4000);
    expect(entete).toContain('analyseur lexical');
    expect(entete).toContain('sourcePiegeuse');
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

/* ══ ⑥ LA GARDE : AUCUNE 55ᵉ COPIE ═════════════════════════════════════ */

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
    // Le dépôt en portait 570 suites au 18/12/2026.
    expect(toutes.length).toBeGreaterThan(400);
  });

  it('aucune fiche ne redéclare son propre dépouilleur', () => {
    // On vise l'USAGE (une DÉCLARATION), jamais le mot : une fiche a le droit
    // de NOMMER `sansCommentaires` — elle l'importe. Ce qui est interdit est
    // de le réécrire. Et la source est dépouillée avant d'être lue, sinon
    // cette fiche-ci rougirait sur ses propres explications (A224 lot 5).
    const fautives = toutes.filter((chemin) => {
      const source = sansCommentaires(readFileSync(chemin, 'utf-8'));
      return /\b(?:const|let|var|function)\s+sansCommentaires\b/.test(source);
    });
    expect(fautives.map((c) => c.replace(DEPOT + '/', ''))).toEqual([]);
  });

  it('toute fiche qui s’en sert l’IMPORTE de son domicile unique', () => {
    const utilisatrices = toutes.filter((chemin) =>
      sansCommentaires(readFileSync(chemin, 'utf-8')).includes('sansCommentaires'),
    );
    // Au moins les 54 d'origine, moins celles qui auraient disparu depuis.
    expect(utilisatrices.length).toBeGreaterThan(40);
    for (const chemin of utilisatrices) {
      if (chemin === __filename) continue;
      expect([chemin.replace(DEPOT + '/', ''), readFileSync(chemin, 'utf-8')]).toEqual([
        chemin.replace(DEPOT + '/', ''),
        expect.stringContaining('@packages/source/sans-commentaires'),
      ]);
    }
  });
});
