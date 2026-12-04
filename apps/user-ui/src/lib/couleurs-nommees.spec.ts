/**
 * couleurs-nommees.spec.ts — une couleur de la palette porte son NOM (D184)
 * ==========================================================================
 * **CE QUE CETTE FICHE GARDE, et ce qu'elle ne garde pas encore.**
 *
 * Mesuré le 04/12 : `apps/user-ui/src` portait **894 couleurs en hexadécimal
 * dans 175 fichiers, 68 teintes, et aucun jeton** — la règle du dépôt (*aucune
 * couleur en dur*) violée près de neuf cents fois sur le front de référence.
 *
 * Le comptage a séparé deux maladies, et c'est sa vraie valeur :
 *
 *   ① **185 occurrences SONT la palette de Tailwind, écrites en hexadécimal.**
 *      `#0F766E` *est* `teal-700`. Elles n'ont aucun jeton à créer : elles ont
 *      déjà un nom, personne ne l'a écrit. **C'est la moitié que ce lot nettoie,
 *      et que cette fiche garde.**
 *   ② 709 occurrences sont la famille du mangue, absente de Tailwind. Elles
 *      demandent un vrai jeton — **lot 2**, et cette fiche ne les refuse donc
 *      PAS encore. *Un garde qui interdirait ce qui n'a pas de remède serait
 *      désactivé le jour même.*
 *
 * ── LA TABLE EST LUE, JAMAIS RECOPIÉE ───────────────────────────────────────
 * `tailwindcss/colors` est importé pour de vrai. Recopier les couples
 * hexadécimal → nom dans la fiche ferait une table de plus à maintenir, et elle
 * se périmerait à la prochaine montée de Tailwind sans que rien ne le dise.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import couleursDeTailwind from 'tailwindcss/colors';

const SITE = resolve(__dirname, '../..');
const SRC = join(SITE, 'src');

/**
 * **LES ALIAS DÉPRÉCIÉS SONT EXCLUS, et ce n'est pas un détail.**
 * `tailwindcss/colors` exporte encore ces cinq familles, qui renvoient les mêmes
 * hexadécimaux que `slate`, `gray`, `neutral`, `stone` et `sky` — et qui
 * **avertissent à l'import**. Une table construite naïvement aurait fait écrire
 * `text-blueGray-400` dans six fichiers : du code neuf portant un nom déprécié
 * le jour de sa naissance.
 *
 * *Quand une bibliothèque garde deux noms pour une valeur, le choix du nom est
 * une décision, pas une lecture.*
 */
const ALIAS_DEPRECIES = ['lightBlue', 'warmGray', 'trueGray', 'coolGray', 'blueGray'] as const;

/** hexadécimal (majuscules) → nom canonique, ex. `#0F766E` → `teal-700`. */
function tableDesNoms(): Map<string, string> {
  const table = new Map<string, string>();
  for (const [famille, valeur] of Object.entries(couleursDeTailwind)) {
    if ((ALIAS_DEPRECIES as readonly string[]).includes(famille)) continue;
    if (typeof valeur !== 'object' || valeur === null) continue;
    for (const [nuance, hex] of Object.entries(valeur as Record<string, unknown>)) {
      if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) continue;
      const cle = hex.toUpperCase();
      // La première famille gagne : l'ordre d'export de Tailwind est canonique.
      if (!table.has(cle)) table.set(cle, `${famille}-${nuance}`);
    }
  }
  return table;
}

/** Les six préfixes employés dans le site avec une teinte convertible. */
const PREFIXES = ['text', 'bg', 'decoration', 'fill', 'border', 'ring'] as const;
const MOTIF = new RegExp(`\\b(${PREFIXES.join('|')})-\\[(#[0-9a-fA-F]{6})\\]`, 'g');

function sourcesDuSite(): string[] {
  const out: string[] = [];
  const marche = (dossier: string): void => {
    for (const e of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, e.name);
      if (e.isDirectory()) marche(chemin);
      else if (/\.tsx?$/.test(e.name) && !/\.spec\.tsx?$/.test(e.name)) out.push(chemin);
    }
  };
  marche(SRC);
  return out;
}

const relatif = (chemin: string): string => chemin.slice(SITE.length + 1);

describe('① la table vient de Tailwind, et elle est saine', () => {
  it('elle couvre les familles réelles', () => {
    const table = tableDesNoms();
    // *Une fiche qui compte doit prouver qu'elle a compté* (A224 lot 5) : une
    // table vide rendrait tout le reste vert pour la pire des raisons.
    expect(table.size).toBeGreaterThan(200);
  });

  it('elle connaît les trois équivalences que ce lot a employées', () => {
    /**
     * Lues dans le paquet installé, pas de mémoire — c'est ce que CLAUDE.md
     * demande pour toute API tierce, et ici « l'API » est une table de valeurs.
     */
    const table = tableDesNoms();
    expect(table.get('#0F766E')).toBe('teal-700');
    expect(table.get('#B45309')).toBe('amber-700');
    expect(table.get('#2DD4BF')).toBe('teal-400');
  });

  it('elle ne propose JAMAIS un alias déprécié', () => {
    const noms = [...tableDesNoms().values()];
    for (const alias of ALIAS_DEPRECIES) {
      expect(noms.filter((n) => n.startsWith(`${alias}-`))).toHaveLength(0);
    }
    // Et le nom canonique, lui, est bien là.
    expect(tableDesNoms().get('#94A3B8')).toBe('slate-400');
  });
});

