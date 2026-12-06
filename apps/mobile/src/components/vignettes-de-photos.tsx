/**
 * vignettes-de-photos.tsx — DES PHOTOS QU'ON PEUT VRAIMENT REGARDER (D241).
 * ============================================================================
 * `PhotoShelf` sert à PRENDRE des photos (appareil, photothèque, retrait,
 * réessai). Celui-ci sert à en REGARDER : les clichés que l'Expéditeur a joints
 * à sa déclaration, que le Voyageur doit comparer au colis ouvert devant lui.
 *
 * ── POURQUOI ELLES S'AGRANDISSENT, ET POURQUOI C'EST LE SUJET ───────────────
 * Une vignette de 84 pt ne sert pas à comparer un colis : elle sert à savoir
 * **qu'il y a une photo**. Le geste de la prise en charge, c'est regarder un
 * objet puis l'image de cet objet — à cette taille, c'est un acte de foi.
 *
 * *Une image trop petite pour l'usage qu'on en demande n'est pas une image,
 * c'est un indicateur de présence.*
 *
 * D'où le plein écran au toucher, et la cible de 84 pt : au-dessus du plancher
 * de 44 pt de la charte, parce qu'on vise avec le pouce, debout.
 *
 * Le jumeau du site est `PhotoThumbs` (`components/shared/photos`). Les deux
 * n'ont PAS la même implémentation — une grille CSS d'un côté, une rangée
 * `ScrollView` de l'autre — et c'est la doctrine A207 : *on copie le geste
 * natif, jamais le widget de l'autre front.*
 */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { rangeeQuiDefile } from '@/lib/gabarit-de-page';
import { useTheme } from '@/hooks/use-theme';

/**
 * Le côté d'une vignette, en points. Au-dessus du plancher de 44 pt (D105), et
 * **le même que celui de `PhotoShelf`** : deux rangées de photos du même écran
 * à deux tailles se liraient comme deux choses différentes.
 */
export const COTE_DE_LA_VIGNETTE = 84;

/** Le gabarit maison, calculé une fois : il ne dépend de rien du rendu. */
const defile = rangeeQuiDefile();
/** Le même rayon que `PhotoShelf`, pour la même raison. */
const RAYON_DE_LA_VIGNETTE = 12;

export function VignettesDePhotos({
  urls,
  textes,
}: {
  urls: readonly string[];
  textes: {
    /** « Photo {n} sur {total} » — le nom accessible d'une vignette. */
    vignette: (rang: number, total: number) => string;
    /** « Fermer » — la sortie du plein écran. */
    fermer: string;
  };
}) {
  const theme = useTheme();
  const [agrandie, setAgrandie] = useState<number | null>(null);

  if (urls.length === 0) return null;

  return (
    <View>
      {/* D207 — LE GABARIT MAISON D'UNE RANGÉE QUI DÉFILE, et non une exception :
          la marge négative annule la gouttière du conteneur, le rembourrage la
          rend au contenu. Une rangée de photos doit atteindre le BORD de
          l'écran, sinon rien ne dit qu'il y en a d'autres à droite. *Une source
          de vérité qu'on n'importe pas est un commentaire* (D110). */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={defile.conteneur}
        contentContainerStyle={[styles.rangee, defile.contenu]}>
        {urls.map((url, rang) => (
          <Pressable
            key={url}
            onPress={() => setAgrandie(rang)}
            accessibilityRole="imagebutton"
            accessibilityLabel={textes.vignette(rang + 1, urls.length)}
            style={({ pressed }) => [
              styles.boite,
              { backgroundColor: theme.backgroundElement },
              pressed && styles.pressee,
            ]}>
            <Image
              source={{ uri: url }}
              style={styles.image}
              contentFit="cover"
              // Une image qui n'arrive pas laisse un carré de la couleur de
              // l'élément, jamais un blanc qui ressemble à une photo vide.
              placeholderContentFit="cover"
            />
          </Pressable>
        ))}
      </ScrollView>

      {/* LE PLEIN ÉCRAN. `Modal` plutôt qu'une route : on revient d'un regard,
          pas d'une navigation — et l'écran de prise en charge ne doit pas
          perdre son état de checklist pour une photo. */}
      <Modal
        visible={agrandie !== null}
        animationType="fade"
        transparent={false}
        onRequestClose={() => setAgrandie(null)}>
        <View style={styles.plein}>
          <SafeAreaView style={styles.pleinSafe} edges={['top', 'bottom']}>
            <Pressable
              onPress={() => setAgrandie(null)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={textes.fermer}
              style={styles.fermer}>
              <Ionicons name="close" size={26} color="#FFFFFF" />
            </Pressable>

            {agrandie !== null ? (
              <Image
                source={{ uri: urls[agrandie] }}
                style={styles.grande}
                // `contain` et non `cover` : on REGARDE la photo, on ne la
                // décore pas — la rogner cacherait peut-être ce qu'on cherche.
                contentFit="contain"
              />
            ) : null}

            {agrandie !== null && urls.length > 1 ? (
              <ThemedText type="small" style={styles.rang}>
                {textes.vignette(agrandie + 1, urls.length)}
              </ThemedText>
            ) : null}
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

/**
 * LE NOIR DU PLEIN ÉCRAN EST UNE EXCEPTION ASSUMÉE à la règle « aucune couleur
 * en dur ».
 *
 * Ce n'est pas une surface du thème : c'est une **visionneuse**. Les deux
 * systèmes l'affichent en noir dans les deux thèmes (Photos d'iOS, Google
 * Photos), parce que le noir est ce qui disparaît autour d'une image — un fond
 * clair en change la perception des couleurs, ce qui est précisément ce qu'on
 * demande au Voyageur de juger.
 *
 * *Une exception nommée se rouvre ; une exception tacite se fait corriger.*
 */
const NOIR_DE_LA_VISIONNEUSE = '#000000';

const styles = StyleSheet.create({
  rangee: { flexDirection: 'row', gap: Spacing.two, paddingVertical: Spacing.one },
  boite: {
    width: COTE_DE_LA_VIGNETTE,
    height: COTE_DE_LA_VIGNETTE,
    borderRadius: RAYON_DE_LA_VIGNETTE,
    overflow: 'hidden',
  },
  pressee: { opacity: 0.7 },
  image: { width: '100%', height: '100%' },
  plein: { flex: 1, backgroundColor: NOIR_DE_LA_VISIONNEUSE },
  pleinSafe: { flex: 1, justifyContent: 'center' },
  fermer: { position: 'absolute', top: Spacing.two, right: Spacing.three, zIndex: 2, padding: Spacing.one },
  grande: { width: '100%', height: '80%' },
  rang: { color: '#FFFFFF', textAlign: 'center', paddingTop: Spacing.two },
});
