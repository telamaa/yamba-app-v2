/**
 * grille-du-calendrier.tsx — UN MOIS NAVIGABLE, SES COULEURS, SA LÉGENDE (R77.8).
 * ================================================================================
 * La grille est bâtie par `lib/versements/mois-du-calendrier.ts` (pur, sous
 * fiche) : **toujours six semaines**, en **UTC**, la semaine commençant le
 * lundi. Ce composant ne calcule aucune date — *une règle qu'on veut tester
 * SORT de l'écran* (A223).
 *
 * ── ⛔ UNE COULEUR NE SE LIT PAS SEULE, D'OÙ LA LÉGENDE ────────────────────
 * Les maquettes teintent chaque jour porteur selon l'état de ses virements, et
 * posent une **légende** sous la grille. Sans elle, la couleur est un code
 * privé ; avec elle, c'est une information. Et chaque jour porte en plus un
 * **nom accessible** qui dit ce qu'il contient : *jamais la couleur seule*
 * (WCAG 1.4.1).
 */
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { habillageDuTon, type TonDeStatut } from '@/lib/ton-du-statut';
import type { MoisDuCalendrier } from '@/lib/versements/mois-du-calendrier';
import { tonDeLaLigne } from '@/lib/versements/etapes-du-virement';
import type { LigneDeVersement } from '@/lib/versements/lignes-de-versement';

const CLES_DES_JOURS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] as const;

/** Les quatre tons que la légende nomme, dans l'ordre des maquettes. */
export const TONS_DE_LA_LEGENDE: readonly TonDeStatut[] = ['fait', 'encours', 'neutre', 'alerte'];

/**
 * Le ton d'un JOUR : celui de sa ligne la plus « parlante ».
 *
 * *Un jour qui porte un refus et un versement reçu doit montrer le refus* — on
 * ne moyenne pas deux états, on garde celui qui appelle un regard.
 */
function tonDuJour(lignes: readonly LigneDeVersement[]): TonDeStatut | null {
  if (lignes.length === 0) return null;
  const ordre: TonDeStatut[] = ['alerte', 'attention', 'encours', 'fait', 'neutre'];
  const tons = lignes.map((l) => tonDeLaLigne(l.state));
  return ordre.find((t) => tons.includes(t)) ?? 'neutre';
}

export function GrilleDuCalendrier({
  mois, jourChoisi, onJour, onMois, sombre, mots,
}: {
  mois: MoisDuCalendrier;
  jourChoisi: string | null;
  onJour: (cle: string) => void;
  onMois: (pas: 1 | -1) => void;
  sombre: boolean;
  mots: {
    titreDuMois: string;
    jour: (cle: (typeof CLES_DES_JOURS)[number]) => string;
    moisPrecedent: string;
    moisSuivant: string;
    /** Le nom accessible d'un jour porteur : « 21 décembre, 1 virement ». */
    nomDuJour: (quantieme: number, nombre: number) => string;
    /** Le libellé d'un ton, pour la légende. */
    legende: (ton: TonDeStatut) => string;
  };
}) {
  const theme = useTheme();

  return (
    <View style={styles.bloc}>
      <View style={styles.navigation}>
        {/* 44 pt de cible : la flèche seule se rate. Et `caret-*`, jamais
            `chevron-back` — *une navigation de mois n'est pas un retour* (D105). */}
        <Pressable
          onPress={() => onMois(-1)}
          style={styles.flecheZone}
          accessibilityRole="button"
          accessibilityLabel={mots.moisPrecedent}>
          <Ionicons name="caret-back" size={16} color={theme.text} />
        </Pressable>
        <ThemedText type="smallBold">{mots.titreDuMois}</ThemedText>
        <Pressable
          onPress={() => onMois(1)}
          style={styles.flecheZone}
          accessibilityRole="button"
          accessibilityLabel={mots.moisSuivant}>
          <Ionicons name="caret-forward" size={16} color={theme.text} />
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
            const ton = tonDuJour(jour.lignes);
            const habillage = ton !== null ? habillageDuTon(ton, sombre) : null;
            const choisi = jour.cle === jourChoisi;
            return (
              <Pressable
                key={jour.cle}
                onPress={() => onJour(jour.cle)}
                disabled={ton === null}
                accessibilityRole="button"
                accessibilityState={{ selected: choisi, disabled: ton === null }}
                accessibilityLabel={ton !== null ? mots.nomDuJour(jour.quantieme, jour.lignes.length) : undefined}
                style={[
                  styles.jour,
                  habillage !== null ? { backgroundColor: habillage.fond } : null,
                  choisi ? { borderColor: habillage?.encre ?? theme.text, borderWidth: 1.5 } : null,
                ]}>
                <ThemedText
                  type="small"
                  style={{
                    // Un jour hors mois s'efface, il ne disparaît pas : il porte
                    // une date réelle, et parfois un virement du mois voisin.
                    color: habillage?.encre ?? (jour.dansLeMois ? theme.text : theme.textSecondary),
                    opacity: jour.dansLeMois || habillage !== null ? 1 : 0.45,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {jour.quantieme}
                </ThemedText>
                {/* La pastille DOUBLE le nom accessible, elle ne le remplace pas. */}
                <View
                  style={[
                    styles.marque,
                    { backgroundColor: habillage?.encre ?? 'transparent' },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      ))}

      {/* ⛔ La légende : sans elle, la couleur est un code privé. */}
      <View style={styles.legende}>
        {TONS_DE_LA_LEGENDE.map((ton) => (
          <View key={ton} style={styles.entreeDeLegende}>
            <View style={[styles.point, { backgroundColor: habillageDuTon(ton, sombre).encre }]} />
            <ThemedText type="small" themeColor="textSecondary">{mots.legende(ton)}</ThemedText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bloc: { gap: Spacing.one },
  navigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flecheZone: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  semaine: { flexDirection: 'row', gap: 2 },
  enTeteDuJour: { flex: 1, textAlign: 'center' },
  jour: {
    flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: 10, gap: 2, borderWidth: 1.5, borderColor: 'transparent',
  },
  marque: { width: 5, height: 5, borderRadius: 2.5 },
  legende: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, paddingTop: Spacing.two },
  entreeDeLegende: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  point: { width: 7, height: 7, borderRadius: 3.5 },
});
