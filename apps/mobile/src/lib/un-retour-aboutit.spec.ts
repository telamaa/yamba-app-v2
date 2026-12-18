/**
 * un-retour-aboutit.spec.ts — un retour retombe toujours quelque part (D193)
 * ==========================================================================
 * **LE DÉFAUT QUE CES FICHES EMPÊCHENT NE SE VOIT PAS EN PRODUCTION**, et c'est
 * ce qui le rend coûteux. `router.back()` sur une pile vide fait écrire à React
 * Navigation *« The action 'GO_BACK' was not handled by any navigator — this is
 * a development-only warning »*. La dernière phrase invite à classer sans
 * suite : il faut la lire à l'envers. En production l'avertissement disparaît
 * **et le retour ne se produit toujours pas**. Le membre touche le chevron,
 * rien ne bouge, rien ne lui dit pourquoi.
 *
 * Mesuré avant ce lot : `router.back()` apparaissait **79 fois dans 48
 * fichiers**, et **quatre** endroits seulement vérifiaient `canGoBack()` — les
 * quatre étant corrects. *La règle juste existait déjà, écrite quatre fois sur
 * soixante-dix-neuf.*
 *
 * Cinq gardes :
 *
 * ① **LA RÈGLE**, pure et jouable : revenir s'il y a où revenir, sinon
 *    remplacer par le repli — jamais ne rien faire.
 * ② **UN SEUL APPELANT.** Aucun `router.back()` hors du module du geste, sur
 *    les DEUX fronts. C'est ce balayage qui empêche le quatre-vingtième.
 * ③ **`BackButton` SAIT REVENIR SEUL.** `onPress` est facultatif, et les deux
 *    appelants qui le passent encore ne naviguent pas — ils ferment.
 * ④ **LE SITE AUSSI**, dans sa propre mécanique : Next n'a pas de `canGoBack`,
 *    il délègue à l'historique du navigateur.
 * ⑤ **LE VOCABULAIRE EST LE MÊME DES DEUX CÔTÉS** — c'est ce qui permet de
 *    lire une règle après avoir lu l'autre.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { REPLI_PAR_DEFAUT, gesteDeRetour } from '@/lib/retour';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const SITE = resolve(MOBILE, '../user-ui');

const lire = (racine: string, chemin: string): string => readFileSync(join(racine, chemin), 'utf8');

/** Tous les fichiers TypeScript d'un dossier, fiches exclues. */
function sources(racine: string): string[] {
  const sortie: string[] = [];
  const pile = [join(racine, 'src')];
  while (pile.length > 0) {
    const dossier = pile.pop() as string;
    for (const entree of readdirSync(dossier)) {
      if (entree === 'node_modules') continue;
      const complet = join(dossier, entree);
      if (statSync(complet).isDirectory()) pile.push(complet);
      else if (/\.tsx?$/.test(complet) && !complet.includes('.spec.')) sortie.push(complet);
    }
  }
  return sortie;
}

/** Le code, sans les commentaires — *un balayage qui lit un commentaire trouve
 *  ce qui y est écrit plutôt que ce que le produit fait* (D110). */

/* ───────────────────────────── ① la règle ───────────────────────────── */

