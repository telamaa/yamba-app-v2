/**
 * parenthese-auth.ts — refermer la parenthèse d'authentification (D132)
 * ======================================================================
 * L'authentification est une PARENTHÈSE au-dessus de l'app, jamais une
 * destination : le groupe `(auth)` est présenté en une feuille modale qui
 * contient sa propre pile (adresse → mot de passe, ou adresse → oubli → code
 * → nouveau mot de passe).
 *
 * LE DÉFAUT QU'ON CORRIGE : la sortie appelait `router.dismiss()` — **un seul
 * niveau** — sur une pile qui en compte deux. L'app retombait donc sur son
 * accueil avec **une arête de carte en haut de l'écran** et le contenu
 * descendu : une parenthèse restée ouverte. Et cette fonction était recopiée
 * à l'identique dans DEUX écrans.
 *
 * POURQUOI DEUX GESTES PLUTÔT QU'UN : je n'ai pas pu rejouer la connexion au
 * simulateur (`simctl` ne sait pas taper), donc la forme exacte de la pile est
 * LUE dans le code, pas MESURÉE. D107 a gravé qu'un plausible n'est pas un
 * prouvé — la réponse n'est pas d'attendre la preuve, c'est de cesser d'en
 * dépendre : on vide la pile ENTIÈRE *et* on nomme la destination. Trois
 * lignes de redondance contre un écran qui s'affiche de travers.
 *
 * ZÉRO IMPORT D'ÉCRAN : seulement le routeur, pour que le harnais (A223,
 * `testEnvironment: node`) puisse lire ce fichier.
 */
import { router } from 'expo-router';

/** Là où l'on atterrit quand la parenthèse se referme. */
export const APRES_AUTHENTIFICATION = '/(tabs)' as const;

/**
 * Referme TOUTE la pile d'authentification, puis pose la destination.
 *
 * `dismissAll` plutôt que `dismiss` : le dépôt a déjà cet idiome deux fois
 * (`booking/payment`, `publish-trip/done`). Le `replace` qui suit ne s'en
 * remet pas à une redirection d'écran d'accueil : au retour d'une
 * authentification, on sait exactement où l'on va.
 */
export function fermerLaParentheseAuth(): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace(APRES_AUTHENTIFICATION);
}
