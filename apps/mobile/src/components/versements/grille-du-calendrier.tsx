/**
 * grille-du-calendrier.tsx — UN MOIS NAVIGABLE, ET CE QU'IL POSE (R77).
 * =======================================================================
 * La grille est bâtie par `lib/versements/mois-du-calendrier.ts` (pur, sous
 * fiche) : **toujours six semaines**, en **UTC**, la semaine commençant le
 * lundi. Ce composant ne calcule aucune date — *une règle qu'on veut tester
 * SORT de l'écran* (A223).
 *
 * ── UN JOUR SE SÉLECTIONNE, ET LA SÉLECTION SE DIT ─────────────────────────
 * Une pastille seule ne porte pas l'information : chaque jour porteur a un
 * **nom accessible** qui annonce ce qu'il contient, et la liste du jour choisi
 * s'affiche sous la grille. *Jamais la couleur seule* (AA).
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
/**
 * `Ionicons` directement, comme `notifications.tsx` et `booking/recipient.tsx` :
 * `lib/icones.ts` ne porte aucun chevron, et en inventer un pour une navigation
 * de mois mettrait un SENS là où il n'y a qu'une direction.
 *
 * ⛔ **ET CE N'EST PAS `chevron-back`, la garde l'a refusé À RAISON.** D105 a
 * unifié l'affordance de RETOUR de toute l'application derrière un seul dessin,
 * et une fiche interdit à tout écran de redessiner son chevron. Une navigation
 * de mois **n'est pas un retour** : lui donner le même glyphe, c'est promettre
 * de quitter l'écran. `caret-*` dit « page précédente / suivante » et se
 * distingue à l'œil. *Une garde qui empêche une confusion visuelle n'est pas un
 * obstacle, c'est la confusion qu'on évite.*
 */
import { Ionicons } from '@expo/vector-icons';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { MoisDuCalendrier } from '@/lib/versements/mois-du-calendrier';

const CLES_DES_JOURS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] as const;

export function GrilleDuCalendrier({
  mois, jourChoisi, onJour, onMois, mots,
}: {
  mois: MoisDuCalendrier;
  jourChoisi: string | null;
  onJour: (cle: string) => void;
  onMois: (pas: 1 | -1) => void;
  mots: {
    titreDuMois: string;
    jour: (cle: (typeof CLES_DES_JOURS)[number]) => string;
    moisPrecedent: string;
    moisSuivant: string;
    /** Le nom accessible d'un jour porteur : « 21 décembre, 1 virement ». */
    nomDuJour: (quantieme: number, nombre: number) => string;
  };
}) {
  const theme = useTheme();

  return (
    <View style={styles.bloc}>
      <View style={styles.navigation}>
        {/* 44 pt de cible : la flèche seule se rate (leçon de l'accordéon). */}
        <Pressable
          onPress={() => onMois(-1)}
          style={styles.flecheZone}
          accessibilityRole="button"
          accessibilityLabel={mots.moisPrecedent}>
          <Ionicons name="caret-back" size={18} color={theme.text} />
        </Pressable>
        <ThemedText type="smallBold">{mots.titreDuMois}</ThemedText>
        <Pressable
          onPress={() => onMois(1)}
          style={styles.flecheZone}
          accessibilityRole="button"
          accessibilityLabel={mots.moisSuivant}>
          <Ionicons name="caret-forward" size={18} color={theme.text} />
        </Pressable>
      </View>

      <View style={styles.semaine}>
        {CLES_DES_JOURS.map((c) => (
          <ThemedText key={c} type="small" style={[styles.enTeteDuJour, { color: theme.textSecondary }]}>
            {mots.jour(c)}
          </ThemedText>
        ))}
      </View>

      {mois.semaines.map((semaine, rang) => (
        <View key={`s${rang}`} style={styles.semaine}>
          {semaine.map((jour) => {
            const porteur = jour.lignes.length > 0;
            const choisi = jour.cle === jourChoisi;
            return (
              <Pressable
                key={jour.cle}
                onPress={() => onJour(jour.cle)}
                disabled={!porteur}
                accessibilityRole="button"
                accessibilityState={{ selected: choisi, disabled: !porteur }}
                accessibilityLabel={porteur ? mots.nomDuJour(jour.quantieme, jour.lignes.length) : undefined}
                style={[
                  styles.jour,
                  choisi ? { backgroundColor: theme.backgroundSelected } : null,
                ]}>
                <ThemedText
                  type="small"
                  style={{
                    // Un jour hors mois reste lisible mais s'efface : il porte
                    // une date réelle, ce n'est pas un trou.
                    color: jour.dansLeMois ? theme.text : theme.textSecondary,
                    opacity: jour.dansLeMois ? 1 : 0.45,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {jour.quantieme}
                </ThemedText>
                {/* La pastille DOUBLE le nom accessible, elle ne le remplace pas. */}
                <View style={[styles.marque, { backgroundColor: porteur ? Brand.teal : 'transparent' }]} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bloc: { gap: Spacing.one },
  navigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flecheZone: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  semaine: { flexDirection: 'row' },
  enTeteDuJour: { flex: 1, textAlign: 'center' },
  jour: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, gap: 2 },
  marque: { width: 5, height: 5, borderRadius: 2.5 },
});
