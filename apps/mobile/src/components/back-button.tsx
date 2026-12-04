/**
 * back-button.tsx — le retour, en un seul exemplaire (D105).
 * ===========================================================
 * Avant ce fichier, le même geste portait QUATRE costumes : un chevron de
 * 20 px sur les écrans de paiement, de 22 px dans le cadre d'étape, de 26 px
 * sur ville et date, et un lien texte « ‹ Retour » sur le profil. Quatre
 * tailles, trois zones tactiles (`hitSlop` 8, 10, 12), et deux écrans sans
 * aucun nom accessible — un lecteur d'écran y annonçait « bouton », sans plus.
 *
 * Rien de tout cela n'avait été décidé : chaque écran avait recopié son
 * voisin le plus proche. C'est une incohérence qu'on ne voit pas en LISANT le
 * code, seulement en le COMPTANT.
 *
 * Deux variantes survivent, parce qu'elles ont une raison :
 *   • `bare`  — le chevron nu, dans une rangée d'en-tête : il n'a rien à
 *               surmonter, un fond l'alourdirait ;
 *   • `boxed` — le chevron dans un disque, quand il FLOTTE sur du contenu
 *               (cadre d'étape, kit d'envoi) et a besoin d'un fond pour
 *               rester lisible.
 *
 * Ce qui ne varie plus : la taille, la zone tactile, et le NOM — requis par
 * la signature, donc réclamé par TypeScript. D98 2A avait payé cette leçon
 * sur les boutons d'attente ; elle n'avait pas traversé jusqu'aux en-têtes.
 *
 * ── D193 — ET LE GESTE NON PLUS NE VARIE PLUS ──────────────────────────────
 * Ce fichier avait retiré la prop `size` en écrivant *« une charte ne se défait
 * pas par malveillance, elle se défait par une prop de trop »*… puis avait
 * gardé un `onPress: () => void` libre. Mesuré dix-neuf jours plus tard :
 * **25 de ses 29 appelants y écrivaient la même ligne nue**, `router.back()`,
 * qui ne fait RIEN quand la pile est vide. *Une prop qui reçoit vingt-cinq fois
 * la même valeur n'est pas une prop, c'est un défaut d'implémentation déplacé
 * chez l'appelant.*
 *
 * Un bouton de retour sait donc revenir tout seul, et `repli` dit où atterrir
 * quand il n'y a rien derrière (voir `lib/retour.ts`).
 *
 * `onPress` SURVIT, pour les deux appelants qui ne naviguent pas : la porte
 * d'identité (`onDismiss`, D104) et le sélecteur de ville (`onCloseAction`)
 * ferment une incrustation dont le parent décide. *Un bouton qui ferme n'est
 * pas un bouton qui revient*, et les confondre rouvrirait le défaut de
 * composition que D104 a corrigé. C'est une fiche, non le type, qui empêche un
 * vingt-sixième appelant d'y remettre une ligne nue.
 */
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { BACK_BOX_SIZE, BACK_HIT_SLOP, BACK_ICON_SIZE } from '@/lib/back-affordance';
import { revenir } from '@/lib/revenir';
import { useTheme } from '@/hooks/use-theme';

export function BackButton({
  onPress,
  repli,
  label,
  variant = 'bare',
}: {
  /**
   * **À ne passer que pour un geste qui n'est PAS un retour** — fermer une
   * incrustation, par exemple. Absent, le bouton revient en arrière lui-même,
   * et il retombe sur `repli` quand il n'y a rien derrière.
   */
  onPress?: () => void;
  /** La destination naturelle au-dessus de cet écran. Défaut : l'accueil. */
  repli?: string;
  /** Le nom annoncé par un lecteur d'écran. REQUIS : un chevron nu n'a pas
   *  de texte visible, donc pas de nom implicite. */
  label: string;
  variant?: 'bare' | 'boxed';
}) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress ?? (() => revenir(repli))}
      hitSlop={BACK_HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [pressed && styles.pressed]}>
      {variant === 'boxed' ? (
        <View style={[styles.box, { backgroundColor: theme.backgroundElement }]}>
          <Ionicons name="chevron-back" size={BACK_ICON_SIZE} color={theme.text} />
        </View>
      ) : (
        <Ionicons name="chevron-back" size={BACK_ICON_SIZE} color={theme.text} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    width: BACK_BOX_SIZE,
    height: BACK_BOX_SIZE,
    borderRadius: BACK_BOX_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
