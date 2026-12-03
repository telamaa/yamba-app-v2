/**
 * marque-de-reussite.tsx — le moment, pas l'état (D152)
 * =====================================================
 * La coche de fin de publication était **statique** : teal sur un fond neutre,
 * posée là. C'est un état. Ce composant en fait un moment — une marque qui
 * arrive, une auréole qui s'ouvre derrière elle, et une vibration de
 * confirmation.
 *
 * ── CE QU'IL NE DÉCIDE PAS ──────────────────────────────────────────────────
 * Ni les durées, ni les échelles, ni s'il faut animer : tout cela vit dans
 * `lib/moment-de-reussite.ts`, **pur**, que le harnais charge (A223). Ici il n'y
 * a que le branchement — forme de D110.
 *
 * ── TROIS DÉCISIONS QUI NE SE LISENT PAS ────────────────────────────────────
 *
 * **① `useNativeDriver` SUR LES DEUX ANIMATIONS.** `transform` et `opacity` sont
 * les seules propriétés que le pilote natif sait animer — c'est précisément
 * pourquoi la marque GRANDIT au lieu de changer de taille, et pourquoi
 * l'auréole s'ouvre en `scale` plutôt qu'en `width`. Une animation qui repasse
 * par le pont JavaScript saute sur un écran qui vient de faire une requête.
 *
 * **② QUAND « RÉDUIRE LES ANIMATIONS » EST ACTIF, LA MARQUE EST LÀ, FINIE.**
 * Elle ne disparaît pas : *le réglage demande de ne rien faire bouger, pas de
 * retirer ce qui informe.* L'auréole, elle, ne s'affiche pas du tout — elle ne
 * porte aucune information, c'est du mouvement pur.
 *
 * **③ L'HAPTIQUE NE SUIT PAS LE MÊME RÉGLAGE, ET ELLE EST ENVELOPPÉE.** Une
 * vibration n'est pas un mouvement (D152 1C). Et `notificationAsync` **lève**
 * `UnavailabilityError` quand le module natif manque — lu dans `Haptics.js` :
 * *un écran de réussite ne doit pas planter parce que l'appareil ne sait pas
 * vibrer.*
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import { Icone } from '@/components/ui/icone';
import { Brand } from '@/constants/theme';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import {
  DUREE_DE_LA_MARQUE_MS,
  DUREE_DE_LAUREOLE_MS,
  ECHELLE_DE_DEPART,
  ECHELLE_FINALE,
  RETARD_DE_LAUREOLE_MS,
  devraitAnimer,
  devraitVibrer,
  echelleSansAnimation,
} from '@/lib/moment-de-reussite';

/** Le côté de la pastille — la même que celle qu'elle remplace. */
const COTE = 64;

/**
 * **TROIS SURFACES, TROIS APPELS, TOUS LUS DANS LE PAQUET INSTALLÉ.**
 *
 * · Android : `performAndroidHapticsAsync(Confirm)`, **parce que la
 *   documentation d'`expo-haptics` dit elle-même que `Vibrator` n'est pas
 *   recommandé** et que ce chemin n'exige pas la permission `VIBRATE`.
 * · iOS et web : `notificationAsync(Success)` → `UINotificationFeedbackType`
 *   côté Apple, et `navigator.vibrate` côté navigateur (le manifeste du paquet
 *   ne déclare que les modules NATIFS : un repli web existe bel et bien).
 *
 * Tout est avalé : l'absence de retour haptique n'est pas une erreur d'écran.
 */
async function confirmer(): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      await Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm);
      return;
    }
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    /* Pas de moteur haptique, ou module absent : la réussite reste visible. */
  }
}

export function MarqueDeReussite({ nomAccessible }: { nomAccessible: string }) {
  const reduites = useAnimationsReduites();
  const animer = devraitAnimer(reduites);

  // `useRef` et non `useState` : une valeur animée ne provoque pas de rendu, et
  // la recréer à chaque rendu relancerait l'animation depuis le début.
  // **D162 0B — LA MARQUE PART FINIE, et c'est un défaut corrigé, pas un détail.**
  // Elle partait à 0,6 et n'atteignait 1 que dans l'effet. Or l'effet SORT quand le
  // réglage d'accessibilité n'a pas encore répondu (`null`) — et son `catch` est
  // silencieux, donc une lecture ratée garde `null` POUR TOUJOURS. Résultat, vu sur un
  // iPhone réel : ni vibration, ni animation, **et une marque visiblement rabougrie**,
  // sans que rien ne le signale. *Une valeur « on ne sait pas » qui court-circuite
  // l'affichage ne protège pas l'utilisateur : elle lui retire l'information.*
  // La règle : **l'inconnu n'empêche jamais ce qui INFORME, il n'empêche que ce qui BOUGE.**
  const echelle = useRef(new Animated.Value(ECHELLE_FINALE)).current;
  const aureole = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Tant que le réglage n'a pas répondu (`null`), on ne BOUGE rien — mais la marque est
    // déjà posée, finie, par sa valeur initiale (voir ci-dessus).
    if (reduites === null) return;

    if (devraitVibrer(reduites)) void confirmer();

    if (!animer) {
      echelle.setValue(echelleSansAnimation());
      return;
    }

    // On repart de l'échelle de départ pour que la croissance se VOIE : la marque était
    // posée finie en attendant la réponse du réglage.
    echelle.setValue(ECHELLE_DE_DEPART);

    Animated.parallel([
      Animated.timing(echelle, {
        toValue: ECHELLE_FINALE,
        duration: DUREE_DE_LA_MARQUE_MS,
        useNativeDriver: true,
      }),
      Animated.timing(aureole, {
        toValue: 1,
        duration: DUREE_DE_LAUREOLE_MS,
        delay: RETARD_DE_LAUREOLE_MS,
        useNativeDriver: true,
      }),
    ]).start();
  }, [reduites, animer, echelle, aureole]);

  return (
    <View style={styles.zone} accessibilityRole="image" accessibilityLabel={nomAccessible}>
      {/* L'auréole ne porte AUCUNE information : elle ne s'affiche donc pas du
          tout quand le mouvement est réduit, contrairement à la marque. */}
      {animer ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.aureole,
            {
              opacity: aureole.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
              transform: [
                { scale: aureole.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.6] }) },
              ],
            },
          ]}
        />
      ) : null}
      <Animated.View style={[styles.pastille, { transform: [{ scale: echelle }] }]}>
        <Icone nom="coche" taille="grande" couleur={Brand.teal} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { width: COTE, height: COTE, alignItems: 'center', justifyContent: 'center' },
  aureole: {
    position: 'absolute',
    width: COTE,
    height: COTE,
    borderRadius: COTE / 2,
    backgroundColor: Brand.teal,
  },
  pastille: {
    width: COTE,
    height: COTE,
    borderRadius: COTE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    // Le fond reste celui du produit : la célébration est dans le MOUVEMENT, pas
    // dans une couleur de fête qu'aucun autre écran ne parle.
    backgroundColor: 'rgba(15,118,110,0.12)',
  },
});
