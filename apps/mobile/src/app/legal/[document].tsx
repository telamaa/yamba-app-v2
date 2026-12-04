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
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { DocumentLegal } from '@/components/legal/document-legal';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { documentLegal, titreDuDocument, versionDuDocument, type CleDeDocument } from '@/lib/aide';

export default function DocumentLegalScreen() {
  const { document } = useLocalSearchParams<{ document?: string }>();
  const t = useTranslations('aide');
  const locale = useLocale();

  // Une clé inconnue retombe sur les CGU plutôt que de rendre un écran vide :
  // un lien profond mal formé ne doit pas donner une page blanche.
  const cle: CleDeDocument = document === 'privacy' ? 'privacy' : 'terms';

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu}>
          <View style={styles.entete}>
            <BackButton onPress={() => router.back()} label={t('retourAide')} />
          </View>

          <ThemedText type="title" style={styles.titre}>
            {t(titreDuDocument(cle))}
          </ThemedText>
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
  entete: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two },
  titre: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two },
  version: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.three },
});
