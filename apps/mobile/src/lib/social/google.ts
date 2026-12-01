/**
 * google.ts — les identifiants Google, et la seule question qui compte avant de les
 * utiliser : y en a-t-il ?
 * ==================================================================================
 * Google exige un identifiant client PAR PLATEFORME. **Sans celui de la plateforme
 * courante, `useIdTokenAuthRequest` ne rend pas une erreur : il LÈVE à l'affichage** —
 * d'où cette fonction, consultée AVANT de monter le composant qui porte le hook.
 *
 * Pur (zéro import) : le harnais le charge, et c'est lui qui garde la règle.
 */

/** Les identifiants, lus de l'environnement incorporé au bundle par Expo. */
export const CLIENTS_GOOGLE = {
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
} as const;

export type DemandeurGoogle = () => Promise<{ type?: string; params?: { id_token?: string } } | null>;

/**
 * La plateforme courante a-t-elle son identifiant ?
 *
 * **Chaque plateforme a le sien, et l'absence de celui du voisin n'empêche rien.** Tester
 * « les trois sont présents » refuserait Android quand seul l'identifiant iOS manque, ce
 * qui serait un refus inventé.
 */
export function googleEstConfigure(plateforme: 'ios' | 'android' | 'web'): boolean {
  const identifiant =
    plateforme === 'android'
      ? CLIENTS_GOOGLE.androidClientId
      : plateforme === 'ios'
        ? CLIENTS_GOOGLE.iosClientId
        : CLIENTS_GOOGLE.webClientId;
  return typeof identifiant === 'string' && identifiant.trim().length > 0;
}
