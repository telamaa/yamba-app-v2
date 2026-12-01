/**
 * use-connexion-sociale.ts — un bouton social qui mène vraiment quelque part (D144 lot 2).
 * ========================================================================================
 * Un seul point d'entrée pour les deux fournisseurs branchés : l'écran appelle
 * `connecter('google')` ou `connecter('apple')` et reçoit un ÉTAT, jamais une exception.
 *
 * **CE HOOK N'APPELLE PLUS LE HOOK DE GOOGLE, ET C'EST LE CŒUR DE LA CORRECTION DU
 * 01/12.** `useIdTokenAuthRequest` LÈVE à l'affichage quand l'identifiant de la
 * plateforme manque : l'écran de connexion entier mourait sur Android. Le garde
 * `estVivant()` existait, mais il était consulté au GESTE — *un garde placé sur l'action
 * ne protège pas ce qui s'exécute avant l'action*. La requête vit donc dans un composant
 * (`RequeteGoogle`) que l'écran ne monte QUE si `googleEstConfigure()` est vrai ; on ne
 * peut pas rendre un hook conditionnel, on rend conditionnel le composant qui le porte.
 *
 * **CE QUE CE HOOK NE FAIT PAS, ET C'EST VOULU** : il n'ouvre pas de session. Il rend le
 * résultat du serveur, y compris `CONSENT_REQUIRED` — *un 200 qui ne connecte pas est un
 * état du produit*, et c'est l'écran qui sait quoi en faire.
 *
 * **LIMITE NOMMÉE : Google ne fonctionne PAS dans Expo Go.** Son flux réclame le schéma
 * `yamba://`, que Google n'accepte pas sous la forme `exp://`. Il faut un build de
 * développement. Apple, lui, fonctionne dans Expo Go.
 */
import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { connexionTierce, type ConsentementEnvoye, type ReponseConnexionTierce } from '@/lib/api/social-auth.api';
import { estVivant, type FournisseurSocial } from '@/lib/connexions-sociales';
import { connexionApple } from '@/lib/social/apple';
import { facebookEstConfigure, jetonDeLaReponse, type DemandeurFacebook } from '@/lib/social/facebook';
import { googleEstConfigure, type DemandeurGoogle } from '@/lib/social/google';

export type EtatDeConnexion =
  | { etat: 'inactif' }
  | { etat: 'en-cours'; fournisseur: FournisseurSocial }
  | { etat: 'annule' }
  | { etat: 'indisponible'; fournisseur: FournisseurSocial }
  | { etat: 'echec'; fournisseur: FournisseurSocial }
  | { etat: 'reponse'; fournisseur: FournisseurSocial; reponse: ReponseConnexionTierce };

/** La plateforme courante ; `web` suit iOS, qui n'a pas Facebook. */
const PLATEFORME = Platform.OS === 'android' ? 'android' : 'ios';

export function useConnexionSociale(consent?: ConsentementEnvoye) {
  const [etat, setEtat] = useState<EtatDeConnexion>({ etat: 'inactif' });
  /**
   * Remplis par `RequeteGoogle` / `RequeteFacebook` quand ils sont montés ; restent
   * nuls sinon. **Une table et non deux références** : deux variables jumelles, c'est
   * D105 d'avance — la troisième porte arriverait et l'une des deux serait oubliée.
   */
  const demandeurs = useRef<{ google: DemandeurGoogle | null; facebook: DemandeurFacebook | null }>({
    google: null,
    facebook: null,
  });

  const recevoirLeDemandeurGoogle = useCallback((demander: DemandeurGoogle) => {
    demandeurs.current.google = demander;
  }, []);

  const recevoirLeDemandeurFacebook = useCallback((demander: DemandeurFacebook) => {
    demandeurs.current.facebook = demander;
  }, []);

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
        } else if (fournisseur === 'facebook') {
          // Sans identifiant, le composant n'est pas monté : il n'y a personne à appeler.
          const demander = demandeurs.current.facebook;
          if (!demander) return setEtat({ etat: 'indisponible', fournisseur });
          const r = await demander();
          if (r?.type === 'dismiss' || r?.type === 'cancel') return setEtat({ etat: 'annule' });
          if (r?.type !== 'success') return setEtat({ etat: 'echec', fournisseur });
          // Facebook rend un ACCESS token, jamais un id_token : c'est le serveur qui en
          // fait la preuve par `debug_token` (D144).
          credential = jetonDeLaReponse(r);
          if (!credential) return setEtat({ etat: 'echec', fournisseur });
        } else {
          const demander = demandeurs.current.google;
          if (!demander) return setEtat({ etat: 'indisponible', fournisseur });
          const r = await demander();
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
    [consent]
  );

  return {
    etat,
    connecter,
    plateforme: PLATEFORME,
    /** Vrai quand l'écran DOIT monter `<RequeteGoogle>`. Faux = rien à monter. */
    monterLaRequeteGoogle: googleEstConfigure(PLATEFORME),
    recevoirLeDemandeurGoogle,
    /** Idem pour Facebook — même garde, même raison. */
    monterLaRequeteFacebook: facebookEstConfigure(),
    recevoirLeDemandeurFacebook,
  } as const;
}
