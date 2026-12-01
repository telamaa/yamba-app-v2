/**
 * bouton-action-flottant.tsx — rendu GÉNÉRIQUE : rien.
 * =====================================================
 * Sur iOS, publier est une DESTINATION de la barre (l'onglet « Publier », motif
 * d'Apple) ; sur Android, c'est un bouton d'action flottant (motif de Material 3).
 * Le layout monte donc le composant sans condition et c'est **Metro** qui choisit :
 * ce fichier-ci ne dessine rien, le jumeau `.android.tsx` dessine le FAB.
 *
 * **Pourquoi pas un `Platform.OS === 'android' && …` dans le layout ?** Parce qu'un
 * test de plateforme au point d'appel se recopie, et qu'un jour l'un des deux oublie
 * le test. Le jumeau de fichier rend la règle STRUCTURELLE — c'est la forme de D105
 * (le `BackButton` sans prop `size`) appliquée à une différence de plateforme.
 */
export function BoutonActionFlottant(_: { onPress: () => void; nomAccessible: string }) {
  return null;
}
