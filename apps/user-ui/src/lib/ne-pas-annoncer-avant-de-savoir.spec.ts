/**
 * ne-pas-annoncer-avant-de-savoir.spec.ts — **R18.4**, la garde structurelle
 * ===========================================================================
 * `issue-de-la-session.spec.ts` éprouve la **règle**. Celle-ci garde les deux
 * endroits qui la rendent vraie sur le site — et le second était **déjà
 * correct**, ce qui est précisément la raison de l'épingler.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SRC = resolve(__dirname, '..');
const lire = (...p: string[]) => readFileSync(join(SRC, ...p), 'utf8');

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

describe('R18.4 ① l’expiration ne s’annonce que sur un refus', () => {
  const client = sansCommentaires(lire('lib', 'api-client.ts'));

  it('l’intercepteur DEMANDE à la règle avant d’annoncer', () => {
    expect(client).toContain('faudraAnnoncerLExpiration');
  });

  it('et l’annonce ne peut plus partir sur n’importe quel échec', () => {
    /**
     * La région gardée est le `catch` du rafraîchissement — pas le fichier
     * entier : *un balayage se cadre sur la RÉGION qu'il garde* (la leçon
     * payée une heure plus tôt sur la fiche jumelle du téléphone).
     */
    const debut = client.indexOf('catch (refreshError)');
    expect(debut).toBeGreaterThanOrEqual(0);
    const fin = client.indexOf('} finally {', debut);
    expect(fin).toBeGreaterThan(debut);
    const branche = client.slice(debut, fin);
    expect(branche.length).toBeGreaterThan(120);
    // L'événement et l'oubli de la marque doivent être SOUS la condition.
    const condition = branche.indexOf('faudraAnnoncerLExpiration');
    const annonce = branche.indexOf('session-expired');
    const oubli = branche.indexOf('oublierSession');
    expect(condition).toBeGreaterThanOrEqual(0);
    expect(annonce).toBeGreaterThan(condition);
    expect(oubli).toBeGreaterThan(condition);
  });

  it('le disjoncteur, lui, reste armé dans TOUS les cas', () => {
    /**
     * Un silence doit quand même éviter le martèlement : la correction ne
     * devait pas désarmer la protection existante.
     *
     * **CETTE FICHE A ÉTÉ RENDUE INDÉPENDANTE APRÈS UN CONTRE-ESSAI.** Elle
     * comparait l'armement à la position de `faudraAnnoncerLExpiration` : en
     * retirant la condition, elle rougissait **par ricochet**, et le
     * contre-essai ne disait plus « une injection, un rouge par sujet ». Elle
     * s'ancre désormais sur le premier `if (` de la branche, qui existe quelle
     * que soit la condition.
     */
    const debut = client.indexOf('catch (refreshError)');
    const branche = client.slice(debut, client.indexOf('} finally {', debut));
    const armement = branche.indexOf('refreshFailedAt = Date.now()');
    const premiereCondition = branche.indexOf('if (');
    expect(armement).toBeGreaterThanOrEqual(0);
    expect(premiereCondition).toBeGreaterThan(armement);
  });
});

describe('R18.4 ② l’en-tête ne conclut pas pendant qu’il ne sait pas', () => {
  /**
   * **CETTE FICHE GARDE DU CODE DÉJÀ CORRECT, et c'est exprès.** L'en-tête
   * affiche son squelette pendant `isLoading` plutôt que « Connexion » : il ne
   * conclut donc rien avant de savoir. Rien ne l'y obligeait.
   *
   * *Une protection implicite protège jusqu'au jour où quelqu'un la retire sans
   * savoir qu'elle protégeait* — la même raison qui a fait épingler le voile
   * d'amorce du téléphone (R18.5).
   */
  const entete = sansCommentaires(lire('components', 'layout', 'Header.tsx'));

  it('il montre son squelette tant que la session est indéterminée', () => {
    expect(entete).toContain('isLoading');
    // Les deux branches d'affichage, exclusives, pilotées par le MÊME drapeau.
    expect(entete).toMatch(/isLoading \? ["']block["'] : ["']none["']/);
    expect(entete).toMatch(/isLoading \? ["']none["'] : ["']block["']/);
  });
});
