/**
 * volee-de-pastilles.tsx — la fête de fin de publication (D162)
 * ==============================================================
 * Une volée de pastilles part de la marque de réussite, monte en éventail, retombe et
 * s'efface. La forme « confettis » des applications — et la référence donnée en recette :
 * l'effet neige qu'on voit à Noël.
 *
 * ── CE QU'IL NE DÉCIDE PAS ──────────────────────────────────────────────────────────────
 * Ni le nombre, ni les trajectoires, ni les durées, ni **s'il faut lancer** : tout cela
 * vit dans `lib/volee-de-pastilles.ts`, pur et éprouvé (A223, forme de D110).
 *
 * ── TROIS DÉCISIONS QUI NE SE LISENT PAS ────────────────────────────────────────────────
 *
 * **① UNE SEULE VALEUR ANIMÉE POUR TOUTE LA VOLÉE.** Chaque pastille dérive sa course par
 * `interpolate` depuis la même progression 0 → 1. Trente valeurs animées, ce serait trente
 * ponts à traverser à chaque image ; une seule, c'est une passe du pilote natif — sur un
 * écran qui vient justement de faire une requête réseau.
 *
 * **② `useNativeDriver` IMPOSE `transform` ET `opacity`, ET C'EST UNE CHANCE.** C'est
 * exactement ce dont une pastille a besoin : elle se déplace, elle tourne, elle s'efface.
 * Aucune propriété de mise en page n'est animée, donc aucun calcul de layout par image.
 *
 * **③ L'EFFET EST INVISIBLE AUX LECTEURS D'ÉCRAN ET INERTE AU TOUCHER.** Vingt-quatre vues
 * décoratives annoncées une à une transformeraient un moment de joie en liste
 * interminable ; et une pastille qui intercepte un toucher volerait le geste suivant.
 */
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { DUREE_DE_LA_VOLEE_MS, volee } from '@/lib/volee-de-pastilles';

export function VoleeDePastilles({ active }: { active: boolean }) {
  // `useRef` : une valeur animée recréée à chaque rendu relancerait la course depuis le
  // début (même raison qu'en D152).
  const progression = useRef(new Animated.Value(0)).current;
  // La volée est tirée UNE fois : déterministe, donc identique d'un rendu à l'autre — mais
  // la recalculer à chaque rendu coûterait vingt-quatre fois le générateur pour rien.
  const pastilles = useRef(volee()).current;

  useEffect(() => {
    if (!active) return;
    Animated.timing(progression, {
      toValue: 1,
      duration: DUREE_DE_LA_VOLEE_MS,
      useNativeDriver: true,
    }).start();
  }, [active, progression]);

  if (!active) return null;

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {pastilles.map((p, i) => {
        // Le retard DÉCALE la course dans la progression commune : la pastille reste
        // invisible avant son départ, puis parcourt le reste du temps. C'est ce qui
        // remplace vingt-quatre animations décalées par une seule.
        const debut = p.retard;
        const bornes = [0, debut, debut + (1 - debut) * 0.45, 1];
        return (
          <Animated.View
            key={i}
            style={[
              styles.pastille,
              {
                width: p.cote,
                height: p.cote,
                backgroundColor: p.couleur,
                borderRadius: p.cote / 2,
                opacity: progression.interpolate({
                  inputRange: bornes,
                  outputRange: [0, 1, 1, 0],
                }),
                transform: [
                  {
                    translateX: progression.interpolate({
                      inputRange: [0, debut, 1],
                      outputRange: [0, 0, p.dx],
                    }),
                  },
                  {
                    // Monte puis retombe : la courbe est faite des BORNES, pas d'une
                    // fonction d'accélération — le pilote natif n'interpole que des nombres.
                    translateY: progression.interpolate({
                      inputRange: bornes,
                      outputRange: [0, 0, p.dyHaut, p.dyBas],
                    }),
                  },
                  {
                    rotate: progression.interpolate({
                      inputRange: [0, debut, 1],
                      outputRange: ['0deg', '0deg', `${p.tours * 360}deg`],
                    }),
                  },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pastille: {
    position: 'absolute',
    // Le point de départ : le centre de l'écran, là où la marque est posée.
    left: '50%',
    top: '42%',
  },
});
