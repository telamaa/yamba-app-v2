/**
 * google.spec.ts — un garde posé sur le geste ne protège pas le montage (D144).
 * =============================================================================
 * **DÉFAUT VU À L'ÉCRAN le 01/12/2026** : `useIdTokenAuthRequest` ne se contente pas
 * d'échouer sans identifiant client, il **lève à l'affichage** — « Client Id property
 * `androidClientId` must be defined ». L'écran de connexion entier était mort sur
 * Android. `estVivant()` existait et ne gardait rien : il était consulté au GESTE.
 *
 * *Un garde placé sur l'action ne protège pas ce qui s'exécute avant l'action.* C'est la
 * forme exacte de `hooks-avant-sortie` (D83) et de D142 (un `status` calculé une fois au
 * montage) — troisième rencontre de la même famille de défaut dans ce dépôt.
 *
 * Ces fiches gardent la STRUCTURE de la correction, pas sa formulation : on ne peut pas
 * rendre un hook conditionnel, donc le composant qui le porte doit l'être.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { googleEstConfigure } from './google';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');

/**
 * Le CODE d'un fichier, commentaires dépouillés.
 *
 * **Huitième fois ce mois-ci qu'un balayage vise une orthographe au lieu d'un usage** —
 * et cette fois le mot interdit était dans le commentaire qui EXPLIQUE la correction.
 * Un fichier qui raconte pourquoi il n'appelle pas `X` contient forcément `X`. *On vise
 * un appel, jamais une mention.*
 */
const code = (chemin: string) =>
  sansCommentaires(lire(chemin));
const ECRANS = ['src/app/(auth)/login.tsx', 'src/app/(auth)/register.tsx'];

describe('googleEstConfigure', () => {
  const envOriginal = { ...process.env };
  afterEach(() => {
    process.env = { ...envOriginal };
    jest.resetModules();
  });

  it('répond faux quand la plateforme courante n’a pas son identifiant', async () => {
    delete process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
    jest.resetModules();
    const { googleEstConfigure: frais } = await import('./google');
    expect(frais('android')).toBe(false);
  });

  it('chaque plateforme a le SIEN — l’absence du voisin n’empêche rien', async () => {
    // Tester « les trois sont présents » refuserait Android quand seul l'identifiant iOS
    // manque : un refus inventé.
    process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID = 'android.apps.googleusercontent.com';
    delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    jest.resetModules();
    const { googleEstConfigure: frais } = await import('./google');
    expect(frais('android')).toBe(true);
    expect(frais('ios')).toBe(false);
  });

  it('une valeur vide ou blanche vaut une absence', async () => {
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = '   ';
    jest.resetModules();
    const { googleEstConfigure: frais } = await import('./google');
    expect(frais('ios')).toBe(false);
  });

  it('rend un booléen, jamais la valeur elle-même', () => {
    // Rendre la chaîne ferait fuiter l'identifiant dans un message d'état.
    expect(typeof googleEstConfigure('android')).toBe('boolean');
  });
});

describe('la structure de la correction', () => {
  it('le hook de Google vit dans UN composant, pas dans le hook partagé', () => {
    const requete = code('src/components/auth/requete-google.tsx');
    expect(requete).toContain('Google.useIdTokenAuthRequest');
    const hook = code('src/hooks/use-connexion-sociale.ts');
    expect(hook).not.toContain('useIdTokenAuthRequest');
    expect(hook).not.toContain("from 'expo-auth-session");
  });

  it.each(ECRANS)('« %s » ne monte la requête QUE si elle peut vivre', (chemin) => {
    const source = lire(chemin);
    expect(source).toContain('monterLaRequeteGoogle ? <RequeteGoogle');
  });

  it('aucun identifiant BIDON n’est posé pour « éviter l’erreur »', () => {
    // Un faux identifiant transformerait un plantage franc en bouton qui échoue sans
    // dire pourquoi — un mauvais diagnostic coûte plus cher qu'une absence (D142).
    const google = code('src/lib/social/google.ts');
    expect(google).not.toMatch(/\?\?\s*'[^']+apps\.googleusercontent/);
    expect(google).not.toMatch(/\|\|\s*'[^']*placeholder/i);
  });

  it('le composant ne dessine RIEN : il existe pour porter un hook', () => {
    expect(code('src/components/auth/requete-google.tsx')).toContain('return null;');
  });
});

describe('Facebook suit la MÊME structure (D144 lot 3)', () => {
  it('son hook vit aussi dans un composant, jamais dans le hook partagé', () => {
    const requete = code('src/components/auth/requete-facebook.tsx');
    expect(requete).toContain('Facebook.useAuthRequest');
    expect(requete).toContain('return null;');
    const hook = code('src/hooks/use-connexion-sociale.ts');
    expect(hook).not.toContain('useAuthRequest');
  });

  it.each(ECRANS)('« %s » ne monte la requête Facebook que si elle peut vivre', (chemin) => {
    expect(lire(chemin)).toContain('monterLaRequeteFacebook ? <RequeteFacebook');
  });

  it('les deux demandeurs vivent dans UNE table, pas dans deux références jumelles', () => {
    // Deux variables jumelles, c'est D105 d'avance : la troisième porte arriverait et
    // l'une des deux serait oubliée.
    const hook = code('src/hooks/use-connexion-sociale.ts');
    expect(hook).toMatch(/demandeurs = useRef<\{[\s\S]*google[\s\S]*facebook[\s\S]*\}>/);
  });

  it('le jeton est lu AUX DEUX endroits où `expo-auth-session` peut le ranger', () => {
    // Ne lire qu'un seul des deux ferait échouer la connexion sans rien dire — et un
    // échec muet est le défaut que ce dépôt poursuit depuis D142.
    const fb = code('src/lib/social/facebook.ts');
    expect(fb).toContain('authentication?.accessToken');
    expect(fb).toContain('params?.access_token');
  });

  it('le SECRET d’application ne touche jamais le client', () => {
    // C'est lui qui prouve, côté serveur, que le jeton a été émis pour notre app
    // (`debug_token`). Dans un bundle, il serait extractible.
    const fb = code('src/lib/social/facebook.ts');
    expect(fb).not.toContain('APP_SECRET');
    expect(fb).not.toContain('FACEBOOK_APP_SECRET');
  });
});
