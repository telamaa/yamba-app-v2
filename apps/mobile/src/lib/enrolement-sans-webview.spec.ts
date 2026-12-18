/**
 * enrolement-sans-webview.spec.ts — R41.12 ③ : l'enrôlement ne quitte pas l'app.
 * ==============================================================================
 * **R41.12 ③ était DÉJÀ FAIT sur les deux fronts**, et ce lot ne change aucun
 * comportement : il **garde** ce qui l'était. *Une propriété que rien ne garde
 * se fait défaire par quelqu'un de bien intentionné* — la leçon de R41.2 ③,
 * appliquée au même lot R41.
 *
 * ── CE QUI EXISTAIT, ET CE QUI MANQUAIT ────────────────────────────────────
 * `versements-natifs.spec.ts` garde déjà `versements.tsx` (« le téléphone ouvre
 * un navigateur SYSTÈME, jamais une WebView »). Mais **l'autre entrée
 * d'enrôlement natif** (`devenir-voyageur/versement.tsx`) et **les deux entrées
 * du site** n'étaient gardées par rien.
 *
 * *Une garde n'est jamais plus large que sa liste d'écrans* — exactement le
 * constat de R40.7, et il se vérifie ici une fois de plus.
 *
 * ── POURQUOI « PAS DE WEBVIEW » N'EST PAS UNE PRÉFÉRENCE ───────────────────
 * L'en-tête de `versements.tsx` cite la règle qui l'impose : un fournisseur
 * d'identité refuse l'authentification dans une WebView embarquée. Et au-delà de
 * la règle, une WebView ne partage ni les cookies ni le gestionnaire de mots de
 * passe du système : *c'est une fenêtre qui ressemble à un navigateur sans en
 * être un, et l'utilisateur ne peut pas vérifier où il tape son mot de passe.*
 *
 * `openAuthSessionAsync` rend `ASWebAuthenticationSession` sur iOS et un Custom
 * Tab sur Android — le navigateur du système, avec sa barre d'adresse.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');
const lire = (c: string) => readFileSync(c, 'utf8');

/** Les DEUX entrées natives qui ouvrent l'enrôlement Stripe. */
const NATIFS = [
  resolve(MOBILE, 'src/app/versements.tsx'),
  resolve(MOBILE, 'src/app/devenir-voyageur/versement.tsx'),
];

/** Les DEUX entrées du site. */
const SITE = [
  resolve(WEB, 'src/components/carrier/CarrierOnboardingWizard.tsx'),
  resolve(WEB, 'src/components/carrier/StripeCallbackPage.tsx'),
];

describe('① le natif ouvre le navigateur du SYSTÈME, jamais une WebView', () => {
  it('la fiche vise bien deux écrans, et ils existent', () => {
    expect(NATIFS).toHaveLength(2);
    for (const f of NATIFS) expect(lire(f).length).toBeGreaterThan(500);
  });

  it.each(NATIFS)('%s passe par openAuthSessionAsync', (chemin) => {
    expect(sansCommentaires(lire(chemin))).toContain('WebBrowser.openAuthSessionAsync');
  });

  it.each(NATIFS)('%s ne contient aucune WebView', (chemin) => {
    expect(sansCommentaires(lire(chemin))).not.toMatch(/\bWebView\b/);
  });

  /** Une redirection vers le site serait l'autre façon de perdre l'utilisateur :
   *  la consigne permanente dit « ni WebView, ni redirection vers le site ». */
  it.each(NATIFS)('%s ne renvoie pas vers le site', (chemin) => {
    expect(sansCommentaires(lire(chemin))).not.toMatch(/Linking\.openURL\(['"`]https?:\/\/(?!connect\.stripe)/);
  });
});

describe('② le site garde l’enrôlement dans le MÊME onglet', () => {
  it('la fiche vise bien deux écrans, et ils existent', () => {
    expect(SITE).toHaveLength(2);
    for (const f of SITE) expect(lire(f).length).toBeGreaterThan(500);
  });

  /**
   * **Pourquoi le même onglet, et non `_blank`.** Un nouvel onglet perd le
   * retour : la page d'enrôlement de Stripe revient par une URL de retour que
   * l'onglet d'origine n'entend pas. *Un parcours qui se termine dans un onglet
   * que personne ne regarde est un parcours abandonné.*
   */
  it.each(SITE)('%s redirige dans le même onglet', (chemin) => {
    const src = sansCommentaires(lire(chemin));
    expect(src).toMatch(/window\.location\.href\s*=/);
  });

  it.each(SITE)('%s n’ouvre pas l’enrôlement dans un nouvel onglet', (chemin) => {
    const src = sansCommentaires(lire(chemin));
    // `window.open(..., "_blank")` est légitime AILLEURS (profil public,
    // tableau de bord Stripe) — mais pas dans ces deux écrans d'enrôlement.
    expect(src).not.toMatch(/window\.open\(/);
  });
});
