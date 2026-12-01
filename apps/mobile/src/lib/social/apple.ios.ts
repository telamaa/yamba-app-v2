/**
 * apple.ios.ts — « Sign in with Apple », le vrai (D144 lot 2).
 * ============================================================
 * La feuille système rend un **identity token** signé par Apple ; le serveur le vérifie
 * contre le JWKS d'Apple (`apple-token.verifier.ts`). Ce fichier ne décide de rien : il
 * demande, et il traduit le refus.
 *
 * **LE NOM NE VIENT QU'UNE FOIS, ET C'EST LE PIÈGE DE CE FOURNISSEUR.** Apple ne met le
 * nom NI dans le jeton, NI dans les autorisations suivantes : `fullName` n'est rempli
 * qu'à la **toute première** connexion d'un membre donné. Si on ne le transmet pas ce
 * jour-là, il est perdu pour toujours et le compte s'appelle « Yamba » à vie. C'est
 * pourquoi le contrat serveur accepte `firstName` / `lastName` à côté du jeton — *une
 * donnée qu'on ne reverra jamais se transmet à la première occasion, pas à la bonne*.
 *
 * **UNE ANNULATION N'EST PAS UNE ERREUR.** Fermer la feuille lève
 * `ERR_REQUEST_CANCELED` ; l'afficher comme un échec dirait au membre qu'il s'est passé
 * quelque chose de cassé alors qu'il a simplement changé d'avis (leçon D142 : un mauvais
 * diagnostic coûte plus cher qu'une absence de diagnostic).
 */
import * as AppleAuthentication from 'expo-apple-authentication';

import type { ResultatApple } from './apple';

/** Vrai sur un appareil Apple qui sait ouvrir la feuille (iOS 13+). */
export async function appleEstDisponible(): Promise<boolean> {
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function connexionApple(): Promise<ResultatApple> {
  try {
    const reponse = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (!reponse.identityToken) return { etat: 'INDISPONIBLE' };
    return {
      etat: 'OK',
      credential: reponse.identityToken,
      // Présents à la PREMIÈRE autorisation seulement. On les passe tels quels :
      // le serveur ne les préfère jamais à une donnée vérifiée.
      firstName: reponse.fullName?.givenName ?? undefined,
      lastName: reponse.fullName?.familyName ?? undefined,
    };
  } catch (erreur) {
    const code = (erreur as { code?: string }).code;
    if (code === 'ERR_REQUEST_CANCELED') return { etat: 'ANNULE' };
    console.warn('[apple-auth] refus:', (erreur as Error).message);
    return { etat: 'INDISPONIBLE' };
  }
}
