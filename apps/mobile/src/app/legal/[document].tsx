/**
 * legal/[document].tsx — un document légal, en entier, en natif (D179 lot 3b)
 * ============================================================================
 * Consigne permanente : *ni WebView, ni redirection vers le site.* Le texte est
 * donc embarqué (`@packages/legal/documents`, la MÊME source que le site) et
 * peint par `DocumentLegal`.
 *
 * **La version du document est affichée**, et ce n'est pas décoratif : les CGU
 * acceptées à l'inscription portent un numéro de version (`LEGAL_VERSIONS`), et
 * un membre doit pouvoir vérifier laquelle il lit. *Un document juridique sans
 * version est un document qu'on ne peut pas citer.*
 */
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { DocumentLegal } from '@/components/legal/document-legal';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { cleDepuisLeSlug, documentLegal, titreDuDocument, versionDuDocument } from '@/lib/aide';

export default function DocumentLegalScreen() {
  const { document } = useLocalSearchParams<{ document?: string }>();
  const t = useTranslations('aide');
  const locale = useLocale();

  /**
   * Une clé inconnue retombe sur les CGU plutôt que de rendre un écran vide :
   * un lien profond mal formé ne doit pas donner une page blanche.
   *
   * **Le test d'égalité a disparu, et c'est le défaut de R41.6 (D342)** : écrit
   * `document === 'privacy' ? 'privacy' : 'terms'`, il servait les CGU pour
   * TOUTE autre valeur — donc pour les trois documents nés aujourd'hui, en
   * silence. *Un repli qui ne consulte pas la liste des valeurs possibles n'est
   * pas un repli, c'est un plafond.*
   */
  const cle = cleDepuisLeSlug(document) ?? 'terms';

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu}>
          <EnTeteDePage
            retour={t('retourAide')}
            titre={t(titreDuDocument(cle))}
          />
          <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
            {t('version', { version: versionDuDocument(cle) })}
          </ThemedText>

          <DocumentLegal markdown={documentLegal(cle, locale)} />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  contenu: {
    paddingBottom: ReserveBasse,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  version: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.three },
});
