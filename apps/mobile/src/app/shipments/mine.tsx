/**
 * shipments/mine.tsx — MES ENVOIS (D112).
 * =========================================
 * Le domicile de l'Expéditeur. Ce qu'il doit traiter, ce qui roule, ce qui
 * est derrière lui.
 *
 * CE LOT N'EST PAS « UNE LISTE QUI MANQUE », C'EST UNE PORTE QUI MANQUAIT.
 * Les 2 903 lignes de suivi d'envoi (`shipment/[id]`) n'étaient atteignables
 * que depuis l'écran qui suit le paiement, en `router.replace` : l'Expéditeur
 * voyait son suivi une fois, fermait l'app, et ne pouvait plus jamais y
 * revenir — ni au code de livraison, ni au rendez-vous, ni à la notation.
 *
 * TROIS SECTIONS, ET DEPUIS D150 UN FILTRE — LE REFUS D'ICI EST RÉPONDU, PAS
 * IGNORÉ. Ce fichier disait : « taper "Terminés" CACHE les deux groupes qui
 * réclament une action ». **L'objection était juste telle qu'elle était écrite**,
 * et deux mécanismes y répondent : l'écran s'OUVRE sur la section qui demande un
 * geste (`segmentDOuverture`), donc on n'atterrit jamais sur une section qui
 * masque une action ; et la pastille de la barre d'onglets compte ce qui attend,
 * quel que soit le segment affiché (D114). *Un filtre n'est dangereux que s'il
 * est le seul endroit où l'on apprend qu'il reste quelque chose à faire.*
 *
 * L'autre moitié de l'objection — « taper En cours affiche la section déjà
 * visible » — reposait sur le VOLUME, et la mesure l'a défaite : `GET
 * /me/bookings` appelle `findMany` **sans `take`**, donc un Expéditeur qui a
 * envoyé quarante colis reçoit quarante lignes. Ce qui est vrai à dix lignes ne
 * l'est pas à quarante. **Aucun TRI n'est ajouté pour autant** (D150 1A) :
 * l'ordre existe, il est décidé et écrit.
 *
 * ET LES CARTES SONT DEVENUES DES RANGÉES d'un bloc groupé (D150 1G) : la
 * bordure et le `borderRadius: 16` de chaque carte sont portés une seule fois
 * par le bloc, avec ses séparateurs en retrait.
 *
 * ET « À TRAITER » SE DÉDUIT DE CE QUE LE SERVEUR ACCORDE, pas d'une table
 * de statuts — voir `lib/mes-envois.ts`.
 */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { FiltreDeSections } from '@/components/activite/filtre-de-sections';
import { RangeeDEnvoi } from '@/components/activite/rangee-d-envoi';
import { IdentityGate } from '@/components/identity-gate';
import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTopInset } from '@/hooks/use-top-inset';
import { mesEnvois } from '@/lib/api/shipment.api';
import { ECART_RETOUR_TITRE, GOUTTIERE } from '@/lib/gabarit-de-page';
import {
  envoiDeLApi,
  grouperLesEnvois,
  SECTIONS,
  type EnvoiDeLaListe,
  type SectionDesEnvois,
} from '@/lib/mes-envois';
import { segmentDOuverture } from '@/lib/segment-d-ouverture';
import { revenir } from '@/lib/revenir';

