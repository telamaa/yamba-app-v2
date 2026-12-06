/**
 * trajet-en-ligne.tsx — L'ITINÉRAIRE PREND LA ROUTE (D229).
 * ===========================================================
 * L'écran de fin de publication ne disait rien de ce qui venait d'être créé :
 * une coche et un titre, alors que le produit tout entier est un ITINÉRAIRE.
 * Ce composant trace la ligne — les deux villes apparaissent, un trait part de
 * l'une et arrive à l'autre —, puis l'écran pose dessus la marque de MAISON.
 *
 * ── CE QU'IL NE REMPLACE PAS ────────────────────────────────────────────────
 * Rien. La marque, l'auréole et la volée de pastilles restent celles de D152,
 * D162 et D183, **arbitrées en recette par D220** et partagées avec la remise
 * du colis et le site. *Remplacer l'effet ici seulement ferait diverger trois
 * écrans qu'un lot a mis d'accord.*
 *
 * ── CE QU'IL NE DÉCIDE PAS ──────────────────────────────────────────────────
 * Ni les durées, ni l'état d'arrivée, ni s'il faut animer : tout cela vit dans
 * `@packages/reussite/mesures`, que les DEUX fronts importent. Ici il n'y a que
 * le branchement — forme de D110.
 *
 * ── TROIS DÉCISIONS QUI NE SE LISENT PAS ────────────────────────────────────
 *
 * **① `scaleX` ET PAS `width`.** Le pilote natif ne sait animer que `transform`
 * et `opacity` : une largeur qui grandit repasse par le pont JavaScript et
 * saute sur un écran qui vient de faire une requête réseau. Le trait est donc
 * posé à sa longueur finale et PARTI à `scaleX: 0`, avec
 * `transformOrigin` obtenu par un `translateX` — React Native n'ayant pas
 * d'origine de transformation, on compense de la moitié de la largeur pour que
 * le trait grandisse depuis la GAUCHE et non depuis son centre.
 *
 * **② INTERRUPTIBLE VEUT DIRE « SAUTE À LA FIN », PAS « ANNULE ».** Toucher
 * pendant l'effet le termine ; l'état final est le même par tous les chemins
 * (D220 ⑧). Le composant n'a donc qu'UNE sortie possible, et c'est ce qui rend
 * la règle testable.
 *
 * **③ LA LIGNE RESTE QUAND LE MOUVEMENT EST RÉDUIT.** Elle est tracée
 * d'emblée : une ligne qui relie deux villes PORTE une information — d'où part
 * le trajet, où il va —, là où une pastille de la volée n'en porte aucune.
 */
import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import { useTheme } from '@/hooks/use-theme';
import {
  DUREE_DES_VILLES_MS,
  DUREE_DE_LA_LIGNE_MS,
  devraitAnimer,
  etatFinalApresInterruption,
  traceDeLaLigne,
} from '@/lib/moment-de-reussite';

/** La largeur du trait, en points. Fixe : elle est le support du `scaleX`. */
const LARGEUR_DU_TRAIT = 180;

export type PoigneeDuTrajet = { terminer: () => void };

export function TrajetEnLigne({
  depart,
  arrivee,
  poignee,
}: {
  depart: string;
  arrivee: string;
  /** Pour que l'écran puisse faire SAUTER la séquence à la fin, au toucher. */
  poignee?: Ref<PoigneeDuTrajet>;
}) {
  const theme = useTheme();
  const animationsReduites = useAnimationsReduites();
  const anime = devraitAnimer(animationsReduites);

  const villes = useRef(new Animated.Value(traceDeLaLigne(animationsReduites))).current;
  const ligne = useRef(new Animated.Value(traceDeLaLigne(animationsReduites))).current;

  const terminer = useCallback(() => {
    const fin = etatFinalApresInterruption();
    villes.stopAnimation(() => villes.setValue(fin.villes));
    ligne.stopAnimation(() => ligne.setValue(fin.ligne));
  }, [ligne, villes]);

  useImperativeHandle(poignee, () => ({ terminer }), [terminer]);

  useEffect(() => {
    if (!anime) {
      // Posé fini, pas absent. Et on repose les deux valeurs : le réglage peut
      // être activé PENDANT que l'écran est affiché (le hook écoute).
      const fin = etatFinalApresInterruption();
      villes.setValue(fin.villes);
      ligne.setValue(fin.ligne);
      return;
    }
    villes.setValue(0);
    ligne.setValue(0);
    const sequence = Animated.sequence([
      Animated.timing(villes, {
        toValue: 1,
        duration: DUREE_DES_VILLES_MS,
        useNativeDriver: true,
      }),
      Animated.timing(ligne, {
        toValue: 1,
        duration: DUREE_DE_LA_LIGNE_MS,
        // Un trait qui part vite et finit doucement se lit comme une ARRIVÉE ;
        // une vitesse constante se lit comme une barre de chargement.
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    sequence.start();
    return () => sequence.stop();
  }, [anime, ligne, villes]);

  return (
    <View
      style={styles.bloc}
      // La séquence est décorative : les deux villes sont déjà dites par le
      // titre et la ligne de trajet, juste dessous. Un lecteur d'écran qui les
      // entendrait deux fois lirait un bégaiement.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.rangee, { opacity: villes }]}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {depart}
        </ThemedText>
        <View style={[styles.piste, { backgroundColor: theme.backgroundElement }]}>
          <Animated.View
            style={[
              styles.trait,
              {
                backgroundColor: Brand.mango,
                transform: [
                  // React Native n'a pas de `transformOrigin` : on décale de la
                  // moitié de la largeur, on met à l'échelle, puis on revient.
                  // Sans cela le trait grandirait depuis son CENTRE, vers les
                  // deux villes à la fois — ce qui ne raconte aucun voyage.
                  { translateX: -LARGEUR_DU_TRAIT / 2 },
                  { scaleX: ligne },
                  { translateX: LARGEUR_DU_TRAIT / 2 },
                ],
              },
            ]}
          />
        </View>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {arrivee}
        </ThemedText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bloc: {
    alignItems: 'center',
    marginBottom: Spacing.two,
  },
  rangee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  piste: {
    width: LARGEUR_DU_TRAIT,
    height: 2,
    borderRadius: 1,
    overflow: 'hidden',
  },
  trait: {
    width: LARGEUR_DU_TRAIT,
    height: 2,
    borderRadius: 1,
  },
});
