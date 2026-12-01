/**
 * connexions-sociales.ts — quels fournisseurs chaque plateforme propose.
 * =======================================================================
 * **Pourquoi une règle et non un `Platform.OS` dans les écrans.** Les fournisseurs
 * apparaissent dans DEUX écrans (connexion, inscription) ; un test de plateforme
 * recopié dans les deux, c'est D105 d'avance — *une incohérence qu'on ne voit pas en
 * LISANT le code, seulement en le COMPTANT*. La liste n'a qu'un domicile, et une fiche
 * l'y tient.
 *
 * **FACEBOOK QUITTE iOS (01/12/2026, sur demande).** Deux raisons, et la seconde est la
 * plus forte : la **règle 4.8 de l'App Store** — dès qu'une app propose une connexion
 * sociale tierce, elle doit offrir une option équivalente respectueuse de la vie privée
 * (« Sign in with Apple »). Moins il y a de fournisseurs tiers sur iOS, plus ce chantier
 * est petit. Et sur le fond, un Expéditeur qui arrive par Facebook y arrive aussi par
 * Google : le second fournisseur ajoute une porte, pas un membre.
 *
 * **DETTE NOMMÉE, ET ELLE EST VISIBLE À L'ŒIL NU** : `POST /auth/google` existe depuis
 * D47 et le site s'en sert ; **il n'y a AUCUNE route `/auth/facebook`**. Donc Facebook
 * reste un bouton MORT là où il subsiste, et la règle 2.1 d'Apple comme celle de Google
 * Play sanctionnent un bouton qui ne fait rien. *Le retirer d'iOS ne le rend pas vivant
 * sur Android* — c'est dit ici pour que personne ne le croie.
 */

/** Les fournisseurs tiers que Yamba sait nommer. */
export type FournisseurSocial = 'google' | 'facebook' | 'apple';

/** Ce que chaque plateforme propose, et c'est la SEULE déclaration. */
export const FOURNISSEURS_PAR_PLATEFORME = {
  // **Apple EN PREMIER sur iOS, et ce n'est pas une préférence.** Les consignes d'Apple
  // (Human Interface Guidelines, « Sign in with Apple ») demandent que son bouton soit
  // affiché au moins aussi haut que les autres connexions tierces. Le mettre en second
  // serait un motif de refus au même titre que son absence.
  ios: ['apple', 'google'],
  android: ['google', 'facebook'],
} as const satisfies Record<'ios' | 'android', readonly FournisseurSocial[]>;

/** Les fournisseurs d'une plateforme, dans l'ordre d'affichage. */
export function fournisseursDe(plateforme: 'ios' | 'android'): readonly FournisseurSocial[] {
  return FOURNISSEURS_PAR_PLATEFORME[plateforme];
}

/**
 * Les fournisseurs dont le SERVEUR sait vraiment traiter le jeton.
 *
 * Mesuré dans `apps/auth-service/src/routes/auth.router.ts` : une seule route,
 * `POST /auth/google` (D47). Tant qu'un fournisseur n'est pas ici, son bouton ne peut
 * pas être autre chose qu'inerte — et un bouton inerte est un défaut, pas une promesse.
 */
export const FOURNISSEURS_SERVIS: readonly FournisseurSocial[] = ['google', 'facebook', 'apple'];

/**
 * Ceux dont le CLIENT sait obtenir un jeton (D144 lot 2).
 *
 * **Deux listes et non une, parce que les deux manquent séparément.** Le serveur sait
 * traiter les trois depuis D144 ; le téléphone ne sait en obtenir que deux — il n'y a
 * aucun SDK Facebook ici, et `expo-auth-session` ne couvre pas son flux. *Un bouton est
 * vivant quand les DEUX bouts existent*, et confondre les deux conditions ferait
 * réapparaître le bouton mort que ce lot vient de retirer.
 */
export const FOURNISSEURS_BRANCHES: readonly FournisseurSocial[] = ['google', 'apple', 'facebook'];

/** Vrai quand le serveur sait traiter le jeton de ce fournisseur. */
export function estServi(fournisseur: FournisseurSocial): boolean {
  return FOURNISSEURS_SERVIS.includes(fournisseur);
}

/** Vrai quand le bouton peut vraiment mener quelque part — serveur ET client. */
export function estVivant(fournisseur: FournisseurSocial): boolean {
  return estServi(fournisseur) && FOURNISSEURS_BRANCHES.includes(fournisseur);
}
