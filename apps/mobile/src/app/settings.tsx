/**
 * settings.tsx — les réglages de l'app (D147)
 * ===========================================
 * Pour l'instant : l'apparence. La langue suit au lot 3.
 *
 * ── TROIS DÉCISIONS QUI NE SE VOIENT PAS À LA LECTURE ───────────────────────
 *
 * **① AUCUNE PORTE D'IDENTITÉ, ET C'EST VOULU.** Cinq écrans vivent derrière
 * `<IdentityGate>` ; celui-ci n'y est pas. Le thème est une propriété de
 * l'appareil (D147 1A) : un visiteur sans compte doit pouvoir le régler, et son
 * choix est mémorisé localement sans qu'aucun serveur n'intervienne. *Une porte
 * posée devant un réglage qui ne demande pas de compte n'est pas une sécurité,
 * c'est un mur.*
 *
 * **② LE CONTRÔLE EST CELUI DU SYSTÈME, PAS UNE LISTE DE PRESSABLE.** Le
 * `Picker` de `@expo/ui` en `appearance="menu"` rend une rangée compacte qui
 * ouvre un menu : c'est exactement la forme des Réglages d'iOS (le réglage et
 * sa valeur courante sur une ligne) et un *dropdown* Material 3 sur Android.
 * Les deux gestes sont ceux que le membre a appris de son OS — c'est D143, et
 * la consigne « conserve les comportements natifs pour chacun ».
 *
 * **③ `seedColor` PLUTÔT QU'UN HEXADÉCIMAL.** Sa documentation : sur iOS la
 * valeur devient la teinte SwiftUI et se propage par l'environnement aux
 * contrôles interactifs ; sur Android elle GÉNÈRE une palette Material 3
 * complète (`SchemeTonalSpot`, l'algorithme de Material You). Donner le mangue
 * en graine laisse donc chaque plateforme en dériver son propre jeu de
 * couleurs, au lieu de lui imposer le nôtre — et c'est précisément ce qu'on
 * vient chercher en passant au natif.
 *
 * **CE QUE L'ÉCRAN NE FAIT PAS** : il ne passe PAS `colorScheme` au `Host`. Sa
 * documentation dit que, omis, il « follows the device setting » — et le
 * réglage de l'appareil EST déjà la surcharge posée par `Appearance`. Le passer
 * dupliquerait la source de vérité (D110) et créerait deux endroits à corriger
 * le jour où la règle change.
 */
import { Host, Picker } from '@expo/ui';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useChangementDeLangue } from '@/i18n/provider';
import { LANGUES_AFFICHEES, isSupportedLocale } from '@/lib/preference-de-langue';
import { ORDRE_DAFFICHAGE, isThemePreference } from '@/lib/preference-de-theme';
import { usePreferenceDeTheme } from '@/lib/preference-de-theme-context';

export default function SettingsScreen() {
  const t = useTranslations('tabs');
  const theme = useTheme();
  const { preference, prete, definir } = usePreferenceDeTheme();
  const { changer: changerLaLangue, prete: languePrete } = useChangementDeLangue();
  const locale = useLocale();

  const changer = useCallback(
    (valeur: string | number) => {
      // Le `Picker` rend la `value` de l'option choisie : elle vient de notre
      // propre liste, donc elle est valide. Le garde est là pour la frontière
      // de type, pas par méfiance — et il ne JETTE pas si elle ne l'est pas.
      if (isThemePreference(valeur)) void definir(valeur);
    },
    [definir]
  );

  const changerLangue = useCallback(
    (valeur: string | number) => {
      if (isSupportedLocale(valeur)) void changerLaLangue(valeur);
    },
    [changerLaLangue]
  );

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu}>
          <View style={styles.entete}>
            {/* D105 — le nom accessible est EXIGÉ par la signature, et aucune prop
                `size` n'existe : une charte ne se défait pas par malice, elle se
                défait par une prop de trop. */}
            <BackButton onPress={() => router.back()} label={t('reglages.retour')} />
            <ThemedText type="subtitle">{t('reglages.titre')}</ThemedText>
          </View>

          <ThemedText type="small" themeColor="textSecondary" style={styles.section}>
            {t('reglages.apparenceTitre')}
          </ThemedText>

          <View style={[styles.carte, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">{t('reglages.apparenceChamp')}</ThemedText>

            {/* `prete` est faux tant que le trousseau n'a pas répondu : on n'affiche
                alors AUCUN choix comme actif, plutôt que d'en désigner un au hasard —
                la même garde que `SettingsSection` sur le site, pour la même raison. */}
            {prete && (
              <Host matchContents seedColor={Brand.mango}>
                <Picker
                  appearance="menu"
                  selectedValue={preference}
                  onValueChange={changer}
                  accessibilityLabel={t('reglages.apparenceChamp')}
                >
                  {ORDRE_DAFFICHAGE.map((choix) => (
                    <Picker.Item key={choix} label={t(`reglages.themes.${choix}`)} value={choix} />
                  ))}
                </Picker>
              </Host>
            )}
          </View>

          <ThemedText type="small" themeColor="textSecondary" style={styles.aide}>
            {t('reglages.apparenceAide')}
          </ThemedText>

          <ThemedText type="small" themeColor="textSecondary" style={styles.section}>
            {t('reglages.langueTitre')}
          </ThemedText>

          <View style={[styles.carte, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">{t('reglages.langueChamp')}</ThemedText>
            {languePrete && (
              <Host matchContents seedColor={Brand.mango}>
                <Picker
                  appearance="menu"
                  selectedValue={locale}
                  onValueChange={changerLangue}
                  accessibilityLabel={t('reglages.langueChamp')}
                >
                  {/* **UNE LANGUE SE NOMME DANS SA PROPRE LANGUE.** Les libellés ne
                      viennent PAS des dictionnaires : traduits, « English »
                      deviendrait « Anglais » sur un téléphone français, invisible
                      pour qui le cherche justement pour en sortir. */}
                  {LANGUES_AFFICHEES.map((langue) => (
                    <Picker.Item key={langue.code} label={langue.nom} value={langue.code} />
                  ))}
                </Picker>
              </Host>
            )}
          </View>

          <ThemedText type="small" themeColor="textSecondary" style={styles.aide}>
            {t('reglages.langueAide')}
          </ThemedText>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  contenu: {
    padding: Spacing.four,
    gap: Spacing.three,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  entete: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  section: { marginTop: Spacing.three },
  carte: { borderRadius: 12, padding: Spacing.three, gap: Spacing.two },
  aide: { paddingHorizontal: Spacing.one },
});
