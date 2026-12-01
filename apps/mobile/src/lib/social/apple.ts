/**
 * apple.ts — rendu GÉNÉRIQUE : « Sign in with Apple » n'existe pas ici.
 * =====================================================================
 * Le jumeau `.ios.ts` fait le travail ; celui-ci répond `'INDISPONIBLE'` pour qu'un
 * appel depuis Android ou le web ne casse pas — et surtout, pour que
 * `expo-apple-authentication` (manifeste `platforms: ["apple"]`) ne soit JAMAIS importé
 * depuis un fichier partagé. C'est la règle de `modules-ios-seuls.spec.ts`, née de
 * l'incident du 09/11 où Android affichait le mot « Afficher » à la place d'un œil.
 */
export type ResultatApple =
  | { etat: 'OK'; credential: string; firstName?: string; lastName?: string }
  | { etat: 'ANNULE' }
  | { etat: 'INDISPONIBLE' };

export async function connexionApple(): Promise<ResultatApple> {
  return { etat: 'INDISPONIBLE' };
}

export async function appleEstDisponible(): Promise<boolean> {
  return false;
}
