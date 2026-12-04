/**
 * bandeau-dannulation.tsx — « Retiré des favoris · Annuler » (P1)
 * ===============================================================
 * **UN CONTRÔLE REDESSINÉ, ET D143 EXIGE QU'IL PORTE SA RAISON.** Android a la
 * `Snackbar`, iOS n'a **rien** : ni composant système, ni motif nommé dans les
 * Human Interface Guidelines. Il n'existe donc aucun contrôle natif à utiliser
 * des deux côtés, et c'est précisément le cas que la doctrine autorise.
 *
 * Ce qui reste natif, et ce n'est pas rien : la typographie du thème, les
 * couleurs du design system, le retour haptique de la plateforme, le respect de
 * « Réduire les animations », et l'annonce au lecteur d'écran par le mécanisme
 * de chaque OS.
 *
 * ── CE QU'IL REMPLACE, ET POURQUOI ──────────────────────────────────────────
 * D148 1A laissait la carte retirée EN PLACE, atténuée, avec une barre
 * d'annulation sous elle. Le retour était instantané et n'a pas été lu comme
 * tel : *une carte encore présente dit « rien ne s'est passé », quelle que soit
 * son opacité.* La carte s'en va donc, et l'annulation vient ici.
 *
 * ── TROIS DÉCISIONS DE FORME ────────────────────────────────────────────────
 *
 * **① IL NE RECOUVRE PAS LA BARRE D'ONGLETS.** `ReserveBasse` est la hauteur
 * que le dépôt réserve déjà sous ses listes : le bandeau se pose dessus, pas
 * dessus la barre. Un bandeau qui masque la navigation échange un problème
 * contre un autre.
 *
 * **② L'ACTION EST À DROITE, ET ELLE EST LA SEULE CHOSE TAPABLE.** Le bandeau
 * entier n'est pas pressable : un pouce qui vise « Annuler » et manque ne doit
 * pas déclencher autre chose, et surtout pas congédier le bandeau — ce qui
 * rendrait le retrait définitif par maladresse.
 *
 * **③ 44 pt DE CIBLE MINIMUM** (Apple HIG) sur l'action, même si le texte est
 * court. C'est la mesure que le dépôt applique déjà partout (D105, D101).
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import { devraitVibrer } from '@/lib/moment-de-reussite';
import { DUREE_DE_SORTIE_MS, gesteDeRetrait } from '@/lib/retrait-annulable';

type Proprietes = {
  /** Le bandeau est-il à l'écran ? Le parent tient la fenêtre, pas lui. */
  visible: boolean;
  message: string;
  libelleDeLAction: string;
  onAnnulerAction: () => void;
};

/**
 * Le retour haptique du retrait. **Léger, et non « réussi »** : retirer un
 * favori n'est pas un accomplissement. `marque-de-reussite.tsx` utilise
 * `Success` pour une fin de parcours ; ici c'est un simple accusé de geste.
 *
 * Le `catch` silencieux reprend la raison écrite dans ce fichier-là : un
 * appareil sans moteur haptique lève `UnavailabilityError`, et un retour
 * tactile absent ne doit pas casser un écran.
 */
async function accuserLeGeste(): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      await Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Clock_Tick);
      return;
    }
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    /* Pas de moteur haptique : sans conséquence. */
  }
}

export function BandeauDannulation({
  visible,
  message,
  libelleDeLAction,
  onAnnulerAction,
}: Proprietes) {
  const theme = useTheme();
  const reduites = useAnimationsReduites();
  const { anime } = gesteDeRetrait(reduites);

  /**
   * **L'opacité part de 1 quand on n'anime pas.** `useRef` fige la valeur
   * initiale au premier rendu : si le réglage d'accessibilité arrive APRÈS (il
   * est lu de façon asynchrone), c'est l'effet ci-dessous qui corrige, pas
   * l'initialisation. *Une valeur initiale dépendant d'une lecture asynchrone
   * est fausse au premier rendu par construction.*
   */
  const opacite = useRef(new Animated.Value(0)).current;
  const glissement = useRef(new Animated.Value(0)).current;
  /** Pour n'accuser le geste qu'à l'APPARITION, pas à chaque rendu. */
  const dejaAnnonce = useRef(false);

  useEffect(() => {
    if (!visible) {
      dejaAnnonce.current = false;
      if (!anime) {
        opacite.setValue(0);
        glissement.setValue(0);
        return;
      }
      Animated.timing(opacite, {
        toValue: 0,
        duration: DUREE_DE_SORTIE_MS,
        useNativeDriver: true,
      }).start();
      return;
    }

    if (!dejaAnnonce.current) {
      dejaAnnonce.current = true;
      /**
       * **L'ANNONCE AU LECTEUR D'ÉCRAN EST EXPLICITE, et c'est nécessaire.**
       * Un bandeau qui apparaît sans que le focus s'y déplace est invisible à
       * VoiceOver comme à TalkBack : le membre ne saurait ni que le retrait a
       * eu lieu, ni qu'une annulation existe. On n'VOLE PAS le focus (ce qui
       * interromprait la lecture en cours) — on ANNONCE.
       */
      AccessibilityInfo.announceForAccessibility(`${message}. ${libelleDeLAction}`);
      if (devraitVibrer(reduites)) void accuserLeGeste();
    }

    if (!anime) {
      opacite.setValue(1);
      glissement.setValue(0);
      return;
    }
    glissement.setValue(12);
    Animated.parallel([
      Animated.timing(opacite, {
        toValue: 1,
        duration: DUREE_DE_SORTIE_MS,
        useNativeDriver: true,
      }),
      Animated.timing(glissement, {
        toValue: 0,
        duration: DUREE_DE_SORTIE_MS,
        useNativeDriver: true,
      }),
    ]).start();
  }, [anime, glissement, libelleDeLAction, message, opacite, reduites, visible]);

  // `pointerEvents: 'box-none'` : la zone transparente autour du bandeau laisse
  // passer les touchers vers la liste en dessous.
  return (
    <View style={styles.zone} pointerEvents="box-none">
      <Animated.View
        style={[
          styles.bandeau,
          {
            backgroundColor: theme.backgroundSelected,
            opacity: opacite,
            transform: [{ translateY: glissement }],
          },
        ]}
        /* Android annonce les changements de cette région tout seul ; iOS passe
           par `announceForAccessibility` ci-dessus. Les deux sont nécessaires :
           aucun des deux ne couvre l'autre plateforme. */
        accessibilityLiveRegion="polite"
        pointerEvents={visible ? 'auto' : 'none'}>
        <ThemedText type="small" style={styles.message} numberOfLines={2}>
          {message}
        </ThemedText>
        <Pressable
          onPress={onAnnulerAction}
          accessibilityRole="button"
          accessibilityLabel={libelleDeLAction}
          hitSlop={Spacing.two}
          style={styles.action}>
          <ThemedText type="smallBold" style={{ color: Brand.mango }}>
            {libelleDeLAction}
          </ThemedText>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  zone: {
    position: 'absolute',
    left: 0,
    right: 0,
    // Au-dessus de la barre d'onglets, jamais dessus : `ReserveBasse` est la
    // hauteur que le dépôt réserve déjà sous ses listes.
    bottom: ReserveBasse + Spacing.two,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
  },
  bandeau: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    borderRadius: 12,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
    minHeight: 48,
  },
  message: { flex: 1 },
  // 44 pt : la cible minimale d'Apple, appliquée même sur un texte court.
  action: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
