/**
 * ne-pas-conclure-avant-de-savoir.spec.ts — **R18.5**, la garde structurelle
 * ===========================================================================
 * `issue-de-la-session.spec.ts` éprouve la **règle**. Celle-ci garde les **trois
 * endroits** qui la rendent vraie dans l'application — et le troisième est une
 * découverte de ce lot.
 *
 * ── CE QUE LE BALAYAGE A TROUVÉ, ET POURQUOI IL N'Y A PAS SIX DÉFAUTS ───────
 * Six endroits testent `status !== 'authenticated'` **sans** garde `loading` :
 * deux bascules de favori qui poussent vers `/login`, une branche de rendu du
 * signalement, et trois retours anticipés inoffensifs.
 *
 * Aucun n'est un défaut, et la raison est **structurelle** : `_layout.tsx` pose
 * un voile plein écran pendant `'loading'`, avec `pointerEvents: 'auto'` et un
 * `zIndex` au-dessus de tout. **Aucune touche n'atteint un écran avant que la
 * session soit décidée.**
 *
 * > *Une protection implicite protège jusqu'au jour où quelqu'un la retire sans
 * > savoir qu'elle protégeait.* D'où la troisième fiche : elle épingle le voile,
 * > pas les six consommateurs.
 *
 * Elles lisent les fichiers au `readFileSync`, jamais par un `import` (A223 :
 * ces modules tirent `react-native`, que le harnais `node` ne sait pas charger).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SRC = resolve(__dirname, '..');
const lire = (...morceaux: string[]) => readFileSync(join(SRC, ...morceaux), 'utf8');

/** Dépouille les commentaires sans toucher aux chaînes (la leçon d'A226). */
function sansCommentaires(source: string): string {
  let sortie = '';
  let i = 0;
  let chaine: string | null = null;
  while (i < source.length) {
    const c = source[i];
    const suivant = source[i + 1];
    if (chaine !== null) {
      sortie += c;
      if (c === '\\') {
        sortie += suivant ?? '';
        i += 2;
        continue;
      }
      if (c === chaine) chaine = null;
      i += 1;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      chaine = c;
      sortie += c;
      i += 1;
      continue;
    }
    if (c === '/' && suivant === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && suivant === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    sortie += c;
    i += 1;
  }
  return sortie;
}

describe('R18.5 ① la restauration ne conclut pas elle-même', () => {
  const contexte = sansCommentaires(lire('lib', 'session-context.tsx'));

  it('elle DEMANDE l’issue au module de décision', () => {
    // Sans cela, la conclusion redeviendrait un `?:` local — c'est exactement
    // la forme qu'avait le défaut : `sessionUser !== null ? … : 'anonymous'`.
    expect(contexte).toContain('issueDeLaSession');
  });

  it('et elle n’avale plus toute panne en silence', () => {
    /**
     * **CETTE FICHE A ÉTÉ TROP LARGE À SON PREMIER JET, et le mesurer valait la
     * peine.** `me().catch(() => null)` existe DEUX fois dans ce fichier :
     * à la restauration — le défaut — et dans `signIn`, où il est **voulu** et
     * justifié (« un échec ici ne casse PAS la connexion : on garde ce que le
     * login a dit »).
     *
     * Interdire le motif partout aurait rougi sur du code juste. *Un balayage
     * se cadre sur la RÉGION qu'il garde, pas sur le fichier qui la contient* —
     * et une tranche prouve ses bornes (D98).
     */
    const debut = contexte.indexOf('let cancelled = false;');
    expect(debut).toBeGreaterThanOrEqual(0);
    const fin = contexte.indexOf('[setPreferredLocale, setThemeDuCompte]', debut);
    expect(fin).toBeGreaterThan(debut);
    const restauration = contexte.slice(debut, fin);
    expect(restauration.length).toBeGreaterThan(200);
    expect(restauration).toContain('issueDeLaSession');
    expect(restauration).not.toMatch(/me\(\)\s*\.catch\(\s*\(\)\s*=>\s*null\s*\)/);
  });

  it('elle sait REPRENDRE quand l’issue est indéterminée', () => {
    expect(contexte).toContain('delaiAvantLaReprise');
    expect(contexte).toContain("'indeterminee'");
  });
});

describe('R18.5 ② on ne jette pas les jetons sur un silence', () => {
  const client = sansCommentaires(lire('lib', 'api', 'client.ts'));

  it('le rafraîchissement distingue trois issues, pas deux', () => {
    // Le booléen était la cause : `false` disait à la fois « refusé » et
    // « injoignable », et l'appelant jetait les jetons dans les deux cas.
    for (const issue of ["'refuse'", "'injoignable'", "'ok'"]) {
      expect(client).toContain(issue);
    }
  });

  it('et `clearTokens` n’est atteint QUE par la branche du refus', () => {
    const debut = client.indexOf("if (issue === 'injoignable')");
    expect(debut).toBeGreaterThanOrEqual(0);
    const finDeLaBranche = client.indexOf("if (issue === 'refuse')", debut);
    expect(finDeLaBranche).toBeGreaterThan(debut);
    // La branche du silence ne doit toucher ni aux jetons, ni prévenir l'app
    // que la session est perdue : elle ne sait pas si elle l'est.
    const brancheDuSilence = client.slice(debut, finDeLaBranche);
    expect(brancheDuSilence.length).toBeGreaterThan(40);
    expect(brancheDuSilence).not.toContain('clearTokens');
    expect(brancheDuSilence).not.toContain('laSessionEstPerdue');
  });

  it('le démarrage distingue un refus d’un silence', () => {
    const api = sansCommentaires(lire('lib', 'api', 'auth.api.ts'));
    for (const issue of ["'restauree'", "'aucune'", "'injoignable'"]) {
      expect(api).toContain(issue);
    }
  });
});

describe('R18.5 ③ le voile d’amorce est ce qui protège tous les autres écrans', () => {
  /**
   * **LA FICHE LA PLUS IMPORTANTE DES TROIS, et la moins évidente.** Six
   * endroits de l'app testent `status !== 'authenticated'` sans garde, dont
   * deux qui poussent vers `/login`. Ils ne sont pas défectueux **parce que le
   * voile bloque les touches pendant `'loading'`**.
   *
   * Retirer `pointerEvents: 'auto'` — ou le rendre inconditionnel à `'none'` —
   * les rendrait tous atteignables d'un coup, et c'est précisément le défaut que
   * ce lot corrige, par une autre porte.
   */
  const layout = sansCommentaires(lire('app', '_layout.tsx'));

  it('il laisse passer les touches SEULEMENT hors de l’indétermination', () => {
    expect(layout).toMatch(/pointerEvents=\{status === 'loading' \? 'auto' : 'none'\}/);
  });

  it('et la redirection vers l’accueil visiteur ne décide jamais pendant le chargement', () => {
    const debut = layout.indexOf("status === 'loading'");
    expect(debut).toBeGreaterThanOrEqual(0);
    const bloc = layout.slice(debut, debut + 240);
    expect(bloc).toContain('return');
    expect(bloc).toContain("status === 'anonymous'");
  });
});
