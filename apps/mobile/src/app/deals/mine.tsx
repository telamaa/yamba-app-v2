/**
 * deals/mine.tsx — LES DEMANDES REÇUES (D113).
 * ==============================================
 * Le Voyageur n'avait aucun écran natif : `GET /me/deals` n'était appelé que
 * pour COMPTER un badge sur l'onglet Activité. Troisième porte manquante en
 * trois jours — et la plus chère : une demande MEURT en 24 h (DEA-01), et
 * l'Expéditeur sans réponse ne perd pas un écran vide, il perd son colis.
 *
 * CETTE LISTE NE SAIT PAS RÉPONDRE, ET C'EST VOULU. Accepter engage le
 * Voyageur ET déclenche le débit de l'Expéditeur (D39) : il faut avoir vu le
 * colis, sa valeur, l'Expéditeur, le lieu et le gain. Les deux réponses
 * vivent sur l'écran de la demande ; ici on mène, on ne tranche pas.
 *
 * LE TRI SUIT L'HORLOGE, pas la création : « À répondre » est triée par
 * échéance croissante. C'est la seule liste de l'app où attendre coûte
 * quelque chose à quelqu'un d'autre.
 */
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { BackButton } from '@/components/back-button';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { IdentityGate } from '@/components/identity-gate';
import { FiltreDeSections } from '@/components/activite/filtre-de-sections';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTopInset } from '@/hooks/use-top-inset';
import { mesDemandes } from '@/lib/api/my-deals.api';
import { ECART_RETOUR_TITRE, GOUTTIERE } from '@/lib/gabarit-de-page';
import {
  demandeDeLApi,
  grouperLesDemandes,
  SECTIONS,
  urgenceDeLaDemande,
  type DemandeDeLaListe,
  type SectionDesDemandes,
} from '@/lib/mes-demandes';
import { segmentDOuverture } from '@/lib/segment-d-ouverture';
import { intlTagFor } from '@/lib/number-format';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { remainingLabel, remainingUntil } from '@/lib/shipment-view';
import { formatDayMonth } from '@/lib/trip-format';
import { revenir } from '@/lib/revenir';

