/**
 * retour-de-stripe.rules.ts — les deux URL de retour d'un Account Link (D168 lot 1b)
 * ===================================================================================
 * Pur, aucun import. Il ne construit que deux chaînes, et chacune des deux est
 * contrainte par une phrase de la documentation Stripe — c'est pourquoi ce
 * fichier existe plutôt que deux gabarits dans le contrôleur.
 *
 * ── CE QUE LA DOC STRIPE EXIGE, VÉRIFIÉ LE 04/12/2026 ───────────────────────
 * ① **« Vous pouvez utiliser HTTP pour votre refresh_url et votre return_url
 * lorsque vous êtes dans un environnement de test […] mais le mode production
 * n'accepte que HTTPS. »** Donc un schéma applicatif — `yamba://versements` —
 * est IMPOSSIBLE comme URL de retour. C'est l'arbitrage qui décide de toute la
 * mécanique du téléphone : Stripe revient sur une page HTTPS du site, et c'est
 * ELLE qui rebondit vers l'application. D'où le paramètre `app`, qui n'est pas
 * un confort mais le seul chemin praticable.
 *
 * ② **« L'inscription hébergée par Stripe n'est prise en charge que dans les
 * navigateurs Web. Vous ne pouvez pas l'utiliser dans des vues Web intégrées à
 * des applications mobiles ou de bureau. »** Une `WebView` est donc interdite
 * par Stripe lui-même, et l'exemple iOS de sa propre documentation ouvre un
 * `SFSafariViewController` (Android : `CustomTabsIntent`). Le téléphone ouvre
 * donc un navigateur SYSTÈME — ce que `openAuthSessionAsync` enveloppe.
 *
 * ③ **« La refresh_url doit appeler une méthode sur votre serveur pour créer un
 * nouveau lien de compte avec les mêmes paramètres et rediriger le compte
 * connecté vers la nouvelle URL. »** Les deux URL ne sont donc PAS
 * interchangeables : le retour constate, le rafraîchissement REFABRIQUE. La page
 * de rappel du site ne respectait pas ce contrat (elle affichait « configuration
 * incomplète » et attendait un clic) — le lot 1b l'aligne.
 *
 * ④ **« Aucun état n'est transmis avec cette URL. »** Le retour ne dit donc
 * jamais que c'est réussi, seulement que le flux est quitté. Les deux fronts
 * relisent le statut après le retour, et c'est pour cela que ce fichier ne
 * fabrique aucun paramètre de succès : il n'y en a pas à fabriquer.
 */

/**
 * D'où vient la demande. Elle ne change rien à ce que Stripe collecte : elle
 * décide seulement où le membre doit se retrouver après, et la page de rappel
 * du site est la seule à le savoir.
 */
export const PLATEFORMES_DE_RETOUR = ['web', 'app'] as const;
export type PlateformeDeRetour = (typeof PLATEFORMES_DE_RETOUR)[number];

/**
 * **`web` par défaut, et jamais l'inverse.** Un corps vide, un client ancien ou
 * une valeur fantaisiste donnent le comportement du navigateur : au pire le
 * membre reste sur une page du site, qui est une impasse acceptable. Le défaut
 * inverse tenterait d'ouvrir `yamba://` dans un navigateur de bureau, ce qui
 * n'affiche rien du tout.
 */
export function plateformeDeRetour(valeur: unknown): PlateformeDeRetour {
  return valeur === 'app' ? 'app' : 'web';
}

export type UrlsDeRetour = {
  returnUrl: string;
  refreshUrl: string;
};

/** Le chemin de la page de rappel, écrit UNE fois (les deux fronts le citent). */
export const CHEMIN_DE_RAPPEL = '/carrier/onboarding/stripe/callback';

/**
 * Les deux URL que l'Account Link exige.
 *
 * `refresh=true` était déjà là et reste : c'est lui qui distingue ③ de ④ sur la
 * page de rappel. `app=1` s'y ajoute et voyage sur les DEUX, parce qu'un lien
 * expiré doit ramener dans l'application tout autant qu'un lien consommé.
 *
 * **Les deux URL du web sont inchangées, caractère pour caractère.** Un `app=0`
 * explicite aurait été plus symétrique et aurait modifié le parcours existant
 * pour rien : *une refactorisation qui change le comportement du cas qui marche
 * n'est pas une refactorisation.* Une fiche épingle cette égalité.
 */
export function urlsDeRetour(base: string, plateforme: PlateformeDeRetour): UrlsDeRetour {
  const racine = `${base.replace(/\/+$/, '')}${CHEMIN_DE_RAPPEL}`;
  const depuisLApp = plateforme === 'app';
  return {
    returnUrl: depuisLApp ? `${racine}?app=1` : racine,
    refreshUrl: depuisLApp ? `${racine}?refresh=true&app=1` : `${racine}?refresh=true`,
  };
}
