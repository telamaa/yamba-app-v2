/**
 * connexions-sociales.spec.ts — la liste des fournisseurs a UN domicile.
 * =======================================================================
 * Elle garde deux choses : que Facebook ne reparaisse pas sur iOS, et que personne ne
 * recopie un test de plateforme dans un écran.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { estServi, FOURNISSEURS_PAR_PLATEFORME, fournisseursDe } from './connexions-sociales';

const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const ECRANS = ['src/app/(auth)/login.tsx', 'src/app/(auth)/register.tsx'];

describe('la liste des fournisseurs', () => {
  it('ne propose PAS Facebook sur iOS — règle 4.8 de l’App Store', () => {
    expect(fournisseursDe('ios')).not.toContain('facebook');
    expect(fournisseursDe('ios')).toContain('google');
  });

  it('en propose au moins un partout — sinon le séparateur « ou » ne surmonte rien', () => {
    for (const plateforme of ['ios', 'android'] as const) {
      expect(fournisseursDe(plateforme).length).toBeGreaterThan(0);
    }
  });

  it('n’annonce comme servi que ce que le SERVEUR sait traiter', () => {
    // Mesuré : `POST /auth/google` existe (D47), `/auth/facebook` n'existe pas.
    expect(estServi('google')).toBe(true);
    expect(estServi('facebook')).toBe(false);
  });

  it('ne contient aucun doublon — un fournisseur deux fois, c’est deux portes pour un membre', () => {
    for (const plateforme of ['ios', 'android'] as const) {
      const liste = FOURNISSEURS_PAR_PLATEFORME[plateforme];
      expect(new Set(liste).size).toBe(liste.length);
    }
  });
});

describe('les deux écrans', () => {
  it.each(ECRANS)('« %s » lit la règle au lieu de recopier la liste', (chemin) => {
    const source = lire(chemin);
    expect(source).toContain("from '@/lib/connexions-sociales'");
    expect(source).toContain('fournisseursDe(PLATEFORME)');
  });

  it.each(ECRANS)('« %s » ne nomme plus Facebook en dur', (chemin) => {
    // Le logo reste disponible dans la table (Android le sert) ; ce qui est interdit,
    // c'est qu'un ÉCRAN décide de l'afficher.
    const source = lire(chemin);
    expect(source).not.toMatch(/label=\{t\('social\.facebook/);
    expect(source).not.toMatch(/<MethodButton[\s\S]{0,200}facebook-f\.svg/);
  });
});
