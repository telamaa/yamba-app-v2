/**
 * user/[slug].tsx — LE PROFIL PUBLIC D'UN MEMBRE (D141).
 * =======================================================
 * La dette D29 ① : le serveur calcule la réputation visible depuis B5, et
 * `grep -rn "reputation" apps/mobile/src` rendait **zéro**. Aucune route de
 * l'app ne menait au profil d'un membre.
 *
 * ON MONTRE DES FAITS, JAMAIS UNE NOTE GLOBALE OPAQUE (D29 ①, mot pour mot) :
 * un niveau, et ce qui le compose — la note moyenne et son nombre d'avis, les
 * courses terminées, les annulations tardives. Un membre doit pouvoir lire
 * POURQUOI il est là, et ce qui le ferait monter.
 *
 * ET LE NIVEAU EST SERVI. La fiche d'un trajet écrivait « Nouveau Voyageur »
 * dès que le nombre d'avis valait zéro — une déduction qui ment pour un
 * Voyageur ayant terminé douze courses dont aucune note n'est encore
 * révélée, ce que le double-aveugle de D53 produit tout seul.
 */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { BackButton } from '@/components/back-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useTopInset } from '@/hooks/use-top-inset';
import { getProfilPublic, suivreLeVoyageur, type ProfilPublic } from '@/lib/api/public-user.api';
import { tonDuNiveau, type ReputationPublique } from '@/lib/reputation';
import { formatRating, intlTagFor } from '@/lib/number-format';
import { habillageDuTon } from '@/lib/ton-du-statut';
import { formatMemberSince, getInitials } from '@/lib/trip-format';
import { libelleVilleEtPays } from '@/lib/ville-et-pays';
import { countryName } from '@/lib/country-name';

type Etat =
  | { kind: 'loading' }
  | { kind: 'loaded'; profil: ProfilPublic }
  | { kind: 'error' };

