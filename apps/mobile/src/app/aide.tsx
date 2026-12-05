/**
 * aide.tsx — « Aide », et seulement ce qui mène quelque part (D179 lot 3b)
 * =========================================================================
 * **CE QUE L'AUDIT A TROUVÉ SUR LE SITE, ET POURQUOI CET ÉCRAN EST PLUS COURT
 * QUE LE SIEN.** La section « Aide » du site portait **quatre rangées qui
 * n'ouvraient rien** (`<button type="button">` sans `onClick`), dont une qui
 * AFFICHAIT `support@yamba.app` en sous-titre sans ouvrir de messagerie — et son
 * centre d'aide est un `<div>Help (UI only)</div>`.
 *
 * La règle transversale dit « le site sert de référence fonctionnelle ». Elle a
 * une exception, et c'est celle-ci : *une référence qui ne fait rien n'est pas
 * une référence.* Porter ces rangées ici copierait le défaut A205 que ce dépôt
 * nomme depuis un an — **une porte sans destination n'est pas une porte.**
 *
 * Trois rangées, donc, et chacune mène à quelque chose de réel : les deux
 * documents légaux (texte complet, rendu en natif) et la messagerie du support.
 * Le jour où un contenu d'aide existe, la rangée naîtra avec lui.
 *
 * ── LE TEXTE LÉGAL EST NATIF, PAS UNE VUE WEB ───────────────────────────────
 * Consigne permanente du dépôt : *ni WebView, ni redirection vers le site.* Les
 * quatre markdown vivent dans `packages/libs/legal/content/` et les deux fronts
 * lisent le module généré — le téléphone les peint avec ses composants.
 */
import { router } from 'expo-router';
import { Linking } from 'react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { ADRESSE_DU_SUPPORT } from '@/lib/aide';

export default function AideScreen() {
  const t = useTranslations('aide');

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu}>
          <View style={styles.entete}>
            <BackButton label={t('retour')} />
          </View>

          <ThemedText type="title" style={styles.titre}>
            {t('titre')}
          </ThemedText>

          <View style={styles.blocs}>
            {/* **D204 — L'ADRESSE EST PASSÉE DANS LE PIED.**
                Elle était la VALEUR de la rangée : 17 caractères, là où le
                plafond mesuré est de 16 (D154). Le libellé se faisait donc
                tronquer en « Contacter le sup… », et le membre devait deviner
                ce que fait la rangée. *Une valeur de rangée est courte ; une
                phrase va dans le pied du bloc* — c'est la règle du dépôt, et
                c'est l'appelant qui la violait, pas le gabarit. */}
            <BlocDeReglages
              titre={t('contact.titre')}
              pied={t('contact.aide', { adresse: ADRESSE_DU_SUPPORT })}>
              {/* **Une rangée qui MÈNE quelque part** : la messagerie du
                  téléphone, pré-remplie. Le site, lui, affichait l'adresse sans
                  rien ouvrir — c'est la différence entre dire et faire. */}
              <RangeeDeReglage
                icone="courriel"
                libelle={t('contact.ecrire')}
                onPressAction={() => {
                  void Linking.openURL(
                    `mailto:${ADRESSE_DU_SUPPORT}?subject=${encodeURIComponent(t('contact.objet'))}`
                  );
                }}
              />
            </BlocDeReglages>

            <BlocDeReglages titre={t('documents.titre')} pied={t('documents.aide')}>
              <RangeeDeReglage
                icone="document"
                libelle={t('documents.cgu')}
                onPressAction={() =>
                  router.push({ pathname: '/legal/[document]', params: { document: 'terms' } })
                }
              />
              <RangeeDeReglage
                icone="bouclier"
                libelle={t('documents.confidentialite')}
                onPressAction={() =>
                  router.push({ pathname: '/legal/[document]', params: { document: 'privacy' } })
                }
              />
            </BlocDeReglages>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  /**
   * **D201 — LA GOUTTIÈRE EST SUR LE CONTENEUR, plus sur chaque enfant.**
   *
   * Cet écran la posait enfant par enfant (`entete`, `titre`…) et les
   * `BlocDeReglages` n'en recevaient AUCUNE : leur fond touchait le bord de
   * l'écran pendant que le titre au-dessus était rentré de 24 px. Il
   * réservait aussi `ReserveBasse` — la hauteur de la barre d'onglets, qu'un
   * écran POUSSÉ n'a pas. *Les deux marques du même geste : il a été commencé
   * en copiant un écran d'onglet.*
   */
  contenu: { ...ContenuDePagePoussee },
  entete: { alignSelf: 'flex-start' },
  titre: { paddingTop: Spacing.two },
  blocs: { gap: Spacing.four, paddingTop: Spacing.four },
});
