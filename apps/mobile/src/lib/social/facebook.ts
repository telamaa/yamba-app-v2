/**
 * facebook.ts — l'identifiant d'application Facebook, et la seule question qui compte
 * avant de s'en servir : y en a-t-il un ?
 * ===================================================================================
 * **Même garde-fou que Google, pour la même raison apprise à l'écran** :
 * `useAuthRequest` LÈVE à l'affichage sans identifiant client. Un garde posé sur le
 * geste ne protège pas le montage — d'où cette fonction, consultée AVANT de monter le
 * composant qui porte le hook.
 *
 * **Ce que le serveur attend de Facebook n'est PAS un `id_token`** (Facebook n'en émet
 * pas) mais un *access token*, qu'il confronte à `debug_token` pour prouver qu'il a été
 * émis pour NOTRE application (D144). Le client n'a donc qu'un identifiant public à
 * connaître ; le secret reste au serveur, et c'est lui qui fait la preuve.
 *
 * Pur (zéro import) : le harnais le charge.
 */

/** L'identifiant d'application, incorporé au bundle par Expo. Public par construction. */
export const CLIENT_FACEBOOK = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;

export type DemandeurFacebook = () => Promise<{
  type?: string;
  params?: { access_token?: string };
  authentication?: { accessToken?: string } | null;
} | null>;

/** Vrai quand l'app sait à quel Facebook elle s'adresse. */
export function facebookEstConfigure(): boolean {
  return typeof CLIENT_FACEBOOK === 'string' && CLIENT_FACEBOOK.trim().length > 0;
}

/**
 * Le jeton, où qu'il se trouve dans la réponse.
 *
 * `expo-auth-session` le range tantôt dans `authentication.accessToken`, tantôt dans
 * `params.access_token` selon le type de réponse négocié. Ne lire qu'un seul des deux
 * ferait échouer la connexion **sans rien dire** — et un échec muet est le défaut que
 * ce dépôt poursuit depuis D142.
 */
export function jetonDeLaReponse(reponse: Awaited<ReturnType<DemandeurFacebook>>): string | null {
  const brut = reponse?.authentication?.accessToken ?? reponse?.params?.access_token ?? null;
  return typeof brut === 'string' && brut.length > 0 ? brut : null;
}
