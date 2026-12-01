/**
 * connexions-sociales.spec.ts — la liste des fournisseurs a UN domicile.
 * =======================================================================
 * Elle garde deux choses : que Facebook ne reparaisse pas sur iOS, et que personne ne
 * recopie un test de plateforme dans un écran.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { estServi, estVivant, FOURNISSEURS_PAR_PLATEFORME, fournisseursDe } from './connexions-sociales';

const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const ECRANS = ['src/app/(auth)/login.tsx', 'src/app/(auth)/register.tsx'];

/** Tous les fichiers de `src`, sauf les fiches — pour les balayages de modules. */
function fichiersDeSrc(): string[] {
  const vus: string[] = [];
  (function descendre(dossier: string) {
    for (const entree of readdirSync(dossier)) {
      const chemin = join(dossier, entree);
      if (statSync(chemin).isDirectory()) descendre(chemin);
      else if (/\.tsx?$/.test(entree) && !entree.endsWith('.spec.ts')) vus.push(chemin);
    }
  })(join(MOBILE, 'src'));
  return vus;
}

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
    /**
     * **Cette fiche a changé de valeur le 01/12, et c'est le lot D144 qui l'a changée.**
     * Elle disait « `/auth/facebook` n'existe pas » — c'était vrai le matin, faux le
     * soir : les trois routes existent désormais. *Une fiche qui constate un ABSENT doit
     * être relue le jour où l'absent arrive*, sinon elle garde un état du monde qui n'est
     * plus, et c'est elle qu'on finit par désactiver.
     *
     * Ce qui reste vrai et vaut d'être gardé : la liste des fournisseurs SERVIS suit le
     * serveur, et elle ne se confond pas avec celle des fournisseurs BRANCHÉS côté
     * client (voir plus bas).
     */
    for (const fournisseur of ['google', 'facebook', 'apple'] as const) {
      expect(estServi(fournisseur)).toBe(true);
    }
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

describe('les clients branchés (D144 lot 2)', () => {
  it('Apple est proposé sur iOS, et EN PREMIER', () => {
    // Les consignes d'Apple demandent que son bouton soit au moins aussi haut que les
    // autres connexions tierces. Le mettre en second serait un motif de refus au même
    // titre que son absence.
    expect(fournisseursDe('ios')[0]).toBe('apple');
  });

  it('Apple n’est PAS proposé sur Android — il n’y existe pas', () => {
    expect(fournisseursDe('android')).not.toContain('apple');
  });

  it('un bouton est vivant quand les DEUX bouts existent, serveur et client', () => {
    /**
     * **Facebook est passé de MORT à VIVANT le 01/12** — la dette nommée le matin a été
     * payée l'après-midi, sans dépendance nouvelle : `expo-auth-session`, déjà installé
     * pour Google, sert aussi Facebook. Les deux listes restent distinctes malgré tout :
     * elles répondent à deux questions qui peuvent manquer séparément (le serveur
     * sait-il traiter ce jeton ? le client sait-il l'obtenir ?), et les confondre
     * ferait réapparaître un bouton mort au premier fournisseur suivant.
     */
    for (const fournisseur of ['google', 'apple', 'facebook'] as const) {
      expect(estServi(fournisseur)).toBe(true);
      expect(estVivant(fournisseur)).toBe(true);
    }
  });

  it('`expo-apple-authentication` ne s’importe QUE depuis un jumeau `.ios`', () => {
    // Son manifeste déclare `platforms: ["apple"]`. L'incident du 09/11 — Android
    // affichant le mot « Afficher » à la place d'un œil — est né d'exactement cela.
    const coupables = fichiersDeSrc().filter(
      (f) => /from 'expo-apple-authentication'/.test(readFileSync(f, 'utf8')) && !/\.ios\.tsx?$/.test(f),
    );
    expect(coupables).toEqual([]);
  });

  it('la marque Apple vient de son SF Symbol officiel, jamais d’une image', () => {
    const ios = readFileSync(join(MOBILE, 'src/components/ui/logo-apple.ios.tsx'), 'utf8');
    expect(ios).toContain('name="apple.logo"');
    expect(ios).not.toMatch(/require\(.*\.(png|svg)/);
  });

  it('le jumeau générique d’Apple ne dessine rien et n’importe rien d’Apple', () => {
    const generique = readFileSync(join(MOBILE, 'src/components/ui/logo-apple.tsx'), 'utf8');
    expect(generique).toContain('return null;');
    expect(generique).not.toContain('expo-symbols');
  });

  it('une ANNULATION n’est pas un échec — les deux flux la distinguent', () => {
    // Afficher « échec » quand le membre ferme la feuille lui dirait que quelque chose
    // est cassé alors qu'il a changé d'avis (D142 : un mauvais diagnostic coûte plus
    // cher qu'une absence de diagnostic).
    const hook = readFileSync(join(MOBILE, 'src/hooks/use-connexion-sociale.ts'), 'utf8');
    expect(hook).toContain("etat: 'annule'");
    expect(hook).toMatch(/'dismiss' \|\| r\?\.type === 'cancel'/);
    const apple = readFileSync(join(MOBILE, 'src/lib/social/apple.ios.ts'), 'utf8');
    expect(apple).toContain('ERR_REQUEST_CANCELED');
  });

  it('le nom d’Apple est transmis dès la PREMIÈRE autorisation', () => {
    // Apple ne le met ni dans le jeton ni dans les autorisations suivantes : non
    // transmis ce jour-là, il est perdu pour toujours.
    const apple = readFileSync(join(MOBILE, 'src/lib/social/apple.ios.ts'), 'utf8');
    expect(apple).toContain('fullName?.givenName');
    expect(apple).toContain('AppleAuthenticationScope.FULL_NAME');
    const api = readFileSync(join(MOBILE, 'src/lib/api/social-auth.api.ts'), 'utf8');
    expect(api).toContain('firstName?: string');
  });

  it('les trois routes ont la même forme : `/auth/<fournisseur>`', () => {
    const api = readFileSync(join(MOBILE, 'src/lib/api/social-auth.api.ts'), 'utf8');
    expect(api).toContain('`/auth/${fournisseur}`');
  });
});
