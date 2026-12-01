/**
 * use-connexion-sociale.ts — un bouton social qui mène vraiment quelque part (D144 lot 2).
 * ========================================================================================
 * Un seul point d'entrée pour les deux fournisseurs branchés : l'écran appelle
 * `connecter('google')` ou `connecter('apple')` et reçoit un ÉTAT, jamais une exception.
 *
 * **POURQUOI UN HOOK ET PAS UNE FONCTION.** Google passe par `expo-auth-session`, dont
 * le flux est un aller-retour de navigateur : il exige une requête préparée au montage
 * (`useIdTokenAuthRequest`) et une réponse livrée plus tard. Apple, lui, est une simple
 * feuille système. Le hook réunit les deux sous une seule forme pour que les écrans
 * n'aient pas à connaître cette différence — *c'est la mécanique du fournisseur qui
 * varie, jamais la question posée par l'écran*.
 *
 * **CE QUE CE HOOK NE FAIT PAS, ET C'EST VOULU** : il n'ouvre pas de session. Il rend le
 * résultat du serveur, y compris `CONSENT_REQUIRED` — *un 200 qui ne connecte pas est un
 * état du produit* (compte neuf : les CGU manquent), et c'est l'écran qui sait quoi en
 * faire.
 *
 * **LIMITE NOMMÉE : Google ne fonctionne PAS dans Expo Go.** Son flux réclame un schéma
 * d'URL propre à l'app (`yamba://`), que Google n'accepte pas sous la forme `exp://`
 * d'Expo Go. Il faut un build de développement — celui-là même qu'EAS fabrique. Apple,
 * en revanche, fonctionne dans Expo Go.
 */
import * as Google from 'expo-auth-session/providers/google';
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';

import { connexionTierce, type ConsentementEnvoye, type ReponseConnexionTierce } from '@/lib/api/social-auth.api';
import { estVivant, type FournisseurSocial } from '@/lib/connexions-sociales';
import { connexionApple } from '@/lib/social/apple';

export type EtatDeConnexion =
  | { etat: 'inactif' }
  | { etat: 'en-cours'; fournisseur: FournisseurSocial }
  | { etat: 'annule' }
  | { etat: 'indisponible'; fournisseur: FournisseurSocial }
  | { etat: 'echec'; fournisseur: FournisseurSocial }
  | { etat: 'reponse'; fournisseur: FournisseurSocial; reponse: ReponseConnexionTierce };

/** Les identifiants Google, par plateforme. Absents → le bouton se dit indisponible. */
const CLIENTS_GOOGLE = {
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
};

export function useConnexionSociale(consent?: ConsentementEnvoye) {
  const [etat, setEtat] = useState<EtatDeConnexion>({ etat: 'inactif' });
  // La requête Google se prépare au montage : son flux est un aller-retour de navigateur.
  const [, , demanderGoogle] = Google.useIdTokenAuthRequest(CLIENTS_GOOGLE);

  const connecter = useCallback(
    async (fournisseur: FournisseurSocial) => {
      if (!estVivant(fournisseur)) return setEtat({ etat: 'indisponible', fournisseur });
      setEtat({ etat: 'en-cours', fournisseur });

      try {
        let credential: string | null = null;
        let firstName: string | undefined;
        let lastName: string | undefined;

        if (fournisseur === 'apple') {
          const r = await connexionApple();
          if (r.etat === 'ANNULE') return setEtat({ etat: 'annule' });
          if (r.etat === 'INDISPONIBLE') return setEtat({ etat: 'indisponible', fournisseur });
          credential = r.credential;
          firstName = r.firstName;
          lastName = r.lastName;
        } else {
          const r = await demanderGoogle();
          // `dismiss` et `cancel` : le membre a fermé le navigateur, il n'a rien cassé.
          if (r?.type === 'dismiss' || r?.type === 'cancel') return setEtat({ etat: 'annule' });
          if (r?.type !== 'success') return setEtat({ etat: 'echec', fournisseur });
          credential = r.params?.id_token ?? null;
          if (!credential) return setEtat({ etat: 'echec', fournisseur });
        }

        const reponse = await connexionTierce(fournisseur, { credential, consent, firstName, lastName });
        setEtat({ etat: 'reponse', fournisseur, reponse });
      } catch {
        setEtat({ etat: 'echec', fournisseur });
      }
    },
    [consent, demanderGoogle]
  );

  /** La plateforme courante ; `web` suit iOS, qui n'a pas Facebook. */
  const plateforme = Platform.OS === 'android' ? 'android' : 'ios';

  return { etat, connecter, plateforme } as const;
}
