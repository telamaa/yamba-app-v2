/**
 * requete-google.tsx — la requête Google, montée SEULEMENT si elle peut l'être.
 * =============================================================================
 * **DÉFAUT VU À L'ÉCRAN le 01/12/2026, et il était de mon fait.** `useIdTokenAuthRequest`
 * ne se contente pas d'échouer sans identifiant client : il **lève à l'affichage** —
 * « Client Id property `androidClientId` must be defined to use Google auth on this
 * platform ». L'écran de connexion entier était mort sur Android, tant que les clés
 * n'étaient pas posées.
 *
 * **Le garde-fou existait et ne gardait rien** : `estVivant()` était consulté au GESTE,
 * alors que le hook s'exécute au MONTAGE. *Un garde placé sur l'action ne protège pas ce
 * qui s'exécute avant l'action* — c'est la forme exacte de `hooks-avant-sortie` (D83, un
 * hook situé après une sortie anticipée) et de D142 (un `status` calculé une seule fois
 * au montage). Troisième fois que ce dépôt rencontre la même famille de défaut.
 *
 * **La correction est STRUCTURELLE, pas défensive.** On ne peut pas rendre un hook
 * conditionnel ; on rend donc conditionnel le COMPOSANT qui le porte. Ce fichier ne
 * dessine rien : il existe pour que `Google.useIdTokenAuthRequest` ne vive que là où il
 * a de quoi vivre. Poser un identifiant bidon pour « éviter l'erreur » aurait transformé
 * un plantage franc en bouton qui échoue sans dire pourquoi — un mauvais diagnostic
 * coûte plus cher qu'une absence de diagnostic (D142).
 */
import * as Google from 'expo-auth-session/providers/google';
import { useEffect } from 'react';

import { CLIENTS_GOOGLE, type DemandeurGoogle } from '@/lib/social/google';

export function RequeteGoogle({ onPretAction }: { onPretAction: (demander: DemandeurGoogle) => void }) {
  const [, , demander] = Google.useIdTokenAuthRequest(CLIENTS_GOOGLE);

  useEffect(() => {
    onPretAction(demander);
  }, [demander, onPretAction]);

  return null;
}
