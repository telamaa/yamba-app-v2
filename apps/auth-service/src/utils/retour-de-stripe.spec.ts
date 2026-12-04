/**
 * retour-de-stripe.spec.ts — les deux URL de retour d'un Account Link (D168 lot 1b)
 * ==================================================================================
 * Deux chaînes, et chacune contrainte par une phrase de la documentation Stripe.
 * Ces fiches gardent les contraintes, pas les gabarits : elles diraient la même
 * chose si le chemin changeait.
 */
import {
  CHEMIN_DE_RAPPEL,
  PLATEFORMES_DE_RETOUR,
  plateformeDeRetour,
  urlsDeRetour,
} from './retour-de-stripe.rules';

const BASE = 'https://yamba.example';

describe('la plateforme se lit sans jamais faire confiance au corps', () => {
  it('« app » est la SEULE valeur qui change quelque chose', () => {
    expect(plateformeDeRetour('app')).toBe('app');
  });

  it('tout le reste donne « web », et c’est le défaut SÛR', () => {
    /**
     * Un corps vide, un client ancien, une valeur fantaisiste : au pire le
     * membre reste sur une page du site, impasse acceptable. Le défaut inverse
     * tenterait d'ouvrir `yamba://` dans un navigateur de bureau, ce qui
     * n'affiche rien du tout.
     */
    for (const valeur of [undefined, null, '', 'web', 'App', 'APP', ' app ', 1, true, {}, []]) {
      expect(plateformeDeRetour(valeur)).toBe('web');
    }
  });

  it('les deux seules plateformes sont nommées', () => {
    expect([...PLATEFORMES_DE_RETOUR]).toEqual(['web', 'app']);
  });
});

describe('les deux URL du WEB sont inchangées, caractère pour caractère', () => {
  /**
   * **La fiche la plus importante du fichier.** Le parcours du site fonctionne ;
   * un lot qui ajoute le téléphone n'a aucune raison de le modifier. *Une
   * refactorisation qui change le comportement du cas qui marche n'est pas une
   * refactorisation.* Les deux valeurs attendues ci-dessous sont celles qui
   * étaient écrites en dur dans le contrôleur avant ce lot.
   */
  const { returnUrl, refreshUrl } = urlsDeRetour(BASE, 'web');

  it('l’URL de retour n’a AUCUN paramètre', () => {
    expect(returnUrl).toBe(`${BASE}/carrier/onboarding/stripe/callback`);
  });

  it('l’URL de rafraîchissement garde son seul paramètre historique', () => {
    expect(refreshUrl).toBe(`${BASE}/carrier/onboarding/stripe/callback?refresh=true`);
  });
});

describe('depuis l’application, les deux URL portent le marqueur', () => {
  const { returnUrl, refreshUrl } = urlsDeRetour(BASE, 'app');

  it('le retour est marqué', () => {
    expect(returnUrl).toBe(`${BASE}/carrier/onboarding/stripe/callback?app=1`);
  });

  it('le rafraîchissement AUSSI, et c’est le piège à ne pas manquer', () => {
    /**
     * Un lien expiré doit ramener dans l'application tout autant qu'un lien
     * consommé — et un lien Stripe expire en quelques minutes, donc ce cas est
     * FRÉQUENT, pas marginal. L'oublier ferait finir le parcours dans un
     * navigateur, l'application ne sachant jamais que c'est fait.
     */
    expect(refreshUrl).toBe(`${BASE}/carrier/onboarding/stripe/callback?refresh=true&app=1`);
  });
});

describe('les deux URL restent du HTTP(S), jamais un schéma applicatif', () => {
  it('aucune des quatre ne porte « yamba:// »', () => {
    /**
     * Doc Stripe, vérifiée le 04/12/2026 : *« Vous pouvez utiliser HTTP pour
     * votre refresh_url et votre return_url lorsque vous êtes dans un
     * environnement de test […] mais le mode production n'accepte que HTTPS. »*
     *
     * Un schéma applicatif est donc IMPOSSIBLE ici, et c'est toute la raison
     * pour laquelle la page de rappel du site existe et rebondit. Cette fiche
     * empêche la « simplification » évidente et fausse.
     */
    for (const plateforme of PLATEFORMES_DE_RETOUR) {
      const urls = urlsDeRetour(BASE, plateforme);
      for (const url of [urls.returnUrl, urls.refreshUrl]) {
        expect(url).not.toContain('yamba://');
        expect(url.startsWith('http://') || url.startsWith('https://')).toBe(true);
      }
    }
  });

  it('une base avec une barre finale ne produit pas de double barre', () => {
    // `FRONTEND_URL` vient du `.env` : il arrive avec ou sans barre selon qui
    // l'écrit, et Stripe refuserait une URL malformée.
    expect(urlsDeRetour(`${BASE}/`, 'web').returnUrl).toBe(
      `${BASE}/carrier/onboarding/stripe/callback`
    );
    expect(urlsDeRetour(`${BASE}///`, 'app').returnUrl).toBe(
      `${BASE}/carrier/onboarding/stripe/callback?app=1`
    );
  });

  it('le chemin de rappel est écrit UNE fois et commence par une barre', () => {
    expect(CHEMIN_DE_RAPPEL).toBe('/carrier/onboarding/stripe/callback');
    expect(urlsDeRetour(BASE, 'web').returnUrl.endsWith(CHEMIN_DE_RAPPEL)).toBe(true);
  });
});
