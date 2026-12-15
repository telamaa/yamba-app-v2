/**
 * tuile-dajout-de-photo.tsx — UNE seule façon d'ajouter une photo (R48.1 / D337).
 * ===============================================================================
 * **Le constat se compte, il ne se lit pas** (D105). Cinq écrans ajoutent une
 * photo, et ils le proposaient de **deux** façons :
 *
 *   · `booking/content.tsx` — une **tuile carrée à bordure pointillée** avec un
 *     `+`, posée DANS la grille des vignettes. C'est la forme que l'utilisateur a
 *     photographiée le 15/12 : *« l'ajout de la photo doit être identique […]
 *     comme toutes les pages d'ajout d'une photo »* ;
 *   · les **quatre** autres (`deliver`, `pickup`, `ma-version`, `report`) — un
 *     bouton pleine largeur « Ajouter une photo ».
 *
 * **Un contre quatre, et c'est l'un qui gagne**, parce que c'est celui que
 * l'utilisateur désigne. Et la tuile n'existait qu'en **style local** (`thumbAdd`
 * dans la feuille d'un écran) : *une source de vérité qu'on n'importe pas est un
 * commentaire* (D110) — celle-là n'était même pas une source.
 *
 * ── CE QUE CE COMPOSANT NE CHANGE PAS ───────────────────────────────────────
 * **D258 tient toujours sur le fond** : l'invite dit l'**intention**, pas la
 * source — le choix (appareil photo / photothèque) arrive **après**, dans une
 * feuille. *Ce qui change est la forme de l'invite, pas le geste qu'elle ouvre.*
 *
 * ── POURQUOI UNE TUILE PLUTÔT QU'UN BOUTON, EN UNE PHRASE ───────────────────
 * Elle vit **dans la grille** : dès qu'une photo est posée, elle ne coûte plus
 * une ligne de hauteur, elle occupe la place libre à côté des vignettes. *Une
 * invite qui tient dans ce qu'elle remplit ne se paie qu'une fois.*
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { Icone } from '@/components/ui/icone';
import { useTheme } from '@/hooks/use-theme';
/** Le nombre est PUR et vit dans `lib/` : une fiche ne peut pas charger ce fichier (A223). */
import { COTE_DE_LA_TUILE } from '@/lib/tuile-de-photo';

export function TuileDAjoutDePhoto({
  onPressAction,
  nomAccessible,
  /** Le côté, quand l'appelant dessine des vignettes d'une autre taille. */
  cote = COTE_DE_LA_TUILE,
}: {
  onPressAction: () => void;
  /**
   * **Requis par la signature** (D105 2A) : la tuile ne porte qu'un `+`, et un
   * glyphe seul n'a pas de nom implicite.
   */
  nomAccessible: string;
  cote?: number;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nomAccessible}
      onPress={onPressAction}
      style={({ pressed }) => [
        styles.tuile,
        { width: cote, height: cote, borderColor: theme.textSecondary },
        pressed && styles.pressee,
      ]}>
      <View style={styles.centre}>
        <Icone nom="ajouter" taille="grande" couleur={theme.textSecondary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tuile: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centre: { alignItems: 'center', justifyContent: 'center' },
  pressee: { opacity: 0.7 },
});
