/**
 * deal/[id].tsx — LA DEMANDE, ET LES DEUX RÉPONSES (D113).
 * ==========================================================
 * On n'accepte pas depuis une ligne de liste. Accepter, c'est s'engager à
 * transporter le colis de quelqu'un ET déclencher le DÉBIT de l'Expéditeur
 * (capture manuelle, D39) : il faut avoir vu ce qu'on accepte.
 *
 * REFUSER CONFIRME, ACCEPTER NON — et l'asymétrie est raisonnée. Cet écran
 * EST la délibération d'une acceptation : y ajouter une alerte ferait
 * répéter une décision déjà prise, écran en main. Le refus, lui, est
 * terminal pour l'Expéditeur et se tape vite pour « faire de la place ». En
 * revanche l'acceptation DIT ce qu'elle engage, en toutes lettres, juste
 * au-dessus du bouton.
 *
 * LE GAIN, JAMAIS LE TOTAL : la vue Voyageur ne porte que `transportCents`
 * (A13). Cet écran ne recompose aucun total — ce qu'il ne reçoit pas, il ne
 * l'invente pas.
 *
 * LE DESTINATAIRE N'EST PAS ICI, et ce n'est pas l'app qui le décide :
 * `recipientForCarrier` minimise côté serveur (nom à l'acceptation,
 * téléphone à la prise en charge, jamais l'email — ANO-API-15).
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';


import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { BackButton } from '@/components/back-button';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { IdentityGate } from '@/components/identity-gate';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { reserveDuContenu } from '@/lib/flottant-du-fil';
import { useTopInset } from '@/hooks/use-top-inset';
import {
  MauvaisRoleError,
  accepterLaDemande,
  laDemande,
  refuserLaDemande,
} from '@/lib/api/my-deals.api';
import { Action } from '@/components/shipment/shipment-kit';
import { FlottantDuFil } from '@/components/ui/flottant-du-fil';
import { RailDuVoyage } from '@/components/ui/rail-du-voyage';
import { vibrer } from '@/lib/haptique';
import { ApiError } from '@/lib/api/client';
import { Icone } from '@/components/ui/icone';
import { slugDuDocument } from '@/lib/aide'; // R41.6 ⑥ (D344)
import {
  DOCUMENTS_DU_VOYAGEUR,
  ENGAGEMENTS_DU_VOYAGEUR,
  LIBELLE_DU_DOCUMENT,
} from '@/lib/charte-voyageur';
import { confirmerLeJalon } from '@/lib/api/my-deals.api';
import {
  JALONS,
  jalonEnvoyable,
  jalonSuivant,
  jalonsConfirmes,
  type Jalon,
} from '@/lib/jalons';
import { demandeDeLApi, peut, type DemandeDeLaListe } from '@/lib/mes-demandes';
import { etatDeMaVersion } from '@/lib/report-form';
import { useActivite } from '@/lib/activite-context';
import { intlTagFor } from '@/lib/number-format';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { formatDayMonth } from '@/lib/trip-format';
import { revenir } from '@/lib/revenir';

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; mauvaisRole: boolean }
  | { phase: 'prete'; demande: DemandeDeLaListe; brut: Record<string, unknown> };

function DemandeContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('myDeals');
  /**
   * R43.4 — les mots du journal vivent dans leur propre espace, parce qu'ils
   * servent les DEUX côtés (D329 1G). Les recopier ici en ferait une seconde
   * version à garder en phase (D110).
   */
  const tp = useTranslations('parcours');
  const tMessagerie = useTranslations('messaging');
  const { conversations, rafraichir } = useActivite();
  const locale = useLocale() as SupportedLocale;
  const tag = intlTagFor(locale);

  // Le fil de CE deal, s'il existe. `bookingId` est la clé : l'écran
  // connaît une demande, pas une conversation.
  const conversation = conversations.find((c) => c.bookingId === id);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const topInset = useTopInset();

  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' });
  const [occupe, setOccupe] = useState(false);
  // R41.6 ⑥ (D344) — la charte doit être cochée pour accepter, comme sur le site.
  const [charteAcceptee, setCharteAcceptee] = useState(false);

  /**
   * **D219 — LE VOYAGE SE RACONTE ICI, PAS SUR L'ÉCRAN DE REMISE.** Les trois
   * crans se posent PENDANT le vol ; la remise se fait à l'arrivée. Les réunir
   * obligeait l'écran de remise à afficher trois actions déjà passées au
   * moment d'agir — et c'était le principal obstacle à le faire tenir sans
   * défiler. Le site tranche de la même façon depuis `TrackingTimeline`.
   *
   * **Aucun appel serveur n'est ajouté** : `demandeDeLApi` sert déjà `jalons`
   * à cet écran, qui ne les affichait pas. *Une donnée transportée jusqu'à
   * l'écran et jamais rendue est une fonction à moitié câblée* (D137, D214).
   */
  const [confirmes, setConfirmes] = useState<Jalon[]>([]);
  const [jalonEnCours, setJalonEnCours] = useState<Jalon | null>(null);
  const [jalonEnEchec, setJalonEnEchec] = useState(false);

  const marquerLeJalon = useCallback(
    async (jalon: Jalon) => {
      // La RÈGLE DU SERVEUR, relue à l'appui et pas seulement au rendu : le
      // cran a pu être confirmé entre les deux (double appui, relecture de
      // l'écran). Laisser partir le geste vaudrait un
      // `TRACKING_STEP_NOT_ALLOWED` que rien n'explique au Voyageur.
      if (!jalonEnvoyable(confirmes, jalon)) return;
      setJalonEnCours(jalon);
      setJalonEnEchec(false);
      try {
        await confirmerLeJalon(id ?? '', jalon);
        setConfirmes((avant) => (avant.includes(jalon) ? avant : [...avant, jalon]));
        /**
         * **L'HAPTIQUE RÉPOND AU GESTE, PAS À L'AFFICHAGE (D220).** Le point
         * lumineux traverse des crans DÉJÀ posés : y accrocher une vibration
         * ferait vibrer l'app à chaque ouverture de la page, sans qu'on ait
         * rien fait. *Une vibration qui ne répond à aucun geste est du bruit*,
         * et un signal toujours présent n'est pas un signal (D100).
         *
         * `selection` et non `success` : poser un cran est un accusé de geste,
         * pas une fin de parcours (D217).
         */
        void vibrer('selection');
      } catch {
        // Un jalon refusé n'empêche pas de remettre : on le dit, sans drame.
        setJalonEnEchec(true);
      } finally {
        setJalonEnCours(null);
      }
    },
    [confirmes, id]
  );

  useFocusEffect(
    useCallback(() => {
      let vivant = true;
      void laDemande(id ?? '')
        .then((brut) => {
          if (!vivant) return;
          const demande = demandeDeLApi(brut);
          if (demande !== null) setConfirmes(jalonsConfirmes(demande.jalons));
          setEtat(
            demande === null
              ? { phase: 'erreur', mauvaisRole: false }
              : { phase: 'prete', demande, brut: brut as Record<string, unknown> }
          );
        })
        .catch((erreur) => {
          if (vivant)
            setEtat({ phase: 'erreur', mauvaisRole: erreur instanceof MauvaisRoleError });
        });
      return () => {
        vivant = false;
      };
    }, [id])
  );

  /** Une réponse. Elle JETTE, et son refus se montre. */
  const repondre = useCallback(
    async (geste: () => Promise<unknown>, message: string) => {
      setOccupe(true);
      try {
        await geste();
        // ACCEPTER fait NAÎTRE une conversation (D61) : le contexte doit
        // l'apprendre maintenant, sans quoi la porte vers le fil
        // n'apparaîtrait qu'au prochain passage au premier plan.
        void rafraichir();
        // On REVIENT à la liste : la décision est prise, et la liste la
        // reflétera (elle relit à chaque retour). Rester sur une demande
        // qu'on vient de trancher n'a rien à proposer.
        Alert.alert(t('detail.title'), message);
        revenir();
      } catch (erreur) {
        /**
         * **D275 — LE GATE D31 N'EST PAS UNE PANNE, C'EST UNE CONSIGNE.**
         *
         * `POST /deals/:id/accept` refuse un Voyageur dont le profil ou le
         * compte Stripe manque (`CARRIER_ONBOARDING_REQUIRED`) : c'est LÀ que le
         * parcours « Devenir Voyageur » devient obligatoire, parce que c'est là
         * que l'argent devient réel. Publier un trajet, non ; accepter un deal,
         * oui.
         *
         * Jusqu'ici ce `catch` était NU, et ce refus arrivait au membre en
         * « échec » — sans explication, sans issue, sans rien dire de ce qui
         * manque. *Un `catch` qui traite tous les refus de la même façon
         * transforme une consigne en panne.*
         *
         * On n'affiche donc pas le code : **on ouvre la porte** (D83, et le même
         * geste que `versements.tsx` sur `SUDO_REQUIRED`). Et le corps dit que la
         * demande reste EN ATTENTE, sinon le membre croit la perdre en quittant.
         */
        if (erreur instanceof ApiError && erreur.code === 'CARRIER_ONBOARDING_REQUIRED') {
          Alert.alert(t('detail.onboardingTitre'), t('detail.onboardingCorps'), [
            { text: t('detail.plusTard'), style: 'cancel' },
            { text: t('detail.onboardingBouton'), onPress: () => router.push('/devenir-voyageur') },
          ]);
          return;
        }
        Alert.alert(t('detail.title'), t('detail.failed'));
      } finally {
        setOccupe(false);
      }
    },
    [t, rafraichir]
  );

  const entete = (
    <View
      style={[
        styles.header,
        { borderBottomColor: theme.backgroundElement, paddingTop: topInset + Spacing.two },
      ]}>
      <BackButton label={t('back')} />
      <ThemedText type="subtitle" style={styles.titre}>
        {t('detail.title')}
      </ThemedText>
    </View>
  );

  if (etat.phase !== 'prete') {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.column} edges={['left', 'right']}>
          {entete}
          <View style={styles.centre}>
            {etat.phase === 'chargement' ? (
              <ActivityIndicator color={Brand.mango} />
            ) : (
              <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
                {etat.mauvaisRole ? t('detail.wrongRole') : t('detail.loadError')}
              </ThemedText>
            )}
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const { demande, brut } = etat;
  const parcel = (brut.parcel ?? {}) as Record<string, unknown>;
  const lieu = (cle: string) => {
    const place = brut[cle] as { details?: string | null } | null | undefined;
    const details = typeof place?.details === 'string' ? place.details.trim() : '';
    return details.length > 0 ? details : t('detail.placeFree');
  };

  /**
   * R24.6 / D280 — l'état de ma version, décidé par une règle pure et testée.
   *
   * **Nommé `etatDuLitige` et pas `etat` : ce fichier a DÉJÀ un `etat`**, celui
   * du chargement de la page. Le typecheck l'a dit à la seconde — *un nom
   * générique dans un fichier de 600 lignes finit par désigner deux choses.*
   */
  const etatDuLitige = etatDeMaVersion(demande.litige);

  const quand =
    demande.dateDepart === null
      ? t('noDate')
      : `${formatDayMonth(new Date(`${demande.dateDepart}T12:00:00`), locale)}${
          demande.heureDepart.length > 0 ? ` · ${demande.heureDepart}` : ''
        }`;

  const valeur =
    typeof parcel.declaredValueCents === 'number' && Number.isFinite(parcel.declaredValueCents)
      ? t('detail.declaredValue', {
          amount: formatMoneyFromCents(parcel.declaredValueCents, tag),
        })
      : null;
  const description = typeof parcel.description === 'string' ? parcel.description.trim() : '';

  const peutRepondre = peut(demande, 'accept');
  // LA PORTE vers l'inspection (D115). Elle n'est pas déduite d'un statut :
  // seule la machine à états sait si la fenêtre est ouverte.
  const peutPrendreEnCharge = peut(demande, 'pickup');
  // LA PORTE vers la remise (D116). Même règle : le serveur seul sait si le
  // colis est en transit et si le verrou de saisie est levé.
  const peutRemettre = peut(demande, 'deliver');

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.column} edges={['left', 'right']}>
        {entete}

        {/* R43.3 / D330 — LA RÉSERVE DU FLOTTANT.
            Sans elle, le bouton masque la dernière carte : *un bouton flottant
            qui cache du contenu déplace le défaut, il ne le corrige pas* — et le
            défaut de départ était justement un bouton qu'on ne voyait pas. */}
        <ScrollView
          contentContainerStyle={[
            styles.corps,
            conversation !== undefined ? { paddingBottom: reserveDuContenu(insets.bottom) } : null,
          ]}>
          <Section titre={t('detail.parcelTitle')} theme={theme}>
            <ThemedText type="smallBold">
              {motDuColis(demande.colis, t)}
              {demande.poidsKg === null ? '' : ` · ${demande.poidsKg} kg`}
            </ThemedText>
            {valeur !== null && (
              <ThemedText type="small" themeColor="textSecondary">
                {valeur}
              </ThemedText>
            )}
            {description.length > 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                {description}
              </ThemedText>
            )}
          </Section>

          <Section titre={t('detail.shipperTitle')} theme={theme}>
            <ThemedText type="smallBold">
              {demande.expediteur.length > 0 ? demande.expediteur : t('noShipper')}
            </ThemedText>
          </Section>

          <Section titre={t('detail.tripTitle')} theme={theme}>
            <ThemedText type="smallBold">
              {demande.depart.length > 0 && demande.arrivee.length > 0
                ? t('route', { from: demande.depart, to: demande.arrivee })
                : t('noRoute')}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {quand}
            </ThemedText>
          </Section>

          <Section titre={t('detail.placesTitle')} theme={theme}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('detail.pickupPlace')} · {lieu('pickupPlace')}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('detail.deliveryPlace')} · {lieu('deliveryPlace')}
            </ThemedText>
          </Section>

          <Section titre={t('detail.gainTitle')} theme={theme}>
            <ThemedText type="title" style={styles.gain}>
              {demande.gainCents === null
                ? t('noGain')
                : formatMoneyFromCents(demande.gainCents, tag)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('detail.gainNote')}
            </ThemedText>
          </Section>

          {/* **R24.6 / D280 — LE DOSSIER DE MÉDIATION.**

              Avant ce lot, un Voyageur en litige voyait le mot « litige » et
              RIEN d'autre : ni de quoi on l'accuse, ni jusqu'à quand il peut
              répondre, ni ce qui a été décidé. Le serveur servait pourtant tout
              cela (`CarrierDisputeView`) et le téléphone n'en projetait aucun
              champ — *un champ servi que le client ne déclare pas est jeté au
              `JSON.parse`* (D102), rejoué sur un dossier de médiation.

              *Un écran qui annonce un problème et retire les moyens d'agir est
              pire qu'un écran muet.* Le bloc est ICI, dans le détail, parce que
              c'est là que la question se pose ; ÉCRIRE sa version est une page
              (D149) — 50 à 2 000 caractères et cinq photos ne tiennent pas dans
              une rangée. */}
          {demande.litige !== null && (
            <Section titre={t('litige.titre')} theme={theme}>
              <ThemedText type="smallBold">
                {t('litige.ticket', { ticket: demande.litige.ticket })}
              </ThemedText>
              {/* La CATÉGORIE, jamais le dossier de l'Expéditeur (A68) : le
                  contrat l'écrit — « never the shipper's file ». */}
              <ThemedText type="small" themeColor="textSecondary">
                {demande.litige.categorie.length === 0
                  ? t('litige.motifInconnu')
                  : t(`litige.categories.${demande.litige.categorie}`)}
              </ThemedText>

              {etatDuLitige === 'tranchee' && demande.litige.decision !== null && (
                <>
                  <ThemedText type="smallBold">
                    {t(`litige.issues.${demande.litige.decision.issue}`)}
                  </ThemedText>
                  {/* Le motif est ÉCRIT par l'arbitre, et le contrat dit qu'il
                      est lu par les DEUX parties. On le montre tel quel. */}
                  {demande.litige.decision.motif.length > 0 && (
                    <ThemedText type="small" themeColor="textSecondary">
                      {demande.litige.decision.motif}
                    </ThemedText>
                  )}
                </>
              )}

              {etatDuLitige === 'envoyee' && (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('litige.envoyee')}
                </ThemedText>
              )}

              {etatDuLitige === 'plusLeTemps' && (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('litige.plusLeTemps')}
                </ThemedText>
              )}

              {etatDuLitige === 'aEcrire' && (
                <>
                  {/* L'ÉCHÉANCE VIENT DU SERVEUR. On ne la calcule pas : le
                      délai est un paramètre de plateforme (D62), et une app qui
                      recopierait « 72 h » ne saurait jamais qu'il a changé. */}
                  {demande.litige.echeance !== null && (
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('litige.echeance', { quand: formatDayMonth(new Date(demande.litige.echeance), locale) })}
                    </ThemedText>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push(`/deal/${demande.id}/ma-version`)}>
                    <ThemedText type="linkPrimary">{t('litige.donnerMaVersion')}</ThemedText>
                  </Pressable>
                </>
              )}
            </Section>
          )}

          {peutPrendreEnCharge && (
            <View style={styles.reponses}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('detail.pickupCtaWhy')}
              </ThemedText>
              <BoutonPrincipal
                libelle={t('detail.pickupCta')}
                onPressAction={() =>
                  router.push({ pathname: '/deal/[id]/pickup', params: { id: demande.id } })
                }
              />
            </View>
          )}

          {/* ── Le voyage : un récit, et il est facultatif (D219) ──────────
              Il vient AVANT le bouton de remise, parce que les trois crans se
              posent PENDANT le vol et la remise à l'arrivée. */}
          {peutRemettre && (
            <Section titre={t('detail.jalons.titre')} theme={theme}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('detail.jalons.aide')}
              </ThemedText>
              {/* **D220 — LE PARCOURS SE LIT COMME UN TRAJET.** Trois rangées
                  sans lien ne racontaient rien : un rail les relie, rempli
                  jusqu'au dernier cran posé, et un point lumineux le remonte
                  une fois par affichage. Durées, fraction et « faut-il
                  jouer ? » vivent dans `lib/trace-du-voyage.ts`. */}
              <RailDuVoyage
                crans={JALONS.map((jalon) => ({
                  cle: jalon,
                  libelle: t(`detail.jalons.steps.${jalon}`),
                  fait: confirmes.includes(jalon),
                }))}
                phrase={t('detail.jalons.valeur')}
              />

              {/* UN SEUL geste : le cran suivant. Le serveur refuse tout saut
                  (A39) — proposer trois cases inviterait un refus que rien
                  n'explique. La règle est LUE dans `lib/jalons.ts` (D219 1C),
                  elle n'est pas redite ici. */}
              {jalonSuivant(confirmes) !== null ? (
                <Action
                  label={t(`detail.jalons.steps.${jalonSuivant(confirmes)}`)}
                  tone="neutral"
                  icon="add"
                  pending={jalonEnCours !== null}
                  onPressAction={() => {
                    const suivant = jalonSuivant(confirmes);
                    if (suivant !== null) void marquerLeJalon(suivant);
                  }}
                />
              ) : (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('detail.jalons.allDone')}
                </ThemedText>
              )}
              {jalonEnEchec ? (
                <ThemedText type="small" style={{ color: theme.refus }} accessibilityLiveRegion="polite">
                  {t('detail.jalons.failed')}
                </ThemedText>
              ) : null}

              {/* **R43.4 — LA PORTE DU JOURNAL EST ICI, ET NULLE PART AILLEURS.**
                  Le suivi de bout en bout (qui a fait quoi, qui doit faire quoi)
                  vit sur sa propre page : l'écran de REMISE, lui, n'en reçoit
                  aucun lien — *on ne met pas une porte dans un couloir qu'on
                  demande de terminer* (D242, gardé par la contre-fiche de D258).
                  Cette page-ci est le carrefour du deal : c'est sa place. */}
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: '/deal/[id]/suivi', params: { id: demande.id } })
                }>
                <ThemedText type="linkPrimary">{tp('titre')}</ThemedText>
              </Pressable>
            </Section>
          )}

          {peutRemettre && (
            <View style={styles.reponses}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('detail.deliverCtaWhy')}
              </ThemedText>
              <BoutonPrincipal
                libelle={t('detail.deliverCta')}
                onPressAction={() =>
                  router.push({ pathname: '/deal/[id]/deliver', params: { id: demande.id } })
                }
              />
            </View>
          )}

          {/* D136 2B — NOTER L'EXPÉDITEUR. L'entrée n'existait pas : l'app
              savait publier, accepter, prendre en charge et remettre, mais pas
              noter. Comme tous les gestes de cet écran, elle n'apparaît que si
              le SERVEUR l'autorise (`rating.canRate`) — jamais désactivée,
              jamais déduite (A209, RG-MOB-1). */}
          {demande.peutNoter && (
            <View style={styles.reponses}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('detail.rateCtaWhy')}
              </ThemedText>
              <BoutonPrincipal
                libelle={t('detail.rateCta')}
                onPressAction={() =>
                  router.push({ pathname: '/deal/[id]/rate', params: { id: demande.id } })
                }
              />
            </View>
          )}

          {peutRepondre && (
            <View style={styles.reponses}>
              {/* L'engagement est DIT, juste au-dessus du bouton. C'est ce
                  qui remplace une alerte de confirmation. */}
              <ThemedText type="small" themeColor="textSecondary">
                {t('detail.commitment')}
              </ThemedText>

              {/* R41.6 ⑥ (D344) — LA CHARTE VOYAGEUR, EN NATIF.
                  Elle était affichée sur le SITE depuis des mois, cochée, et
                  exigée par le contrat ; le téléphone n'en montrait rien — et
                  n'envoyait pas l'acceptation, donc accepter rendait 400.
                  On n'envoie pas une acceptation qu'on n'a pas affichée.
                  Les six engagements sont les MÊMES MOTS que le site (fiche de
                  comparaison) : deux rédactions d'un même engagement juridique
                  sont deux engagements. */}
              <View style={[styles.section, styles.charte]}>
                <ThemedText type="smallBold">{t('detail.charter.title')}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('detail.charter.subtitle')}
                </ThemedText>
                <ThemedText type="small">{t('detail.charter.intro')}</ThemedText>
                {ENGAGEMENTS_DU_VOYAGEUR.map((cle) => (
                  <View key={cle} style={styles.puce}>
                    <ThemedText type="small">•</ThemedText>
                    <ThemedText type="small" style={styles.flex}>
                      {t(`detail.charter.${cle}`)}
                    </ThemedText>
                  </View>
                ))}
                <ThemedText type="small" themeColor="textSecondary">
                  {t('detail.charter.disclaimer')}
                </ThemedText>
              </View>

              {/* La case, puis les DEUX documents — les liens vivent HORS de la
                  zone tactile : à l'intérieur, lire reviendrait à accepter. */}
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: charteAcceptee }}
                accessibilityLabel={t('detail.charter.acceptTitle')}
                onPress={() => setCharteAcceptee((avant) => !avant)}
                style={styles.acceptRow}>
                <View
                  style={[
                    styles.caseACocher,
                    {
                      borderColor: charteAcceptee ? Brand.mango : theme.textSecondary,
                      backgroundColor: charteAcceptee ? Brand.mango : 'transparent',
                    },
                  ]}>
                  {/* D143 — une icône se nomme par ce qu'elle VEUT DIRE
                      (`lib/icones.ts`), jamais par un glyphe Apple ou Ionicons. */}
                  {charteAcceptee ? (
                    <Icone nom="coche" taille="petite" couleur={Brand.encreSurMangue} />
                  ) : null}
                </View>
                <ThemedText type="small" style={styles.flex}>
                  {t('detail.charter.acceptTitle')}
                </ThemedText>
              </Pressable>

              <View style={styles.documents}>
                {DOCUMENTS_DU_VOYAGEUR.map((cle) => (
                  <Pressable
                    key={cle}
                    accessibilityRole="link"
                    onPress={() => router.push(`/legal/${slugDuDocument(cle)}`)}>
                    <ThemedText type="small" style={{ color: Brand.mangoDark }}>
                      {t(`detail.${LIBELLE_DU_DOCUMENT[cle]}`)}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>

              {occupe ? (
                <ActivityIndicator color={Brand.mango} />
              ) : (
                <View style={styles.boutons}>
                  <BoutonPrincipal
                    libelle={t('detail.accept')}
                    desactive={!charteAcceptee}
                    onPressAction={() =>
                      void repondre(() => accepterLaDemande(demande.id), t('detail.accepted'))
                    }
                  />
                  {!charteAcceptee ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('detail.charter.acceptError')}
                    </ThemedText>
                  ) : null}

                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      Alert.alert(t('detail.declineTitle'), t('detail.declineBody'), [
                        { text: t('detail.keep'), style: 'cancel' },
                        {
                          text: t('detail.declineOk'),
                          style: 'destructive',
                          onPress: () =>
                            void repondre(
                              () => refuserLaDemande(demande.id),
                              t('detail.declined')
                            ),
                        },
                      ])
                    }
                    style={({ pressed }) => [
                      styles.secondaire,
                      { borderColor: theme.backgroundElement, opacity: pressed ? 0.7 : 1 },
                    ]}>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('detail.decline')}
                    </ThemedText>
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* **R43.3 / D330 — LA PORTE DU FIL EST MAINTENANT FLOTTANTE.**
            Elle était la SIXIÈME carte : il fallait passer le colis, l'Expéditeur,
            le trajet, la remise et le gain avant de la voir. *Une action qu'il faut
            mériter par un défilement n'est pas offerte, elle est cachée.*

            Elle garde toutes les règles de la carte qu'elle remplace :
            · elle n'existe QUE si une conversation existe — un fil naît à
              l'acceptation (D61), donc une demande en attente n'en a pas, et un
              bouton qui mène à rien est pire qu'un bouton absent (D117) ;
            · la conversation vient du contexte d'activité, qui la porte déjà
              (D117 0A) : aucune requête de plus pour une porte qu'on ne franchira
              peut-être pas ;
            · la route prend un `bookingId`, seule adresse qu'un fil possède
              TOUJOURS, l'identifiant de conversation étant nul tant que personne
              ne l'a ouvert (D124).

            Et elle est SŒUR du `ScrollView`, jamais dedans : à l'intérieur, elle
            défilerait avec le contenu — c'est-à-dire exactement le défaut signalé. */}
        {conversation !== undefined && (
          <FlottantDuFil
            onPress={() =>
              router.push({ pathname: '/conversation/[id]', params: { id: conversation.bookingId } })
            }
            nonLus={conversation.nonLus}
            nomAccessible={
              conversation.nonLus > 0
                ? tMessagerie('entry.openWithUnread', {
                    name: conversation.interlocuteur.prenom,
                    count: conversation.nonLus,
                  })
                : tMessagerie('entry.open', { name: conversation.interlocuteur.prenom })
            }
          />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

function Section({
  titre,
  theme,
  children,
}: {
  titre: string;
  theme: ReturnType<typeof useTheme>;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.section, { borderColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {titre}
      </ThemedText>
      {children}
    </View>
  );
}

export default function DemandeScreen() {
  return (
    <IdentityGate destination="activity" onDismiss={() => revenir()}>
      <DemandeContent />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  column: { flex: 1, maxWidth: MaxContentWidth },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titre: { fontSize: 20 },
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.five,
  },
  centreTexte: { textAlign: 'center' },
  flex: { flex: 1, minWidth: 0 },
  charte: { borderColor: `${Brand.mango}55`, backgroundColor: `${Brand.mango}0D` },
  puce: { flexDirection: 'row', gap: Spacing.two },
  acceptRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  caseACocher: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  documents: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.three, rowGap: Spacing.one },
  corps: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
  },
  section: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.four,
    gap: Spacing.one,
  },
  gain: { fontSize: 28 },
  reponses: { gap: Spacing.three, marginTop: Spacing.two },
  boutons: { gap: Spacing.two },
  secondaire: {
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
