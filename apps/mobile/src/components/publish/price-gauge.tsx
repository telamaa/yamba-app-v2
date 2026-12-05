/**
 * price-gauge.tsx — OÙ TU TE SITUES, ET CE QUE ÇA CHANGE (D227).
 * =================================================================
 * D111 ter avait posé une piste de 6 px, un trait, une médiane et un mot. Le
 * retour de recette tient en deux mots : « trop simpliste ». Il avait raison
 * pour une raison que personne n'avait mesurée — **le mot ne pouvait pas
 * changer** : sur tout corridor domestique, le plancher de saisie (5 €/kg)
 * était au-dessus du haut de fourchette (3,67), donc le verdict valait
 * « au-dessus du marché » quel que soit le prix. *Un signal toujours présent
 * n'est pas un signal.* Le plancher est descendu à 3 (D227 1A) ; ce composant
 * est l'autre moitié du lot.
 *
 * CE QUI EST MONTRÉ, ET POURQUOI CHAQUE CHOSE Y EST.
 * ① Trois zones NOMMÉES et bornées par leurs chiffres. Une jauge qui n'informe
 *    que par sa teinte n'informe pas la moitié de ses lecteurs : la zone
 *    courante est ÉCRITE, en toutes lettres, sous la piste.
 * ② Un repère qui GLISSE quand le prix change. Un saut dit « autre valeur » ;
 *    un glissement dit « tu t'es déplacé », ce qui est l'information. Et il ne
 *    glisse pas quand le téléphone demande le calme.
 * ③ UNE phrase de conséquence par zone — « tu devrais recevoir plus de
 *    demandes ». Un repère sans conséquence est une décoration : le Voyageur
 *    ne règle pas un prix, il arbitre entre un revenu et une probabilité.
 * ④ « Estimation » quand le corridor est inconnu, au lieu du SILENCE de
 *    D111 ter. Ce qui trompait n'était pas le chiffre de repli, c'était son
 *    silence sur sa nature — et un écran muet laissait le Voyageur sans aucun
 *    repère, ce que D111 ter voulait précisément corriger.
 *
 * CE QUI N'EST PAS MONTRÉ : le détail des modificateurs (corridor, vol direct,
 * départ proche). Le site en fait un popover « Pourquoi ce prix ? » ; sur un
 * téléphone, ce détail appartient à une page d'aide, pas à l'écran où l'on
 * règle un tarif. On garde ce qui change une décision.
 */
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import { useTheme } from '@/hooks/use-theme';
import type { Positionnement } from '@/lib/price-gauge';

/** La durée d'un déplacement de repère. Assez pour être suivi de l'œil, assez
 *  court pour ne pas retarder le cran suivant quand on enchaîne les taps. */
const GLISSEMENT_MS = 220;

export function PriceGauge({
  positionnement,
  zoneLabel,
  conseilLabel,
  fourchetteLabel,
  estimationLabel,
  accessibilityLabel,
}: {
  positionnement: Positionnement;
  /** « Dans le marché », déjà choisi par l'écran dans la langue du lecteur. */
  zoneLabel: string;
  /** La phrase de conséquence de la zone courante. */
  conseilLabel: string;
  /** « Conseillé entre 2,90 € et 3,70 €/kg », déjà mis en forme. */
  fourchetteLabel: string;
  /** Rendu seulement quand `positionnement.estimation` est vrai. */
  estimationLabel: string;
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  const animationsReduites = useAnimationsReduites();
  const { zone, position, debutZoneJuste, finZoneJuste, estimation } = positionnement;

  /**
   * LE REPÈRE EST ANIMÉ, PAS RE-RENDU.
   *
   * `useNativeDriver` ne sait pas animer `left` en pourcentage : on anime donc
   * une valeur de 0 à 1 et on l'interpole en `%`, ce qui reste sur le fil JS —
   * acceptable ici parce qu'il n'y a QU'UN repère et que le geste qui le
   * déplace (un tap sur un cran) n'a aucune autre animation concurrente.
   */
  const glisse = useRef(new Animated.Value(position)).current;

  useEffect(() => {
    if (animationsReduites) {
      // Le réglage demande de ne rien faire BOUGER, pas de retirer ce qui
      // informe : le repère est posé au bon endroit, sans trajet.
      glisse.setValue(position);
      return;
    }
    const mouvement = Animated.timing(glisse, {
      toValue: position,
      duration: GLISSEMENT_MS,
      useNativeDriver: false,
    });
    mouvement.start();
    // Un cran de plus avant la fin du mouvement : on reprend depuis la
    // position courante au lieu d'empiler deux animations sur la même valeur.
    return () => mouvement.stop();
  }, [animationsReduites, glisse, position]);

  const gauche = glisse.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  // La zone courante donne sa couleur au MOT, jamais seule : le mot est
  // toujours là. Teal quand on est dans le marché (la couleur de la zone
  // peinte, juste au-dessus), mangue sinon — l'attention, pas l'alarme.
  const couleurDeZone = zone === 'juste' ? Brand.teal : Brand.mango;

  return (
    <View style={styles.bloc} accessible accessibilityLabel={accessibilityLabel}>
      <View style={[styles.piste, { backgroundColor: theme.backgroundElement }]}>
        <View
          style={[
            styles.zoneJuste,
            {
              left: `${debutZoneJuste * 100}%`,
              width: `${Math.max(finZoneJuste - debutZoneJuste, 0) * 100}%`,
              backgroundColor: theme.tint,
            },
          ]}
        />
        <Animated.View style={[styles.repereBoite, { left: gauche }]}>
          <View
            style={[
              styles.repere,
              { backgroundColor: theme.text, borderColor: theme.background },
            ]}
          />
        </Animated.View>
      </View>

      <View style={styles.legende}>
        <ThemedText type="smallBold" style={{ color: couleurDeZone }}>
          {zoneLabel}
        </ThemedText>
        {estimation ? (
          <View style={[styles.etiquette, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="small" themeColor="textSecondary">
              {estimationLabel}
            </ThemedText>
          </View>
        ) : null}
      </View>

      <ThemedText type="small" themeColor="textSecondary">
        {conseilLabel}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {fourchetteLabel}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  bloc: {
    gap: Spacing.one,
  },
  piste: {
    height: 8,
    borderRadius: 4,
    // PAS d'`overflow: hidden` : le repère DÉBORDE la piste par le haut et le
    // bas, et c'est ce qui le rend visible sur la zone peinte. D111 ter le
    // coupait, d'où un trait de 6 px dans une piste de 6 px.
    marginBottom: Spacing.two,
  },
  zoneJuste: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 4,
    // Un lavis, pas un aplat : la piste reste lisible dessous, et la même
    // valeur tient sur fond clair comme sur fond sombre.
    opacity: 0.45,
  },
  repereBoite: {
    position: 'absolute',
    top: -5,
    // Le repère est posé PAR SON CENTRE : sans ce décalage, un prix au
    // minimum collerait son trait à droite du bord.
    marginLeft: -9,
  },
  repere: {
    width: 18,
    height: 18,
    borderRadius: 9,
    // Le liseré de la couleur du FOND détache la pastille de la zone peinte :
    // sans lui, un repère sombre sur un teal sombre disparaît.
    borderWidth: 3,
  },
  legende: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  etiquette: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: 999,
  },
});