describe('① la règle : un retour aboutit, ou il remplace', () => {
  it('revient quand il y a où revenir', () => {
    expect(gesteDeRetour(true)).toEqual({ geste: 'revenir' });
    expect(gesteDeRetour(true, '/(tabs)/activity')).toEqual({ geste: 'revenir' });
  });

  it('remplace par le repli quand la pile est vide', () => {
    expect(gesteDeRetour(false, '/(tabs)/activity')).toEqual({
      geste: 'remplacer',
      vers: '/(tabs)/activity',
    });
  });

  it("retombe sur l'accueil quand l'écran n'a nommé aucun parent", () => {
    expect(gesteDeRetour(false)).toEqual({ geste: 'remplacer', vers: REPLI_PAR_DEFAUT });
  });

  it('traite un repli vide ou blanc comme une absence, jamais comme une destination', () => {
    // Sans cela, une chaîne vide produirait une route inexistante — et le
    // membre resterait bloqué pour une raison de plus.
    for (const vide of ['', '   ', '\n']) {
      expect(gesteDeRetour(false, vide)).toEqual({ geste: 'remplacer', vers: REPLI_PAR_DEFAUT });
    }
  });

  it('délègue quand le parent est un RAPPEL et non une route', () => {
    // L'écran de notation sert deux contextes : c'est l'appelant qui sait d'où
    // l'on vient. *Une exception prévue par la règle vaut mieux qu'une
    // échappatoire autour d'elle.*
    expect(gesteDeRetour(false, () => undefined)).toEqual({ geste: 'deleguer' });
  });

  it('ne rend JAMAIS un geste qui ne fait rien', () => {
    const cas: (string | (() => void) | undefined)[] = [
      undefined, '', '  ', '/(tabs)/activity', () => undefined,
    ];
    for (const peutRevenir of [true, false]) {
      for (const repli of cas) {
        const g = gesteDeRetour(peutRevenir, repli);
        expect(['revenir', 'remplacer', 'deleguer']).toContain(g.geste);
        if (g.geste === 'remplacer') expect(g.vers.length).toBeGreaterThan(0);
      }
    }
  });

  it('le module de la règle est PUR — le harnais `node` doit le charger', () => {
    const module = lire(MOBILE, 'src/lib/retour.ts');
    expect(module).not.toMatch(/^import /m);
    expect(module).not.toMatch(/\brequire\(/);
  });
});

/* ──────────────────────── ② un seul appelant ───────────────────────── */

describe('② personne n’appelle `router.back()` en dehors du module du geste', () => {
  /**
   * Le module autorisé, par front. Toute autre occurrence est un retour qui
   * peut ne rien faire.
   */
  const AUTORISES: Record<string, string[]> = {
    mobile: ['src/lib/revenir.ts'],
    site: ['src/hooks/useRevenir.ts'],
  };

  it.each([
    ['mobile', MOBILE],
    ['site', SITE],
  ])('%s : aucun retour nu', (front, racine) => {
    const fichiers = sources(racine);
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(fichiers.length).toBeGreaterThan(50);

    const fautifs: string[] = [];
    for (const chemin of fichiers) {
      const relatif = chemin.slice(racine.length + 1);
      if (AUTORISES[front].includes(relatif)) continue;
      if (/\brouter\.back\(\)/.test(sansCommentaires(readFileSync(chemin, 'utf8')))) fautifs.push(relatif);
    }
    expect(fautifs).toEqual([]);
  });

  it('et le module autorisé existe bien — sinon la garde ne garde rien', () => {
    expect(lire(MOBILE, 'src/lib/revenir.ts')).toMatch(/router\.back\(\)/);
    expect(lire(SITE, 'src/hooks/useRevenir.ts')).toMatch(/router\.back\(\)/);
  });

  it('`canGoBack()` ne se réécrit nulle part à la main, côté téléphone', () => {
    // La question « puis-je revenir ? » n'a qu'un endroit où se poser.
    const fautifs = sources(MOBILE)
      .filter((c) => c.slice(MOBILE.length + 1) !== 'src/lib/revenir.ts')
      .filter((c) => /\bcanGoBack\(\)/.test(sansCommentaires(readFileSync(c, 'utf8'))))
      .map((c) => c.slice(MOBILE.length + 1));
    expect(fautifs).toEqual([]);
  });
});

/* ─────────────────── ③ le bouton sait revenir seul ─────────────────── */

describe('③ `BackButton` revient sans qu’on le lui dise', () => {
  const bouton = lire(MOBILE, 'src/components/back-button.tsx');

  it('`onPress` est FACULTATIF', () => {
    /**
     * D105 avait retiré la prop `size` en écrivant *« une charte ne se défait
     * pas par malveillance, elle se défait par une prop de trop »*, puis avait
     * gardé un `onPress` libre : **25 de ses 29 appelants y écrivaient la même
     * ligne nue**. *Une prop qui reçoit vingt-cinq fois la même valeur n'est
     * pas une prop, c'est un défaut d'implémentation déplacé chez l'appelant.*
     */
    expect(sansCommentaires(bouton)).toMatch(/onPress\?\s*:\s*\(\)\s*=>\s*void/);
  });

  it('il accepte un `repli` et se branche sur le geste partagé', () => {
    expect(sansCommentaires(bouton)).toMatch(/repli\?\s*:\s*string/);
    expect(sansCommentaires(bouton)).toMatch(/revenir\(repli\)/);
  });

  it("les seuls appelants qui passent encore `onPress` ne naviguent pas", () => {
    /**
     * La porte d'identité (`onDismiss`, D104) et le sélecteur de ville
     * (`onCloseAction`) ferment une incrustation dont le parent décide. *Un
     * bouton qui ferme n'est pas un bouton qui revient.*
     */
    const attendus = new Set(['src/components/identity-gate.tsx', 'src/components/city-picker.tsx']);
    const avecOnPress = new Set<string>();
    for (const chemin of sources(MOBILE)) {
      const source = sansCommentaires(readFileSync(chemin, 'utf8'));
      for (const balise of source.matchAll(/<BackButton\b[\s\S]{0,300}?\/>/g)) {
        if (/\sonPress=/.test(balise[0])) avecOnPress.add(chemin.slice(MOBILE.length + 1));
      }
    }
    expect([...avecOnPress].sort()).toEqual([...attendus].sort());
  });
});

/* ──────────────────────────── ④ le site ────────────────────────────── */

describe('④ le site retombe aussi quelque part, dans sa propre mécanique', () => {
  const regle = lire(SITE, 'src/lib/revenir.ts');

  it("la règle du site est pure, et elle dit ce qu'elle ne sait pas", () => {
    expect(regle).not.toMatch(/^import /m);
    // `history.length` est une condition SUFFISANTE, pas nécessaire : la fiche
    // épingle que la limite est écrite, pour qu'on ne la redécouvre pas comme
    // un défaut.
    expect(regle).toMatch(/suffisante et non nécessaire/);
  });

  it("la règle du site traite les trois cas, et elle est jouée CHEZ LUI", () => {
    /**
     * On LIT l'autre front, on ne l'importe pas : *un `import` à travers une
     * frontière de projet Nx est une dépendance de build* (D93). Le
     * comportement de cette règle est joué par `apps/user-ui/src/lib/revenir.spec.ts`
     * — ici on vérifie seulement qu'elle couvre bien les trois cas, pour qu'un
     * front ne perde pas en silence ce que l'autre garde.
     */
    expect(regle).toMatch(/historique <= 1/);
    expect(regle).toMatch(/geste:\s*["']aller["']/);
    expect(regle).toMatch(/geste:\s*["']revenir["']/);
    expect(regle).toMatch(/typeof historique === "number"/);
  });

  it('le hook emploie le routeur LOCALISÉ — sinon le repli perd la langue', () => {
    /**
     * `localePrefix` vaut `"always"` : une URL sans `/fr` ou `/en` ne répond
     * pas. Les trois appelants n'importaient pas le même routeur, et l'écart
     * ne se voyait pas tant que personne ne poussait d'URL.
     */
    const hook = lire(SITE, 'src/hooks/useRevenir.ts');
    expect(hook).toMatch(/useRouter\s*\}\s*from\s*["']@\/i18n\/navigation["']/);
    expect(hook).not.toMatch(/from\s*["']next\/navigation["']/);
  });
});

/* ───────────────────── ⑤ le même vocabulaire ───────────────────────── */

describe('⑤ les deux fronts nomment la même chose pareil', () => {
  it('les deux règles s’appellent `gesteDeRetour` et rendent un `geste`', () => {
    // On partage le VOCABULAIRE, pas le code : les signaux diffèrent
    // (`canGoBack()` ici, `history.length` là) et c'est assumé.
    for (const [racine, chemin] of [
      [MOBILE, 'src/lib/retour.ts'],
      [SITE, 'src/lib/revenir.ts'],
    ] as const) {
      const source = lire(racine, chemin);
      expect(source).toMatch(/export function gesteDeRetour\(/);
      expect(source).toMatch(/geste:\s*['"]revenir['"]/);
    }
  });

  it('chaque front nomme ses replis une fois, et pas dans ses écrans', () => {
    expect(lire(MOBILE, 'src/lib/retour.ts')).toMatch(/export const REPLI_PAR_DEFAUT/);
    expect(lire(SITE, 'src/lib/revenir.ts')).toMatch(/export const REPLIS/);
  });
});
