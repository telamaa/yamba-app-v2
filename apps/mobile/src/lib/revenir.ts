/**
 * revenir.ts — le SEUL endroit du téléphone qui appelle `router.back()` (D193)
 * ============================================================================
 * La règle vit dans `lib/retour.ts`, pure et jouable par le harnais `node`. Ce
 * fichier n'en est que le bras : il interroge le routeur et exécute le geste.
 *
 * **UNE FONCTION, PAS UN HOOK — ET C'EST LA MESURE QUI L'A DÉCIDÉ.** Sur les
 * cinquante-neuf appels recensés, **cinquante et un** emploient le `router`
 * IMPORTÉ d'expo-router et non `useRouter()`. Un hook aurait obligé à ouvrir un
 * composant là où il n'y en a pas, et à inventer une portée pour chacun. *On
 * adopte la forme que le code a déjà, on ne lui impose pas la nôtre.*
 *
 * **POURQUOI IL EST SÉPARÉ DE `retour.ts`.** Celui-ci importe `expo-router` : le
 * harnais de fiches (`testEnvironment: node`, A223) ne sait pas le charger. La
 * DÉCISION reste donc de l'autre côté de la frontière, où elle est jouable ;
 * ici il ne reste qu'un aiguillage de trois lignes, sans règle à tester.
 */
import { router } from 'expo-router';

import { gesteDeRetour } from '@/lib/retour';

/**
 * Revenir en arrière — et atterrir quelque part même quand il n'y a rien
 * derrière.
 *
 * @param repli la destination naturelle au-dessus de cet écran. Absent, on
 *   retombe sur l'accueil des onglets.
 *
 * ```ts
 * revenir();                       // accueil en repli
 * revenir('/(tabs)/activity');     // le parent de cet écran
 * revenir(retourAction);           // l'appelant sait d'où l'on vient
 * ```
 */
export function revenir(repli?: string | (() => void)): void {
  const geste = gesteDeRetour(router.canGoBack(), repli);
  if (geste.geste === 'revenir') {
    router.back();
    return;
  }
  if (geste.geste === 'deleguer') {
    (repli as () => void)();
    return;
  }
  // `replace` : un repli ne laisse pas d'entrée fantôme derrière lui.
  router.replace(geste.vers as Parameters<typeof router.replace>[0]);
}
