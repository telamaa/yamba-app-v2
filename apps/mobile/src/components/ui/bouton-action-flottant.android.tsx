/**
 * bouton-action-flottant.android.tsx — le vrai FAB Material 3 (D143 lot 2 bis).
 * =============================================================================
 * **POURQUOI UN FAB PLUTÔT QU'UN ONGLET SUR ANDROID.** La `NavigationBar` de
 * Material 3 ne porte que des DESTINATIONS, et sa teinte de sélection n'appartient
 * qu'à l'onglet actif : « Publier » n'y était donc chaud qu'une fois sur cinq, alors
 * que c'est l'ACTION principale du produit (A210 : *le goulot d'une place de marché
 * est l'OFFRE*). Material 3 a un composant pour exactement cela, et c'est le FAB.
 *
 * **Ce n'est pas une imitation : c'est `androidx.compose.material3.FloatingActionButton`**,
 * servi par `@expo/ui/jetpack-compose` — élévation, ondulation, forme et animation
 * d'appui viennent du système. Ce qu'on lui donne, c'est la couleur de la marque.
 *
 * Le `Host` est exigé par `@expo/ui` : les composants Compose vivent dans une vue
 * native hôte, et `matchContents` lui fait prendre la taille de son contenu plutôt
 * que de s'étendre — sans quoi un hôte invisible couvrirait l'écran et avalerait les
 * touches de la liste en dessous.
 */
import { FloatingActionButton, Host, Icon } from '@expo/ui/jetpack-compose';
import { StyleSheet, View } from 'react-native';

import { COULEURS_DE_BARRE, MARGE_DU_FAB, reserveBasse } from '@/lib/barre-native';

const PLUS = require('../../../assets/icons/plus.xml') as number;

export function BoutonActionFlottant({
  onPress,
  nomAccessible,
}: {
  onPress: () => void;
  /** Requis par la signature : un glyphe seul n'a pas de nom implicite (D105). */
  nomAccessible: string;
}) {
  return (
    <View style={styles.ancrage} pointerEvents="box-none" accessibilityLabel={nomAccessible}>
      <Host matchContents>
        <FloatingActionButton onClick={onPress} containerColor={COULEURS_DE_BARRE.indicateur}>
          <FloatingActionButton.Icon>
            <Icon source={PLUS} tint={COULEURS_DE_BARRE.encreSurPastille} size={24} />
          </FloatingActionButton.Icon>
        </FloatingActionButton>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  ancrage: {
    position: 'absolute',
    right: MARGE_DU_FAB,
    // Au-dessus de la barre du système, jamais dessus : la réserve est la même
    // mesure que celle des contenus défilants, pour que les deux bougent ensemble.
    bottom: reserveBasse('android') + MARGE_DU_FAB,
  },
});
