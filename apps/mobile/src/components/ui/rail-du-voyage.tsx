/**
 * rail-du-voyage.tsx — les trois crans RELIÉS, et le point qui les remonte (D220)
 * ================================================================================
 * **UN CONTRÔLE REDESSINÉ, ET D143 EXIGE SA RAISON.** Ni iOS ni Android ne
 * fournissent de « timeline » système : UIKit n'a pas d'équivalent, et le
 * `Stepper` de Material 3 est un composant de bibliothèque, pas du système.
 * Ce qui reste natif : la typographie du thème, les icônes par leur SENS
 * (`lib/icones.ts`), « Réduire les animations », et un ordre de lecture que
 * VoiceOver et TalkBack suivent ligne par ligne.
 *
 * ── CE QU'IL NE DÉCIDE PAS ──────────────────────────────────────────────────
 * Ni la durée, ni la fraction remplie, ni la hauteur d'un cran, ni **s'il faut
 * jouer** : tout cela vit dans `lib/trace-du-voyage.ts`, pur et éprouvé — la
 * forme que D162 a donnée à la volée de pastilles.
 *
 * ── TROIS DÉCISIONS QUI NE SE LISENT PAS ────────────────────────────────────
 *
 * **① UNE SEULE VALEUR ANIMÉE.** Le point dérive sa course d'une progression
 * 0 → 1 par `interpolate`, et son effacement de la même. Deux valeurs, ce
 * seraient deux ponts à traverser à chaque image ; une seule passe par le
 * pilote natif (`useNativeDriver`).
 *
 * **② LE POINT EST INERTE AU TOUCHER ET INVISIBLE AUX LECTEURS D'ÉCRAN.**
 * Il ne porte aucune information que les pastilles ne portent déjà — c'est du
 * mouvement, et WCAG 1.4.1 interdit qu'une information passe par lui seul.
 *
 * **③ LA GÉOMÉTRIE EST FIXE, DONC CALCULÉE.** Chaque cran fait exactement
 * `HAUTEUR_DE_CRAN`, le rail va du centre du premier au centre du dernier.
 * *Une géométrie fixe se calcule ; une géométrie mesurée se débogue* — et un
 * `onLayout` qui mesure zéro au premier rendu est un défaut que ce dépôt a
 * déjà payé (D103).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import {
  DUREE_DE_LA_FONTE_MS,
  DUREE_DU_TRACE_MS,
  HAUTEUR_DE_CRAN,
  devraitTracer,
  fractionRemplie,
  longueurDuRail,
  phraseVisible,
} from '@/lib/trace-du-voyage';

export type CranDuVoyage = {
  cle: string;
  libelle: string;
  fait: boolean;
};

export function RailDuVoyage({
  crans,
  phrase,
}: {
  crans: readonly CranDuVoyage[];
  /** La phrase de valeur, posée une fois le point arrivé. */
  phrase: string;
}) {
  const theme = useTheme();
  const reduites = useAnimationsReduites();

  const poses = crans.filter((c) => c.fait).length;
  const rail = longueurDuRail(crans.length);
  const remplie = fractionRemplie(poses, crans.length);

  /**
   * `dejaJoue` ne redevient JAMAIS faux : la demande dit « joué une seule fois
   * par affichage », et un effet qui se rejoue à chaque changement d'état
   * (un cran posé, une relecture) deviendrait un clignotement.
   */
  const [dejaJoue, setDejaJoue] = useState(false);
  const [traceFinie, setTraceFinie] = useState(false);
  const trace = devraitTracer({ poses, animationsReduites: reduites, dejaJoue });

  const progression = useRef(new Animated.Value(0)).current;
  const animation = useRef<Animated.CompositeAnimation | null>(null);

  /** Au toucher, on va DIRECTEMENT à la fin : interrompre n'est pas annuler. */
  const interrompre = () => {
    animation.current?.stop();
    progression.setValue(1);
    setTraceFinie(true);
  };

  useEffect(() => {
    if (!trace) return;
    setDejaJoue(true);
    const course = Animated.timing(progression, {
      toValue: 1,
      duration: DUREE_DU_TRACE_MS + DUREE_DE_LA_FONTE_MS,
      useNativeDriver: true,
    });
    animation.current = course;
    course.start(({ finished }) => {
      if (finished) setTraceFinie(true);
    });
    return () => course.stop();
    // `trace` suffit : il porte déjà `dejaJoue`, le réglage et le nombre de crans.
  }, [trace, progression]);

  const part = DUREE_DU_TRACE_MS / (DUREE_DU_TRACE_MS + DUREE_DE_LA_FONTE_MS);

  return (
    // Le toucher n'ouvre rien et ne navigue nulle part : il ABRÈGE. Sans rôle
    // de bouton, donc, et sans nom accessible — il n'y a rien à annoncer.
    <Pressable onPress={interrompre} accessible={false}>
      <View style={styles.bloc}>
        {/* La colonne des pastilles, avec le rail derrière elles. */}
        <View style={styles.colonne}>
          <View
            style={[styles.rail, { height: rail, backgroundColor: theme.backgroundSelected }]}
          />
          <View
            style={[styles.rail, { height: rail * remplie, backgroundColor: theme.text }]}
          />
          {trace && !traceFinie ? (
            <Animated.View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.point,
                {
                  backgroundColor: Brand.mango,
                  opacity: progression.interpolate({
                    inputRange: [0, part, 1],
                    outputRange: [1, 1, 0],
                  }),
                  transform: [
                    {
                      translateY: progression.interpolate({
                        inputRange: [0, part, 1],
                        outputRange: [0, rail * remplie, rail * remplie],
                      }),
                    },
                  ],
                },
              ]}
            />
          ) : null}

          {crans.map((cran) => (
            <View key={cran.cle} style={styles.cran}>
              <Icone
                nom={cran.fait ? 'coche-cercle' : 'cercle'}
                taille="petite"
                couleur={cran.fait ? theme.text : theme.textSecondary}
              />
            </View>
          ))}
        </View>

        {/* Les libellés, dans leur propre colonne : le rail reste rectiligne
            quel que soit le nombre de lignes d'un libellé. */}
        <View style={styles.libelles}>
          {crans.map((cran) => (
            <View key={cran.cle} style={styles.cran}>
              <ThemedText
                type="small"
                themeColor={cran.fait ? 'text' : 'textSecondary'}
                numberOfLines={2}>
                {cran.libelle}
              </ThemedText>
            </View>
          ))}
        </View>
      </View>

      {/* La phrase ne BOUGE pas : elle apparaît une fois le point posé.
          *On ne lit pas un texte en mouvement.* */}
      {phraseVisible({ trace, traceFinie }) ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.phrase}>
          {phrase}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bloc: { flexDirection: 'row', gap: Spacing.two },
  colonne: { width: 24, alignItems: 'center' },
  /** Le rail part du CENTRE du premier cran : `HAUTEUR_DE_CRAN / 2`. */
  rail: { position: 'absolute', top: HAUTEUR_DE_CRAN / 2, width: 2, borderRadius: 1 },
  point: { position: 'absolute', top: HAUTEUR_DE_CRAN / 2 - 4, width: 8, height: 8, borderRadius: 4 },
  cran: { height: HAUTEUR_DE_CRAN, justifyContent: 'center' },
  libelles: { flex: 1 },
  phrase: { marginTop: Spacing.two },
});
