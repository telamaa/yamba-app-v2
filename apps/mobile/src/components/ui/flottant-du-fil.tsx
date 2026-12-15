/**
 * flottant-du-fil.tsx — la porte du fil, flottante et toujours visible (R43.3 / D330).
 * ====================================================================================
 * **Le retour** : *« le bouton “Écrire à XXX” est trop bas et peu visible au premier
 * coup […] un bouton flottant en bas à droite, icône chat, qui reste visible peu
 * importe où je suis dans la page »*. Mesuré avant d'écrire : la porte du fil était la
 * **sixième carte** de l'écran. *Une action qu'il faut mériter par un défilement n'est
 * pas offerte, elle est cachée.*
 *
 * **POURQUOI CE CONTRÔLE EST DESSINÉ — la raison exigée par D143.**
 * · **Apple n'a aucune primitive de bouton flottant.** Il n'y a rien à ne pas
 *   redessiner : le motif n'existe pas dans la HIG, et c'est pourquoi le dépôt publie
 *   depuis un ONGLET sur iOS (`bouton-action-flottant.tsx` ne rend rien côté Apple).
 * · **Material 3 en a une, et la réserve à l'action PRINCIPALE de l'écran.** Celle de
 *   `deal/[id]` est « Prendre en charge » / « Remettre le colis », servie par un
 *   `BoutonPrincipal` dans le flux. Un second `FloatingActionButton` Compose
 *   contredirait la règle de Material elle-même.
 * Donc **un seul motif, dessiné, sur les deux OS** — et rien d'inventé : la géométrie
 * vient de `lib/flottant-du-fil.ts`, l'icône du catalogue (`message`), la pastille de
 * `libelleDePastille`, le plancher tactile de `CIBLE_TACTILE_MINIMALE`.
 *
 * **Et il ne porte AUCUNE ombre**, parce que le natif n'en porte nulle part : zéro
 * `shadowOpacity` dans toute l'app (mesuré le 15/12), et D99 a aplati les cartes
 * exprès. Ce qui le détache du contenu qui défile dessous est un **halo** de la
 * couleur du fond, pas une élévation — *on ne fait pas entrer une primitive visuelle
 * pour un seul bouton.*
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Brand } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { libelleDePastille } from '@/lib/barre-native';
import { ancrageBas, MARGE_DU_FLOTTANT, TAILLE_DU_FLOTTANT } from '@/lib/flottant-du-fil';
import { CIBLE_TACTILE_MINIMALE } from '@/lib/icones';

export function FlottantDuFil({
  onPress,
  nomAccessible,
  nonLus = 0,
}: {
  onPress: () => void;
  /**
   * **Requis par la signature** (D105 2A) : un glyphe seul n'a pas de nom implicite,
   * et « bouton » n'est pas une destination. L'appelant y met le prénom.
   */
  nomAccessible: string;
  /** Les non-lus du fil, s'il y en a. Zéro ne se dessine pas. */
  nonLus?: number;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pastille = libelleDePastille(nonLus);

  return (
    /**
     * `pointerEvents="box-none"` : le cadre d'ancrage ne doit pas avaler les
     * touches destinées au contenu qui passe dessous — le défaut exact que
     * `bouton-action-flottant.android.tsx` nomme pour son `Host`.
     */
    <View style={[styles.ancrage, { bottom: ancrageBas(insets.bottom) }]} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={nomAccessible}
        onPress={onPress}
        style={({ pressed }) => [
          styles.bouton,
          {
            backgroundColor: Brand.mango,
            // Le halo : il sépare du contenu sans introduire d'ombre.
            borderColor: theme.background,
            opacity: pressed ? 0.85 : 1,
          },
        ]}>
        <Icone nom="message" taille="grande" couleur={Brand.encreSurMangue} />
      </Pressable>

      {pastille !== undefined ? (
        <View
          /**
           * **L'encre du bouton est déjà la mangue**, donc la pastille ne peut pas
           * l'être : on prend l'inverse du fond, qui contraste dans les DEUX thèmes.
           * `theme.refus` aurait été un piège — il vaut `#FCA5A5` en sombre, et du
           * blanc dessus ne se lit pas.
           */
          style={[
            styles.pastille,
            { backgroundColor: theme.text, borderColor: theme.background },
          ]}
          /**
           * La pastille est **décorative** : son compte est déjà dans le nom
           * accessible du bouton. L'annoncer deux fois ferait lire « 3 · Écrire à
           * Awa · 3 » — *dire deux fois n'est pas dire mieux.*
           */
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <ThemedText type="small" style={[styles.pastilleTexte, { color: theme.background }]}>
            {pastille}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ancrage: {
    position: 'absolute',
    right: MARGE_DU_FLOTTANT,
  },
  bouton: {
    width: TAILLE_DU_FLOTTANT,
    height: TAILLE_DU_FLOTTANT,
    minWidth: CIBLE_TACTILE_MINIMALE,
    minHeight: CIBLE_TACTILE_MINIMALE,
    borderRadius: TAILLE_DU_FLOTTANT / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastille: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastilleTexte: { fontFamily: Font.bold },
});
