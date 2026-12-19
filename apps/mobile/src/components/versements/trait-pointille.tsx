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
 *
 * ── ⛔ ET LA COUPE NE DISPENSE PAS DE CONTRAINDRE LA TAILLE ────────────────
 * `overflow: 'hidden'` coupe le DESSIN ; il ne retire rien à la **mesure**.
 * Posé dans une colonne sans hauteur définie, ce composant a demandé ses
 * 64 segments — **≈ 380 px** — et la frise d'un virement s'est étirée sur tout
 * l'écran. *Ce qu'on cache occupe encore la place qu'on ne lui a pas refusée.*
 *
 * Le sens **horizontal** est sauf : sa `height` fixe le contraint. Le sens
 * **vertical**, lui, ne doit jamais décider de sa hauteur — c'est à l'appelant
 * de la lui donner, et la frise le fait en le posant **hors du flux**
 * (`position: 'absolute'`), de sorte que la hauteur d'une étape soit celle de
 * son TEXTE, et rien d'autre.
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
  /**
   * ⚠️ **`height: '100%'`, et surtout PAS `flex: 1`.** Il épouse la hauteur que
   * l'appelant lui donne — et c'est cette hauteur-là qui coupe les tirets. Sans
   * elle, la colonne se dimensionne sur son CONTENU (64 tirets ≈ 380 px) et
   * déborde de son cadre : *ce qu'on cache occupe encore la place qu'on ne lui
   * a pas refusée.*
   */
  colonne: {
    flexDirection: 'column', alignItems: 'center', overflow: 'hidden',
    width: EPAISSEUR, height: '100%',
  },
  tiretHorizontal: { width: TIRET, height: EPAISSEUR, marginRight: ESPACE },
  tiretVertical: { height: TIRET, width: EPAISSEUR, marginBottom: ESPACE },
});
