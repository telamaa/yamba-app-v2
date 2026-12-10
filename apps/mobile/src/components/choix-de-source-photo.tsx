/**
 * choix-de-source-photo.tsx — UN SEUL BOUTON, PUIS LE CHOIX (D258).
 * ===================================================================
 * **DEMANDÉ MOT POUR MOT** (10/12/2026) : *« Pour la photo pas besoin d'avoir
 * 2 boutons distincts photos, un seul suffit, au clic soit on prend la photo
 * ou on en choisit dans la galerie. »*
 *
 * ── CE QUE ÇA CORRIGE, ET CE QUE ÇA RETOURNE ────────────────────────────────
 * `photo-shelf.tsx` défendait l'inverse, et sa raison écrite était bonne :
 * *« on est devant le colis : la photo se prend, elle ne se cherche pas. Deux
 * boutons = un geste ; une alerte = deux gestes et une liste à lire. »*
 *
 * Elle supposait que les deux boutons tenaient **sur une rangée**. Mesuré sur
 * la capture du 10/12 : ils passent à la ligne — « Prendre une photo » et
 * « Depuis la photothèque » font 96 pt de haut à eux deux, pas 48, et c'est
 * **la moitié de la section photo** pour un choix qu'on fait une fois.
 *
 * > **Un argument d'ergonomie qui repose sur une géométrie se vérifie sur la
 * > géométrie.** Celui-là tenait trois semaines sans qu'on regarde l'écran.
 *
 * ── POURQUOI UNE FEUILLE, ET PAS UN `Alert` ─────────────────────────────────
 * Les trois copies antérieures posaient un `Alert` à trois branches. Sur iOS
 * un *alert* est centré et sert à **décider** (« êtes-vous sûr ? ») ; choisir
 * une route entre deux se fait **en bas**, près du pouce. Sur Android, le motif
 * de Material 3 pour exactement cela est la *modal bottom sheet*.
 *
 * `BottomSheet` d'`@expo/ui` rend **les deux** : un *sheet* SwiftUI sur iOS, un
 * `ModalBottomSheet` Material 3 sur Android. Le voile, la poignée, le geste de
 * glissement et le ressort viennent du système — D143, *on n'imite pas un
 * contrôle que le système fournit.*
 *
 * **`snapPoints` est volontairement ABSENT** : sans lui la feuille **se
 * dimensionne sur son contenu** (lu dans `BottomSheetProps`, pas supposé). Deux
 * rangées n'ont rien à faire dans une détente « half » — *une feuille à demi
 * écran pour deux lignes annonce un contenu qu'elle n'a pas.*
 *
 * ── ⚠️ `RNHostView` N'EST PAS UN ORNEMENT (D148 1D) ─────────────────────────
 * `@expo/ui` 58 monte l'hôte de la feuille avec `pointerEvents: "none"` : le
 * chrome natif reste vivant, le sous-arbre React Native hébergé ne reçoit
 * **aucun** toucher. Le symptôme est « la feuille s'ouvre, rien ne répond
 * dedans », il a été payé une fois sur les deux plateformes, et il se corrige
 * en enveloppant le contenu. On ne le redécouvre pas ici.
 *
 * ── IL NE CONNAÎT AUCUN DICTIONNAIRE ────────────────────────────────────────
 * Ses mots arrivent en `textes`, comme pour `PhotoShelf` : trois écrans le
 * montent et ne parlent pas du même objet (le colis ouvert, la remise, des
 * preuves). *Un composant partagé qui choisirait les mots imposerait le
 * vocabulaire du premier appelant* (D104).
 */
import { BottomSheet, RNHostView } from '@expo/ui';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { SourcePhoto } from '@/hooks/use-photos';

export type TextesDuChoixDeSource = {
  /** Le titre de la feuille — « Ajouter une photo ». */
  titre: string;
  /** « Prendre une photo » — l'appareil photo, en PREMIER (on est devant le colis). */
  prendre: string;
  /** « Depuis la photothèque » */
  photothèque: string;
  /** « Annuler » — explicite, en plus du geste de glissement. */
  annuler: string;
};

export function ChoixDeSourcePhoto({
  ouvert,
  textes,
  onChoisirAction,
  onFermerAction,
}: {
  ouvert: boolean;
  textes: TextesDuChoixDeSource;
  onChoisirAction: (source: SourcePhoto) => void;
  onFermerAction: () => void;
}) {
  const theme = useTheme();

  /**
   * Choisir FERME la feuille **avant** d'ouvrir l'appareil photo : deux
   * présentations modales qui se croisent, c'est le cas où iOS en avale une.
   * L'ordre est donc l'ordre, pas une précaution décorative.
   */
  const choisir = (source: SourcePhoto) => {
    onFermerAction();
    onChoisirAction(source);
  };

  return (
    <BottomSheet isPresented={ouvert} onDismiss={onFermerAction}>
      <RNHostView>
        <View style={styles.feuille}>
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.titre}>
            {textes.titre}
          </ThemedText>

          <Rangee
            nom="appareil-photo"
            label={textes.prendre}
            couleur={theme.text}
            onPress={() => choisir('camera')}
          />
          <Rangee
            nom="image"
            label={textes.photothèque}
            couleur={theme.text}
            onPress={() => choisir('photothèque')}
          />
          {/* Le geste de glissement existe ; **une sortie qui n'existe que sur
              un geste est un raccourci, pas une sortie** (D103). */}
          <Rangee
            nom="fermer"
            label={textes.annuler}
            couleur={theme.textSecondary}
            onPress={onFermerAction}
          />
        </View>
      </RNHostView>
    </BottomSheet>
  );
}

/** Une rangée de la feuille : 56 pt, bien au-dessus du plancher de 44 (D105). */
function Rangee({
  nom,
  label,
  couleur,
  onPress,
}: {
  nom: 'appareil-photo' | 'image' | 'fermer';
  label: string;
  couleur: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.rangee, pressed && styles.pressee]}>
      <Icone nom={nom} taille="moyenne" couleur={couleur} />
      <ThemedText type="default" style={{ color: couleur }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  feuille: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.four },
  titre: { paddingVertical: Spacing.two },
  rangee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
  },
  pressee: { opacity: 0.6 },
});
