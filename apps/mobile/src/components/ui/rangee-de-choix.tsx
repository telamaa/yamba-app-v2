/**
 * rangee-de-choix.tsx — une rangée de liste groupée qui porte un CHOIX (D206)
 * ===========================================================================
 * Libellé à gauche, **coche à droite quand c'est celui-là**. C'est la rangée
 * des Réglages d'iOS et des listes Material quand on choisit UNE valeur parmi
 * plusieurs — et c'est ce que la feuille de filtres revendiquait en commentaire
 * sans l'avoir.
 *
 * ── POURQUOI UN COMPOSANT DE PLUS, ET PAS `RangeeDeReglage` ─────────────────
 * Celle-ci demande une **icône de tête** et rend un **chevron** dès qu'elle est
 * pressable : les deux disent « ceci ouvre autre chose », ce qui est l'inverse
 * d'un choix qui se prend sur place. L'élargir par deux props d'exception
 * reviendrait à écrire un second composant à l'intérieur du premier. *Un
 * gabarit se généralise par une prop nommée (D150 1G), mais deux grammaires
 * différentes font deux composants.* Ce qu'elles PARTAGENT — la hauteur de
 * rangée, le retrait du séparateur, le rayon du bloc — vit dans
 * `gabarit-de-reglages.ts`, et c'est de là que les deux le lisent.
 *
 * ── CE QU'ELLE N'EXPOSE PAS ─────────────────────────────────────────────────
 * Ni hauteur, ni couleur, ni taille de coche : la leçon de D105 (`BackButton`
 * sans prop `size`). *Une charte ne se défait pas par malveillance, elle se
 * défait par une prop de trop.*
 */
import { Pressable, StyleSheet } from 'react-native';

import { Icone } from '@/components/ui/icone';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { HAUTEUR_DE_RANGEE } from '@/lib/gabarit-de-reglages';

export type ProprietesDeRangeeDeChoix = {
  libelle: string;
  choisi: boolean;
  onPressAction: () => void;
};

export function RangeeDeChoix({ libelle, choisi, onPressAction }: ProprietesDeRangeeDeChoix) {
  return (
    <Pressable
      onPress={onPressAction}
      accessibilityRole="button"
      // L'état part avec le nom : un lecteur d'écran annonce « sélectionné »,
      // il ne devine pas une coche posée à côté.
      accessibilityState={{ selected: choisi }}
      accessibilityLabel={libelle}
      style={({ pressed }) => [styles.rangee, pressed && styles.pressee]}>
      <ThemedText style={styles.libelle} numberOfLines={1}>
        {libelle}
      </ThemedText>
      {/* La coche ne porte pas de nom accessible : `accessibilityState` l'a
          déjà dit, et le lecteur d'écran l'annoncerait deux fois. */}
      {choisi ? <Icone nom="coche" taille="petite" couleur={Brand.mango} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rangee: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: HAUTEUR_DE_RANGEE,
    gap: 12,
  },
  // Le libellé cède avant la coche : une coche tronquée ne veut plus rien dire.
  libelle: { flexShrink: 1 },
  pressee: { opacity: 0.6 },
});
