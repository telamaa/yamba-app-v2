/**
 * requete-facebook.tsx — la requête Facebook, montée SEULEMENT si elle peut l'être.
 * =================================================================================
 * Jumeau exact de `requete-google.tsx`, et pour la même raison : `useAuthRequest` lève
 * à l'affichage sans identifiant d'application. *Un garde placé sur l'action ne protège
 * pas ce qui s'exécute avant l'action* — on ne peut pas rendre un hook conditionnel,
 * donc on rend conditionnel le composant qui le porte.
 *
 * Deux fichiers plutôt qu'un seul paramétré : les deux fournisseurs n'appellent pas le
 * même hook (`useIdTokenAuthRequest` chez Google, `useAuthRequest` ici), et un hook ne
 * se choisit pas à l'exécution.
 */
import * as Facebook from 'expo-auth-session/providers/facebook';
import { useEffect } from 'react';

import { CLIENT_FACEBOOK, type DemandeurFacebook } from '@/lib/social/facebook';

export function RequeteFacebook({
  onPretAction,
}: {
  onPretAction: (demander: DemandeurFacebook) => void;
}) {
  const [, , demander] = Facebook.useAuthRequest({ clientId: CLIENT_FACEBOOK });

  useEffect(() => {
    onPretAction(demander as DemandeurFacebook);
  }, [demander, onPretAction]);

  return null;
}