describe('② aucune couleur de la palette Tailwind n’est écrite en hexadécimal', () => {
  /** Toutes les violations du site, avec leur fichier et leur remplacement. */
  const violations = (): { fichier: string; ecrit: string; attendu: string }[] => {
    const table = tableDesNoms();
    const out: { fichier: string; ecrit: string; attendu: string }[] = [];
    for (const chemin of sourcesDuSite()) {
      const source = readFileSync(chemin, 'utf8');
      for (const m of source.matchAll(MOTIF)) {
        const nom = table.get(m[2].toUpperCase());
        if (nom) out.push({ fichier: relatif(chemin), ecrit: m[0], attendu: `${m[1]}-${nom}` });
      }
    }
    return out;
  };

  it('le balayage voit bien le site', () => {
    // Sans cela, « zéro violation » ne voudrait rien dire.
    expect(sourcesDuSite().length).toBeGreaterThan(200);
  });

  it('et il n’en trouve AUCUNE', () => {
    /**
     * **Le message d'échec porte le remplacement**, et c'est délibéré : une
     * fiche qui dit « il reste des couleurs en dur » fait rouvrir l'enquête à
     * chaque fois. Celle-ci dit quoi écrire à la place.
     */
    const trouvees = violations();
    const message = trouvees
      .slice(0, 12)
      .map((v) => `  ${v.fichier} : ${v.ecrit} → ${v.attendu}`)
      .join('\n');
    expect(trouvees.length === 0 ? '' : `\n${message}`).toBe('');
  });
});

describe('③ ce que ce lot NE garde pas encore, et c’est nommé', () => {
  it('la famille du mangue reste écrite en dur — lot 2', () => {
    /**
     * **Un garde qui interdirait ce qui n'a pas de remède serait désactivé le
     * jour même.** `#FF9900` n'existe pas dans la palette de Tailwind : il lui
     * faut un jeton (`mango`, nommé comme le mobile — arbitrage de
     * l'utilisateur), et c'est le lot suivant.
     *
     * Cette fiche **compte** la dette restante au lieu de la taire. Le jour où
     * le lot 2 passe, elle rougit — et c'est exactement ce qu'on veut : *une
     * borne qui ne bouge jamais est une borne que personne ne relit.*
     */
    const table = tableDesNoms();
    expect(table.has('#FF9900')).toBe(false);

    let restantes = 0;
    for (const chemin of sourcesDuSite()) {
      restantes += (readFileSync(chemin, 'utf8').match(/#FF9900/gi) ?? []).length;
    }
    // Mesuré le 04/12 après ce lot. Le lot 2 doit ramener ce nombre à ZÉRO, et
    // fera donc rougir cette borne : c'est le rappel, et il ne s'oublie pas.
    expect(restantes).toBeGreaterThan(300);
    expect(restantes).toBeLessThan(500);
  });

  it('les styles EN LIGNE ne sont pas touchés par ce lot, et on dit pourquoi', () => {
    /**
     * `style={{ backgroundColor: '#FF9900' }}` ne peut pas devenir une classe
     * sans changer le composant — et un lot mécanique ne change pas de
     * composant. Ils relèvent du lot 2, avec le jeton.
     */
    let enLigne = 0;
    for (const chemin of sourcesDuSite()) {
      const source = readFileSync(chemin, 'utf8');
      enLigne += (source.match(/(backgroundColor|borderColor|color)\s*:\s*["'`]#[0-9a-fA-F]{6}/g) ?? []).length;
    }
    expect(enLigne).toBeGreaterThan(0);
  });
});

describe('④ les six préfixes du balayage sont ceux que le site emploie vraiment', () => {
  it('aucun autre préfixe de couleur n’échappe au motif', () => {
    /**
     * **Le risque d'un balayage est le trou qu'il laisse**, pas le faux positif
     * (D110 : *un faux positif coûte autant qu'un trou, parce qu'on finit par
     * le désactiver* — mais un trou, lui, rassure). Cette fiche énumère TOUS
     * les préfixes employés avec un hexadécimal dans le site, et vérifie que
     * ceux qui portent une teinte de la palette sont bien dans la liste.
     */
    const table = tableDesNoms();
    const hors = new Set<string>();
    for (const chemin of sourcesDuSite()) {
      const source = readFileSync(chemin, 'utf8');
      for (const m of source.matchAll(/\b([a-z][a-z-]*)-\[(#[0-9a-fA-F]{6})\]/g)) {
        if (!table.has(m[2].toUpperCase())) continue; // mangue & co : lot 2
        if (!(PREFIXES as readonly string[]).includes(m[1])) hors.add(`${m[1]} (${m[2]})`);
      }
    }
    expect([...hors].sort()).toEqual([]);
  });
});
