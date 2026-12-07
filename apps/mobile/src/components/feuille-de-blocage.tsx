/**
 * feuille-de-blocage.tsx — poser le blocage EN DISANT ce qu'il fait (D245).
 * ==========================================================================
 * Une feuille, pas une page : bloquer est une parenthèse, on revient à ce
 * qu'on regardait — même motif que `report-sheet.tsx`.
 *
 * CE QU'ELLE PORTE, ET POURQUOI ELLE EXISTE
 * -----------------------------------------
 * Elle ne demande pas « es-tu sûr ? ». Elle énonce les **deux moitiés** de la
 * règle, et c'est tout son objet :
 *
 *   · ce que le blocage FAIT — plus aucune nouvelle affaire, ses trajets
 *     quittent tes recherches ;
 *   · ce qu'il NE FAIT PAS — une livraison en cours continue, avec sa
 *     conversation, son rendez-vous, son code et l'avis qui suivra (BLO-01).
 *
 * *Une confirmation qui n'apprend rien est un péage ; une confirmation qui
 * énonce une règle invisible est le seul endroit où cette règle sera lue.* Sans
 * la seconde moitié, un membre croit annuler sa livraison en cours — et BLO-01
 * est délibérément contre-intuitive (sinon le blocage deviendrait une porte de
 * sortie du paiement).
 *
 * Les deux listes et leurs clés viennent de `lib/blocage-de-membre.ts`, pur et
 * dupliqué à l'octet avec le site : l'écran ne décide d'aucune conséquence, il
 * les récite.
 *
 * ET LE DÉBLOCAGE N'A PAS DE FEUILLE : `DEBLOCAGE_DEMANDE_CONFIRMATION` vaut
 * `false`, parce que *une confirmation devant un geste réversible et sans effet
 * de bord apprend à confirmer sans lire*.
 */
import { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { Icone } from '@/components/ui/icone';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { bloquerLeMembre } from '@/lib/api/blocks.api';
import { cleDeLaConsequence, consequencesDuBlocage } from '@/lib/blocage-de-membre';
import type { NomDIcone } from '@/lib/icones';

type Props = {
  visible: boolean;
  slug: string;
  prenom: string;
  onCloseAction: () => void;
  /** Appelé une seule fois, quand l'état est POSÉ (créé ou déjà présent). */
  onBloqueAction: () => void;
};

export function FeuilleDeBlocage({ visible, slug, prenom, onCloseAction, onBloqueAction }: Props) {
  const t = useTranslations('blocage');
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const { faites, epargnees } = consequencesDuBlocage();

  const fermer = useCallback(() => {
    onCloseAction();
    // Remise à zéro APRÈS la fermeture, comme `report-sheet` : rouvrir repart
    // propre sans qu'on voie l'erreur s'effacer pendant l'animation.
    setTimeout(() => setErreur(null), 250);
  }, [onCloseAction]);

  const poser = useCallback(async () => {
    if (enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      // BLO-03 — « déjà bloqué » n'est PAS un échec : l'état visé est atteint,
      // et un second appui après une coupure réseau ne doit pas afficher une
      // erreur. On ne lit donc même pas `dejaBloque` ici : l'écran appelant
      // n'a qu'un seul état à prendre.
      await bloquerLeMembre(slug);
      onBloqueAction();
      fermer();
    } catch {
      setErreur(t('echec'));
    } finally {
      setEnCours(false);
    }
  }, [enCours, slug, onBloqueAction, fermer, t]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={fermer}>
      <ThemedView style={styles.container}>
        <View style={[styles.header, { borderBottomColor: theme.backgroundElement }]}>
          <Pressable onPress={fermer} hitSlop={12} accessibilityRole="button">
            <ThemedText type="small" themeColor="textSecondary">
              {t('annuler')}
            </ThemedText>
          </Pressable>
          <ThemedText type="smallBold">{t('reglages.rangee')}</ThemedText>
          {/* Équilibre le bouton de gauche pour centrer le titre. */}
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View>
            <ThemedText type="subtitle">{t('titre', { prenom })}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.invite}>
              {t('invite')}
            </ThemedText>
          </View>

          <View>
            <ThemedText style={[styles.sectionLabel, { color: theme.textSecondary }]}>
              {t('ceQuiChange')}
            </ThemedText>
            <View style={styles.lignes}>
              {faites.map((c) => (
                <Ligne key={c} icone="bloquer" teinte={theme.refus} texte={t(cleDeLaConsequence(c))} />
              ))}
            </View>
          </View>

          <View>
            <ThemedText style={[styles.sectionLabel, { color: theme.textSecondary }]}>
              {t('ceQuiNeChangePas')}
            </ThemedText>
            <View style={styles.lignes}>
              {epargnees.map((c) => (
                <Ligne
                  key={c}
                  icone="coche-cercle"
                  teinte={theme.tint}
                  texte={t(cleDeLaConsequence(c))}
                />
              ))}
            </View>
          </View>

          {erreur === null ? null : (
            <ThemedText type="small" themeColor="refus">
              {erreur}
            </ThemedText>
          )}
        </ScrollView>

        <View
          style={[
            styles.footer,
            { borderTopColor: theme.backgroundElement, paddingBottom: Math.max(insets.bottom, Spacing.three) },
          ]}>
          <BoutonPrincipal libelle={t('bloquer')} enCours={enCours} onPressAction={() => void poser()} />
        </View>
      </ThemedView>
    </Modal>
  );
}

/**
 * Une conséquence, avec son icône. Les deux moitiés se distinguent par le
 * GLYPHE et pas seulement par le titre de section : *deux listes qui ne
 * diffèrent que par leur en-tête se lisent comme une seule quand on défile.*
 */
function Ligne({ icone, teinte, texte }: { icone: NomDIcone; teinte: string; texte: string }) {
  return (
    <View style={styles.ligne}>
      <View style={styles.ligneIcone}>
        <Icone nom={icone} taille="petite" couleur={teinte} />
      </View>
      <ThemedText type="small" style={styles.ligneTexte}>
        {texte}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerSpacer: {
    width: 56,
  },
  scroll: {
    gap: Spacing.four,
    padding: Spacing.three,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  invite: {
    paddingTop: Spacing.two,
  },
  sectionLabel: {
    fontSize: 10,
    lineHeight: 14,
    fontFamily: Font.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingBottom: Spacing.two,
  },
  lignes: {
    gap: Spacing.two,
  },
  ligne: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  ligneIcone: {
    marginTop: 2,
  },
  ligneTexte: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
