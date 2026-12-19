/**
 * trait-pointille.tsx — UN POINTILLÉ QUI S'AFFICHE VRAIMENT (R77.31).
 * =====================================================================
 * ⛔ **`borderStyle: 'dashed'` SUR UN SEUL CÔTÉ REND UN TRAIT PLEIN.**
 *
 * C'est une limite connue de React Native : le style de bordure n'est honoré
 * que si **tous** les côtés portent une bordure, et que le rayon est nul. Un
 * `borderLeftWidth: 1` + `borderStyle: 'dashed'` compile, passe le typecheck,
 * passe les fiches — **et dessine un trait continu**. La recette l'a vu en
 * trois mots : *« il manque des pointillés ».*
 *
 * > *Une propriété acceptée n'est pas une propriété appliquée.* Le typecheck
 * > garde la FORME d'un style ; seul l'écran dit s'il a produit quelque chose.
 *
 * ── CE QUE FAIT CELUI-CI ───────────────────────────────────────────────────
 * Il **dessine** les tirets : une file de petits segments, clippée par son
 * conteneur (`overflow: 'hidden'`). Le nombre est volontairement généreux et
 * fixe — *un pointillé qui doit mesurer sa longueur avant de s'afficher
 * clignote au premier rendu*, et ici la coupe fait le travail gratuitement.
 */
import { StyleSheet, View } from 'react-native';

/** De quoi couvrir la plus longue ligne de l'écran, coupe comprise. */
const SEGMENTS = 64;
const TIRET = 3;
const ESPACE = 3;
const EPAISSEUR = 1;

export function TraitPointille({
  sens, couleur,
}: {
  sens: 'horizontal' | 'vertical';
  couleur: string;
}) {
  const vertical = sens === 'vertical';
  return (
    <View
      // Décoratif : il n'ajoute rien à ce que le texte dit déjà.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={vertical ? styles.colonne : styles.ligne}>
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <View
          key={i}
          style={[vertical ? styles.tiretVertical : styles.tiretHorizontal, { backgroundColor: couleur }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', overflow: 'hidden', height: EPAISSEUR },
  colonne: { flexDirection: 'column', alignItems: 'center', overflow: 'hidden', flex: 1, width: EPAISSEUR },
  tiretHorizontal: { width: TIRET, height: EPAISSEUR, marginRight: ESPACE },
  tiretVertical: { height: TIRET, width: EPAISSEUR, marginBottom: ESPACE },
});