export default function ProfilPublicEcran() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const t = useTranslations('publicProfile');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();
  const sombre = useColorScheme() === 'dark';
  const topInset = useTopInset();

  const [etat, setEtat] = useState<Etat>({ kind: 'loading' });
  const [suiviEnCours, setSuiviEnCours] = useState(false);

  const charger = useCallback(async () => {
    try {
      setEtat({ kind: 'loaded', profil: await getProfilPublic(String(slug)) });
    } catch {
      setEtat({ kind: 'error' });
    }
  }, [slug]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const basculerLeSuivi = async (profil: ProfilPublic) => {
    if (profil.suiviParMoi === null) return;
    setSuiviEnCours(true);
    try {
      await suivreLeVoyageur(profil.slug, !profil.suiviParMoi);
      // On RELIT : l'état du suivi appartient au serveur, pas à l'écran.
      await charger();
    } catch {
      // Un échec ne doit pas laisser croire que c'est fait.
      await charger();
    } finally {
      setSuiviEnCours(false);
    }
  };

  const retour = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  return (
    <ThemedView style={styles.container}>
      {/* D107 — `useTopInset` PORTE DÉJÀ la marge haute (inset mesuré OU
          `statusBarHeight`, le plus grand des deux). La demander AUSSI au
          `SafeAreaView` la compte deux fois : vu à l'écran, le retour
          descendait d'un pouce. Le bord haut appartient à l'un des deux,
          jamais aux deux. */}
      <SafeAreaView style={styles.flex} edges={['left', 'right']}>
        <View style={[styles.header, { paddingTop: topInset }]}>
          <BackButton onPress={retour} label={t('back')} variant="boxed" />
        </View>

        {etat.kind === 'loading' ? (
          <View style={styles.centre}>
            <ActivityIndicator color={Brand.mango} />
          </View>
        ) : etat.kind === 'error' ? (
          <View style={styles.centre}>
            <ThemedText type="smallBold">{t('error.title')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
              {t('error.body')}
            </ThemedText>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Identite profil={etat.profil} locale={locale} />

            {etat.profil.suiviParMoi !== null && !etat.profil.cestMoi ? (
              <Pressable
                accessibilityRole="button"
                disabled={suiviEnCours}
                onPress={() => void basculerLeSuivi(etat.profil)}
                style={({ pressed }) => [
                  styles.suivre,
                  {
                    backgroundColor: etat.profil.suiviParMoi ? theme.backgroundElement : Brand.mango,
                    opacity: pressed || suiviEnCours ? 0.7 : 1,
                  },
                ]}>
                <ThemedText type="smallBold">
                  {etat.profil.suiviParMoi ? t('following') : t('follow')}
                </ThemedText>
              </Pressable>
            ) : null}

            {etat.profil.voyageur ? (
              <BlocDeReputation role="carrier" titre={t('roles.carrier')} reputation={etat.profil.voyageur} sombre={sombre} />
            ) : null}
            {etat.profil.expediteur ? (
              <BlocDeReputation role="shipper" titre={t('roles.shipper')} reputation={etat.profil.expediteur} sombre={sombre} />
            ) : null}

            {etat.profil.avis.length > 0 ? (
              <View style={styles.bloc}>
                <ThemedText type="smallBold">{t('reviews.title')}</ThemedText>
                {etat.profil.avis.map((avis) => (
                  <View key={avis.id} style={[styles.avis, { borderTopColor: theme.backgroundElement }]}>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('reviews.by', {
                        author: avis.auteur,
                        rating: formatRating(avis.note, intlTagFor(locale)),
                      })}
                    </ThemedText>
                    {avis.commentaire ? <ThemedText type="small">{avis.commentaire}</ThemedText> : null}
                  </View>
                ))}
                {/* D141 3A — un APERÇU, et on le dit. Promettre « tous les
                    avis » quand on en montre trois est le genre de petite
                    fausseté qui use la confiance. */}
                <ThemedText type="small" themeColor="textSecondary">
                  {t('reviews.preview')}
                </ThemedText>
              </View>
            ) : null}
          </ScrollView>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

function Identite({ profil, locale }: { profil: ProfilPublic; locale: SupportedLocale }) {
  const t = useTranslations('publicProfile');
  const theme = useTheme();
  const lieu = libelleVilleEtPays(profil.ville, profil.pays);

  return (
    <View style={styles.identite}>
      {profil.avatarUrl ? (
        <Image source={{ uri: profil.avatarUrl }} style={styles.avatar} contentFit="cover" />
      ) : (
        <View style={[styles.avatar, styles.avatarVide, { borderColor: Brand.mango }]}>
          <ThemedText type="smallBold">{getInitials(profil.prenom, profil.initiale)}</ThemedText>
        </View>
      )}
      <View style={styles.flex}>
        <View style={styles.ligneNom}>
          <ThemedText type="subtitle" numberOfLines={1}>
            {[profil.prenom, profil.initiale].filter(Boolean).join(' ')}
          </ThemedText>
          {profil.verifie ? <Ionicons name="shield-checkmark" size={16} color={theme.tint} /> : null}
          {profil.superVoyageur ? (
            <View style={[styles.puce, { backgroundColor: `${Brand.mango}26` }]}>
              <ThemedText type="small" style={{ color: Brand.mangoDark }}>
                {t('superCarrier')}
              </ThemedText>
            </View>
          ) : null}
        </View>
        {profil.membreDepuis ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('memberSince', { date: formatMemberSince(profil.membreDepuis, locale) })}
          </ThemedText>
        ) : null}
        {lieu ? (
          <ThemedText type="small" themeColor="textSecondary">
            {lieu}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

/**
 * LE NIVEAU, ET CE QUI LE COMPOSE. Jamais le niveau seul : un badge sans ses
 * faits est précisément la « note globale opaque » que D29 ① refuse.
 */
function BlocDeReputation({
  role,
  titre,
  reputation,
  sombre,
}: {
  role: 'carrier' | 'shipper';
  titre: string;
  reputation: ReputationPublique;
  sombre: boolean;
}) {
  const t = useTranslations('publicProfile');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();
  // Le ton suit le niveau, et il vient de la TABLE des tons (D133) : jamais
  // un littéral de couleur dans un écran.
  const ton = tonDuNiveau(reputation.niveau);
  const habillage = habillageDuTon(ton, sombre);

  const faits: { cle: string; valeur: string }[] = [
    {
      cle: 'rating',
      valeur:
        reputation.nombreDAvis > 0
          ? t('facts.ratingValue', {
              rating: formatRating(reputation.noteMoyenne, intlTagFor(locale)),
              count: reputation.nombreDAvis,
            })
          : t('facts.noRating'),
    },
    { cle: 'completed', valeur: String(reputation.coursesTerminees) },
    { cle: 'lateCancellations', valeur: String(reputation.annulationsTardives) },
  ];

  return (
    <View style={styles.bloc}>
      <View style={styles.ligneNom}>
        <ThemedText type="smallBold" style={styles.flex}>
          {titre}
        </ThemedText>
        <View style={[styles.puce, { backgroundColor: habillage.fond }]}>
          <ThemedText type="small" style={{ color: habillage.encre }}>
            {/* Clé CALCULÉE sur DEUX dimensions (rôle × niveau) : angle mort
                de D83 2A, épinglé par une fiche. */}
            {t(`reputation.${role}.${reputation.niveau}.label`)}
          </ThemedText>
        </View>
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {/* D29 ① : « critères affichés ». Les mots sont ceux du site, mot
            pour mot — une fiche compare les deux dictionnaires. */}
        {t(`reputation.${role}.${reputation.niveau}.criteria`)}
      </ThemedText>
      {faits.map((fait) => (
        <View key={fait.cle} style={[styles.fait, { borderTopColor: theme.backgroundElement }]}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
            {t(`facts.${fait.cle}`)}
          </ThemedText>
          <ThemedText type="smallBold">{fait.valeur}</ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two, padding: Spacing.four },
  centered: { textAlign: 'center' },
  header: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.two },
  scroll: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  identite: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarVide: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  ligneNom: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  puce: { borderRadius: 999, paddingHorizontal: Spacing.two, paddingVertical: 2 },
  // 44 pt : la cible tactile minimale de l'application.
  suivre: { minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bloc: { gap: Spacing.two, paddingTop: Spacing.three },
  fait: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
  avis: { gap: 2, paddingTop: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
});
