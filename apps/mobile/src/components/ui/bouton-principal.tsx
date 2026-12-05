/**
 * bouton-principal.tsx — L'ACTION PRINCIPALE, et elle n'en a qu'une forme (D203)
 * ================================================================================
 * **UNE CHARTE NE SE LIT PAS, ELLE SE COMPTE.**
 *
 * Avant ce composant, le bouton mangue de l'app existait, mesuré :
 *
 *   · en **quatre hauteurs** — 48 (×8), 52 (×5), 44 (×2), 56 (×1) ;
 *   · en **trois rayons** — 12 (×12), 16 (×3), 14 (×1) ;
 *   · avec **trois pressés** — `opacity 0.85`, `opacity 0.6`, et une mangue
 *     assombrie écrite en dur (`#F08700`) ;
 *   · et surtout en **quatre encres** : `#1A1A1A` (×9), `#0B0B0C` (×3),
 *     `#FFFFFF` (×1) et `Brand.encreSurMangue` (×1).
 *
 * **Le blanc donne 2,14 : 1 sur `#FF9900`** — la norme WCAG AA demande 4,5
 * pour un texte normal. Il était sur le bouton de la confirmation de
 * réservation, dernier écran du tunnel de paiement. Les trois autres encres
 * sont entre 8,1 et 9,8.
 *
 * Chacun de ces boutons est défendable seul. *Le défaut est dans leur
 * collection* (D105, mesuré de la même façon sur le chevron de retour).
 *
 * ── CE QUE CE COMPOSANT N'EXPOSE PAS, ET C'EST L'ESSENTIEL ──────────────────
 * Ni `height`, ni `borderRadius`, ni `color`, ni `backgroundColor`. *Une
 * charte ne se défait pas par malveillance, elle se défait par une prop de
 * trop* (D105) — et c'est exactement par là que les quatre hauteurs sont
 * arrivées.
 *
 * La géométrie retenue est **celle de la majorité**, pas une invention : 48 pt
 * (au-dessus des 44 pt que demandent les règles d'Apple), rayon 12, et l'encre
 * du jeton `Brand.encreSurMangue` — créé par D178 lot 2b **précisément pour
 * cela**, et utilisé une fois sur quatorze jusqu'ici.
 *
 * ── POURQUOI PAS `Action` DE `shipment-kit` ─────────────────────────────────
 * `Action` porte trois tons, dont deux ne sont pas mangue, et vit dans un
 * fichier de DOMAINE : ses cinq importateurs sont tous des écrans de colis.
 * *Un composant partagé rangé dans un dossier de domaine n'est importé que par
 * ce domaine.* Le bouton principal vit donc ici, et `Action` le consomme pour
 * son ton `primary`.
 */
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';

export type ProprietesDuBoutonPrincipal = {
  /** Le mot du GESTE, jamais celui de la destination (D200). */
  libelle: string;
  onPressAction: () => void;
  /**
   * Une icône, quand elle AJOUTE quelque chose au mot. Elle est optionnelle à
   * dessein : un bouton qui porte une icône décorative la fait lire, et un
   * lecteur d'écran l'annoncerait en plus du libellé.
   */
  icone?: keyof typeof Ionicons.glyphMap;
  /**
   * **`pending` n'est PAS une désactivation** : c'est le même bouton qui
   * travaille. Il garde sa place et sa hauteur — sinon la page saute sous le
   * pouce au moment précis où l'on vient d'appuyer.
   */
  enCours?: boolean;
  /**
   * **Désactiver est un dernier recours** : A209 veut qu'on n'offre pas un
   * geste pour le refuser ensuite. Quand c'est inévitable (il manque des
   * chiffres à un code), l'écran DIT à côté ce qui manque.
   */
  desactive?: boolean;
  /** La largeur appartient à la MISE EN PAGE, pas au bouton. */
  style?: ViewStyle;
};

export function BoutonPrincipal({
  libelle,
  onPressAction,
  icone,
  enCours = false,
  desactive = false,
  style,
}: ProprietesDuBoutonPrincipal) {
  const inerte = enCours || desactive;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ busy: enCours, disabled: desactive }}
      disabled={inerte}
      onPress={onPressAction}
      style={({ pressed }) => [styles.bouton, style, (pressed || inerte) && styles.enfonce]}>
      {enCours ? (
        <ActivityIndicator size="small" color={Brand.encreSurMangue} />
      ) : icone !== undefined ? (
        <Ionicons name={icone} size={17} color={Brand.encreSurMangue} />
      ) : null}
      <ThemedText type="smallBold" style={styles.libelle}>
        {libelle}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bouton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: Spacing.four,
    backgroundColor: Brand.mango,
  },
  /**
   * **UN SEUL pressé.** Il y en avait trois, dont une mangue assombrie écrite
   * en dur (`#F08700`) qu'aucun jeton ne nommait. L'opacité marche sur les deux
   * thèmes et ne demande aucune seconde couleur.
   */
  enfonce: { opacity: 0.6 },
  /** L'encre sur une surface mangue appartient à la MARQUE (D178 lot 2b). */
  libelle: { color: Brand.encreSurMangue },
});
