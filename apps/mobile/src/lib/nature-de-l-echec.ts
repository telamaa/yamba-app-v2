/**
 * nature-de-l-echec.ts — de quoi est fait un échec de chargement (D142 1A).
 * ===========================================================================
 * Six écrans attrapaient un échec et en tiraient la même conclusion : « panne
 * de réseau ». **Un seul endroit de toute l'app reconnaissait un 401 comme un
 * problème de session**, et il le faisait pour lui seul.
 *
 * Résultat vu à l'écran : une session expirée affichait « Vérifie ta connexion
 * et réessaie ». **Un mauvais diagnostic coûte plus cher qu'une absence de
 * diagnostic** — le membre va regarder son wifi, puis redémarre son téléphone,
 * puis conclut que l'app est cassée.
 *
 * ZÉRO IMPORT (frontière A223) : le harnais doit pouvoir charger cette règle,
 * et elle ne connaît ni `ApiError` ni React — elle lit une FORME.
 */

export type NatureDeLEchec =
  /** La session est finie : il n'y a rien à réessayer, il faut se reconnecter. */
  | 'session'
  /** Inexistant, ou pas à toi — indiscernables à dessein (403 vs 404). */
  | 'absent'
  /** Le bon objet, le mauvais rôle : le discours change, pas le droit. */
  | 'role'
  /** Tout le reste : ça peut marcher au prochain essai. */
  | 'panne';

/**
 * On lit une FORME, pas une classe : la règle doit rester chargeable par le
 * harnais, et un `instanceof` traverserait la frontière A223. L'appelant passe
 * ce qu'il a — un statut HTTP s'il en a un.
 */
export function natureDeLEchec(echec: { status?: number | null; role?: boolean } = {}): NatureDeLEchec {
  if (echec.role === true) return 'role';
  // 401 : la session est morte ET le rafraîchissement a échoué (le client ne
  // jette qu'après avoir essayé). 419/440 n'existent pas chez nous, mais un
  // jour un intermédiaire en renverra un : ils disent la même chose.
  if (echec.status === 401) return 'session';
  if (echec.status === 403 || echec.status === 404) return 'absent';
  return 'panne';
}

/** Un échec de session ne se réessaie pas : le bouton « Réessayer » ment. */
export function seReessaye(nature: NatureDeLEchec): boolean {
  return nature === 'panne';
}