function MesDemandesContent() {
  const t = useTranslations('myDeals');
  const tc = useTranslations('shipment');
  const locale = useLocale() as SupportedLocale;
  const tag = intlTagFor(locale);
  const theme = useTheme();
  const topInset = useTopInset();

  const [bruts, setBruts] = useState<unknown[] | null>(null);
  /** `null` = « le membre n'a pas choisi », pas « aucune section » (D106). */
  const [choisie, setChoisie] = useState<SectionDesDemandes | null>(null);

  // À chaque RETOUR : on en revient après avoir accepté ou refusé.
  useFocusEffect(
    useCallback(() => {
      let vivant = true;
      void mesDemandes().then((demandes) => {
        if (vivant) setBruts(demandes);
      });
      return () => {
        vivant = false;
      };
    }, [])
  );

  const demandes = (bruts ?? [])
    .map(demandeDeLApi)
    .filter((demande): demande is DemandeDeLaListe => demande !== null);
  const groupes = grouperLesDemandes(demandes);

  /** Combien de lignes porte une section — `grouperLesDemandes` retire les vides. */
  const compterLaSection = (section: SectionDesDemandes) =>
    groupes.find((groupe) => groupe.section === section)?.demandes.length ?? 0;

  const section = choisie ?? segmentDOuverture(SECTIONS, compterLaSection);
  const visibles = groupes.find((groupe) => groupe.section === section)?.demandes ?? [];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.column} edges={['left', 'right']}>
        <View
          style={[
            styles.header,
            { borderBottomColor: theme.backgroundElement, paddingTop: topInset + Spacing.two },
          ]}>
          <BackButton label={t('back')} />
          <ThemedText type="subtitle">
            {t('title')}
          </ThemedText>
        </View>

        {bruts === null ? (
          <View style={styles.centre}>
            <ActivityIndicator color={Brand.mango} />
          </View>
        ) : demandes.length === 0 ? (
          <View style={styles.centre}>
            <ThemedText type="subtitle">{t('emptyTitle')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
              {t('emptyBody')}
            </ThemedText>
            <BoutonPrincipal
              libelle={t('emptyCta')}
              onPressAction={() => router.push('/publish-trip')}
            />
          </View>
        ) : (
          <>
            <FiltreDeSections
              segments={SECTIONS.map((nom) => ({
                section: nom,
                libelle: t(`sections.${nom}`),
                compte: compterLaSection(nom),
              }))}
              courant={section}
              onChangeAction={setChoisie}
              nomAccessible={t('filterLabel')}
              formaterLeCompte={(libelle, compte) =>
                t('sectionWithCount', { section: libelle, count: compte })
              }
            />
            <ScrollView contentContainerStyle={styles.liste}>
              {visibles.length === 0 ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
                  {t('sectionEmpty')}
                </ThemedText>
              ) : (
                <BlocDeReglages retrait={0}>
                  {visibles.map((demande) => (
                    <Carte key={demande.id} demande={demande} />
                  ))}
                </BlocDeReglages>
              )}
            </ScrollView>
          </>
        )}
      </SafeAreaView>
    </ThemedView>
  );

  function Carte({ demande }: { demande: DemandeDeLaListe }) {
    const route =
      demande.depart.length > 0 && demande.arrivee.length > 0
        ? t('route', { from: demande.depart, to: demande.arrivee })
        : t('noRoute');

    const quand =
      demande.dateDepart === null
        ? t('noDate')
        : `${formatDayMonth(new Date(`${demande.dateDepart}T12:00:00`), locale)}${
            demande.heureDepart.length > 0 ? ` · ${demande.heureDepart}` : ''
          }`;

    // Recalculé au rendu, pas à la seconde : un délai en heures n'a pas
    // besoin d'une horloge, et une horloge réveille l'écran pour rien.
    const maintenant = Date.now();
    const urgence = urgenceDeLaDemande(demande, maintenant);
    const left = demande.expireLe ? remainingUntil(demande.expireLe, maintenant) : null;
    const delai = left
      ? tc(`countdown.${remainingLabel(left).key}`, remainingLabel(left).values)
      : null;

    const mot = motDuColis(demande.colis, t);
    const colis =
      demande.poidsKg === null
        ? t('parcelNoWeight', { family: mot })
        : t('parcel', { family: mot, weight: demande.poidsKg });

    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/deal/[id]', params: { id: demande.id } })}
        style={({ pressed }) => [
          styles.carte,
          { opacity: pressed ? 0.7 : 1 },
          // L'urgence se marque d'UN liseré, pas d'une couleur de fond : une
          // carte peinte en orange crie, et dix cartes qui crient ne disent plus
          // rien. **D150 1G retire le CADRE générique, jamais ce liseré-ci** :
          // changer un conteneur ne doit pas supprimer un signal au passage.
          urgence === 'bientot' && {
            borderLeftColor: Brand.mango,
            borderLeftWidth: 3,
            paddingLeft: Spacing.two,
          },
        ]}>
        <View style={styles.enTete}>
          <ThemedText type="smallBold" style={styles.route} numberOfLines={1}>
            {route}
          </ThemedText>
          <View style={[styles.badge, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="small" themeColor="textSecondary">
              {t(`status.${demande.statut}`)}
            </ThemedText>
          </View>
        </View>

        <ThemedText type="small" themeColor="textSecondary">
          {quand}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {colis}
          {' · '}
          {demande.expediteur.length > 0
            ? t('shipper', { name: demande.expediteur })
            : t('noShipper')}
        </ThemedText>

        <ThemedText type="smallBold">
          {demande.gainCents === null
            ? t('noGain')
            : t('gain', { amount: formatMoneyFromCents(demande.gainCents, tag) })}
        </ThemedText>

        {urgence !== null && delai !== null ? (
          <View style={styles.horloge}>
            <Ionicons
              name="time-outline"
              size={14}
              color={urgence === 'calme' ? theme.textSecondary : Brand.mango}
            />
            <ThemedText
              type="small"
              themeColor={urgence === 'calme' ? 'textSecondary' : undefined}
              style={urgence === 'calme' ? undefined : { color: Brand.mango }}>
              {t(`urgency.${urgence}`, { remaining: delai })}
            </ThemedText>
          </View>
        ) : demande.statut === 'EXPIRED' ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('expired')}
          </ThemedText>
        ) : null}
      </Pressable>
    );
  }
}

export default function MesDemandesScreen() {
  return (
    <IdentityGate destination="activity" onDismiss={() => revenir()}>
      <MesDemandesContent />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  column: { flex: 1, maxWidth: MaxContentWidth },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    // **D207 — LA BARRE S'ALIGNE SUR SA PROPRE LISTE.** Elle était à
    // `Spacing.three` (12 pt) quand `liste` est à `Spacing.four` (24) : le
    // chevron partait 12 pt plus à gauche que chaque carte sous lui. C'est
    // le défaut de D110 — l'en-tête dans le camp le plus serré — transposé
    // au téléphone. L'écart au titre vient du gabarit, plus d'un nombre local.
    gap: ECART_RETOUR_TITRE,
    paddingHorizontal: GOUTTIERE,
    paddingBottom: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.five,
  },
  centreTexte: { textAlign: 'center' },
  liste: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
  },
  // D150 1G — plus de cadre ni de rayon : le bloc groupé les porte une fois
  // pour toute la section. Le liseré d'urgence, lui, reste posé sur la rangée.
  carte: {
    paddingVertical: Spacing.three,
    gap: Spacing.one,
  },
  enTete: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  route: { flex: 1, minWidth: 0 },
  badge: { borderRadius: 999, paddingHorizontal: Spacing.two, paddingVertical: 2 },
  horloge: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, marginTop: Spacing.one },
});

/**
 * Le mot qui décrit le colis. Deux dictionnaires, parce que deux
 * populations cohabitent en base (D113) — et une clé CALCULÉE, donc un
 * angle mort que ni `tsc` ni le contrôle i18n de la CI ne voit : une fiche
 * vérifie que chaque code a son entrée dans les DEUX langues (leçon D83,
 * où une clé absente faisait lire le CHEMIN de la clé à l'utilisateur).
 */
function motDuColis(
  colis: DemandeDeLaListe['colis'],
  t: (cle: string) => string
): string {
  if (colis === null) return t('noParcel');
  return t(`${colis.source === 'famille' ? 'families' : 'categories'}.${colis.code}`);
}