function MesEnvoisContent() {
  const t = useTranslations('myShipments');
  const theme = useTheme();
  const topInset = useTopInset();

  /**
   * **`null` VEUT DIRE « LE MEMBRE N'A PAS CHOISI », PAS « AUCUNE SECTION ».**
   * Tant qu'il n'a rien touché, la section affichée est CALCULÉE à chaque rendu
   * par `segmentDOuverture` — donc elle suit l'arrivée des données. Mémoriser un
   * choix par défaut le figerait sur la valeur connue au premier rendu, avant
   * même que `mesEnvois()` ait répondu : c'est le piège de D106, *quand on
   * persiste un état, on demande ce que sa valeur vide veut dire.*
   */
  const [choisie, setChoisie] = useState<SectionDesEnvois | null>(null);

  const [bruts, setBruts] = useState<unknown[] | null>(null);

  // À chaque RETOUR sur l'écran : on en revient après avoir confirmé une
  // réception ou noté un Voyageur, et la liste doit l'avoir vu.
  useFocusEffect(
    useCallback(() => {
      let vivant = true;
      void mesEnvois().then((envois) => {
        if (vivant) setBruts(envois);
      });
      return () => {
        vivant = false;
      };
    }, [])
  );

  const envois = (bruts ?? [])
    .map(envoiDeLApi)
    .filter((envoi): envoi is EnvoiDeLaListe => envoi !== null);
  const groupes = grouperLesEnvois(envois);

  /** Combien de lignes porte une section — `grouperLesEnvois` retire les vides. */
  const compterLaSection = (section: SectionDesEnvois) =>
    groupes.find((groupe) => groupe.section === section)?.envois.length ?? 0;

  const section = choisie ?? segmentDOuverture(SECTIONS, compterLaSection);
  const visibles = groupes.find((groupe) => groupe.section === section)?.envois ?? [];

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
        ) : envois.length === 0 ? (
          <View style={styles.centre}>
            <ThemedText type="subtitle">{t('emptyTitle')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
              {t('emptyBody')}
            </ThemedText>
            {/* L'éditeur de recherche, pas l'accueil : quelqu'un qui n'a
                aucun envoi cherche un trajet, il ne parcourt pas une liste. */}
            <BoutonPrincipal
              libelle={t('emptyCta')}
              onPressAction={() => router.push('/search/edit')}
            />
          </View>
        ) : (
          <>
            {/* Le filtre est HORS du défilement : il doit rester sous le pouce
                quand la liste est longue — c'est précisément le cas qui le
                justifie (D150 0A). */}
            <FiltreDeSections
              segments={SECTIONS.map((nom) => ({
                section: nom,
                libelle: t(`sections.${nom}`),
                compte: compterLaSection(nom),
              }))}
              courant={section}
              onChangeAction={setChoisie}
              nomAccessible={t('filterLabel')}
              /* Le compteur passe par ICU : un nombre affiché s'écrit dans la
                 langue de celui qui le lit (D108). */
              formaterLeCompte={(libelle, compte) =>
                t('sectionWithCount', { section: libelle, count: compte })
              }
            />
            <ScrollView contentContainerStyle={styles.liste}>
              {visibles.length === 0 ? (
                // La section CHOISIE est vide, mais le compte ne l'est pas : on
                // le dit ici plutôt que de rendre un bloc sans rangée, qui se
                // lirait comme un défaut de chargement.
                <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
                  {t('sectionEmpty')}
                </ThemedText>
              ) : (
                /* `retrait={0}` : une rangée d'envoi n'a pas de carré d'icône en
                   tête, donc son séparateur part du bord du contenu. Le défaut
                   du gabarit (41 px, dérivé de l'icône des réglages) le ferait
                   flotter au milieu de rien (D150 1G). */
                <BlocDeReglages retrait={0}>
                  {visibles.map((envoi) => (
                    <RangeeDEnvoi key={envoi.id} envoi={envoi} />
                  ))}
                </BlocDeReglages>
              )}
            </ScrollView>
          </>
        )}
      </SafeAreaView>
    </ThemedView>
  );

}

export default function MesEnvoisScreen() {
  return (
    // Écran POUSSÉ derrière la porte : il lui passe sa sortie (D104).
    <IdentityGate destination="activity" onDismiss={() => revenir()}>
      <MesEnvoisContent />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  column: {
    flex: 1,
    maxWidth: MaxContentWidth,
  },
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
  centreTexte: {
    textAlign: 'center',
  },
  liste: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
  },
});
