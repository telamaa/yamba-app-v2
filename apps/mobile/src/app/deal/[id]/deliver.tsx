/**
 * deal/[id]/deliver.tsx — LA REMISE (D116).
 * ===========================================
 * Le geste qui clôt le transport : le destinataire dicte six chiffres, le
 * Voyageur les tape, l'argent part à J+4. Cela se joue dans une rue, un
 * hall, un parking — devant quelqu'un qui attend.
 *
 * LE CODE EST DICTÉ, PAS REÇU, et cela change le champ : aucun indice de
 * remplissage automatique (`autofill: false`). `oneTimeCode` proposerait au
 * Voyageur un code SMS reçu pour autre chose — une bonne pratique est un
 * pari sur un contexte, et le contexte est ici l'inverse de celui d'un code
 * d'authentification. Pas d'autofocus arraché non plus : on peut vouloir
 * photographier d'abord.
 *
 * LE SERVEUR COMPTE (A38) : `essaisRestants` et `verrouJusqua` viennent de
 * lui — de la vue Voyageur à l'ouverture, des `details` des 409 ensuite. Le
 * compte à rebours n'est qu'un AFFICHAGE : à son terme l'écran ne décide
 * rien, il repart d'un état neuf (le serveur a déjà remis le compteur à
 * zéro).
 *
 * LES PHOTOS SONT OPTIONNELLES (A76, deux au plus) et ne bloquent JAMAIS en
 * silence : le site fusionne `isSubmitting || !photosReady` et affiche
 * « Vérification… » pour toujours quand une photo échoue. Ici le bouton dit
 * ce qui le retient, et une photo en échec se réessaie d'une touche.
 *
 * LES JALONS ONT DÉMÉNAGÉ SUR LA PAGE DU DEAL (D219). Les trois crans se
 * posent PENDANT le vol, la remise se fait à l'arrivée : les réunir obligeait
 * cet écran à afficher trois actions déjà passées au moment d'agir. Il n'en
 * garde qu'un RÉSUMÉ d'une ligne, non actionnable — le geste est là où il se
 * joue, comme sur le site (`TrackingTimeline`).
 *
 * L'ORDRE EST VOYAGE → PHOTO → CODE (D219). Le code vient en DERNIER parce
 * qu'il est irréversible : il confirme la remise, arme la fenêtre de
 * vérification de l'Expéditeur, puis la libération des fonds. *Une photo prise
 * après documente une remise déjà close.* Et une SEULE étape est ouverte à la
 * fois : c'est ce qui fait tenir l'écran sans défiler.
 *
 * CE PARCOURS NE VERROUILLE RIEN. La photo est facultative (A76) : la mettre
 * en garde du code changerait une règle métier. Une étape à venir est REPLIÉE,
 * jamais désactivée (A209) — son en-tête l'ouvre.
 */
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { BackButton } from '@/components/back-button';
import { CodeInput } from '@/components/code-input';
import { IdentityGate } from '@/components/identity-gate';
import { PhotoShelf } from '@/components/photo-shelf';
import { Accordeon } from '@/components/ui/accordeon';
import { MarqueDeReussite } from '@/components/ui/marque-de-reussite';
import { VoleeDePastilles } from '@/components/ui/volee-de-pastilles';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import { vibrer } from '@/lib/haptique';
import { devraitLancerLaVolee } from '@/lib/volee-de-pastilles';
import { Action, Notice } from '@/components/shipment/shipment-kit';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { usePhotos } from '@/hooks/use-photos';
import { useTheme } from '@/hooks/use-theme';
import { useTopInset } from '@/hooks/use-top-inset';
import { ApiError } from '@/lib/api/client';
import {
  MauvaisRoleError,
  laDemande,
  remettre,
} from '@/lib/api/my-deals.api';
import { PHOTO_MAX_MB, uploadDeliveryPhoto } from '@/lib/api/upload.api';
import { JALONS, jalonsConfirmes, type Jalon } from '@/lib/jalons';
import {
  etapeAOuvrir,
  etapeCourante,
  etapeDuManque,
  etatDesEtapes,
  resumeDuVoyage,
  type ChoixDePli,
  type EtapeDeRemise,
} from '@/lib/parcours-de-remise';
import { demandeDeLApi, peut, type DemandeDeLaListe } from '@/lib/mes-demandes';
import {
  PHOTOS_REMISE_MAX,
  CODE_LONGUEUR,
  SAISIE_NEUVE,
  apresLeRefus,
  compteARebours,
  corpsDeLaRemise,
  ancreDuManque,
  essaisADire,
  manquesDeLaRemise,
  type AncreDuManque,
  resteDuVerrouMs,
  verrouExpire,
  versementDeLaReponse,
  type EtatDeLaSaisie,
} from '@/lib/remise';
import { formatDayMonth } from '@/lib/trip-format';
import { revenir } from '@/lib/revenir';

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur'; mauvaisRole: boolean }
  | { phase: 'interdite' }
  | { phase: 'prete'; demande: DemandeDeLaListe };

function RemiseContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('deliver');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();
  const topInset = useTopInset();
  const insets = useSafeAreaInsets();

  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' });
  const [code, setCode] = useState('');
  const [saisie, setSaisie] = useState<EtatDeLaSaisie>(SAISIE_NEUVE);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [montrerLesManques, setMontrerLesManques] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [remis, setRemis] = useState<string | null>(null);
  const [confirmes, setConfirmes] = useState<Jalon[]>([]);
  const [permissionRefusee, setPermissionRefusee] = useState<'camera' | 'photothèque' | null>(
    null
  );

  /**
   * **D219 — LE PARCOURS PROPOSE, LE MEMBRE DISPOSE.** `photoPassee` porte le
   * « Continuer sans photo » : la photo est FACULTATIVE (A76), donc elle ne
   * peut pas retenir le code — mais sans un geste pour la passer, son étape
   * resterait courante et le parcours n'avancerait jamais.
   *
   * `etapeOuverte` retient ce que le MEMBRE a ouvert. Une étape à venir est
   * repliée, jamais désactivée (A209) : son en-tête l'ouvre.
   */
  const [photoPassee, setPhotoPassee] = useState(false);
  const [etapeOuverte, setEtapeOuverte] = useState<ChoixDePli>(null);

  const { photos, choisir, retirer, reessayer } = usePhotos({
    max: PHOTOS_REMISE_MAX,
    televerser: uploadDeliveryPhoto,
    onRefus: (source) => setPermissionRefusee(source),
  });

  useFocusEffect(
    useCallback(() => {
      let vivant = true;
      void laDemande(id ?? '')
        .then((brut) => {
          if (!vivant) return;
          const demande = demandeDeLApi(brut);
          if (demande === null) {
            setEtat({ phase: 'erreur', mauvaisRole: false });
            return;
          }
          if (!peut(demande, 'deliver')) {
            setEtat({ phase: 'interdite' });
            return;
          }
          setEtat({ phase: 'prete', demande });
          // L'état de la saisie vient du SERVEUR, à chaque entrée sur
          // l'écran : un verrou posé il y a dix minutes doit se voir même si
          // l'app a été fermée entre-temps.
          setSaisie({
            essaisRestants: demande.essaisRestants,
            verrouJusqua: demande.verrouJusqua,
          });
          // D211 — le repère du compteur, posé une seule fois, à l'arrivée.
          essaisALArrivee.current = demande.essaisRestants;
          setConfirmes(jalonsConfirmes(demande.jalons));
        })
        .catch((e) => {
          if (vivant) setEtat({ phase: 'erreur', mauvaisRole: e instanceof MauvaisRoleError });
        });
      return () => {
        vivant = false;
      };
    }, [id])
  );

  /**
   * L'horloge ne tourne QUE pendant un verrou : une seconde qui s'écoule
   * sans rien à compter est un rendu par seconde pour rien, et sur un
   * téléphone cela se mesure en batterie.
   */
  const restantMs = resteDuVerrouMs(saisie, maintenant);
  useEffect(() => {
    if (restantMs <= 0) return;
    const minuteur = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(minuteur);
  }, [restantMs]);

  // La fin du verrou n'est pas une permission, c'est un état neuf : le
  // serveur a déjà remis son compteur à zéro.
  useEffect(() => {
    if (saisie.verrouJusqua !== null && restantMs <= 0) {
      setSaisie(verrouExpire());
      setErreur(null);
    }
  }, [saisie.verrouJusqua, restantMs]);

  const formulaire = useMemo(
    () => ({ code, photos, etat: saisie, maintenantMs: maintenant }),
    [code, photos, saisie, maintenant]
  );
  const manques = manquesDeLaRemise(formulaire);

  const phraseDuManque = (): string | null => {
    const manque = manques[0];
    if (manque === undefined) return null;
    if (manque.quoi === 'verrou')
      return t('missing.locked', { countdown: compteARebours(manque.restantMs) });
    if (manque.quoi === 'code') return t('missing.code', { count: manque.chiffres });
    return t(`missing.${manque.quoi}`);
  };

  /**
   * **D211 — LE REFUS SE LIT OÙ IL SE RÉPARE.**
   *
   * La phrase s'affichait dans la barre basse, à cinq cents points des six
   * cases qu'elle concerne : sur un écran qui défile, on pouvait lire le
   * reproche sans jamais voir la cause. Le module pur connaissait le manque ;
   * il lui manquait une ANCRE (`ancreDuManque`).
   *
   * Et presser le bouton AMÈNE à la cause : sans ce geste, un message posé
   * hors de l'écran visible ne vaudrait pas mieux qu'un bouton muet — ce
   * qu'A209 s'interdit précisément.
   */
  const ancre = manques[0] === undefined ? null : ancreDuManque(manques[0].quoi);

  /**
   * **L'ORDRE N'EST PLUS DÉCIDÉ ICI.** `lib/parcours-de-remise.ts` dit quelle
   * étape est faite et laquelle est courante ; l'écran rend. *L'écran décidait
   * seul ce que le module pouvait dire* — D205, D210, D211, et ici l'ordre.
   */
  const parcours = {
    jalonsFaits: confirmes.length,
    jalonsEnTout: JALONS.length,
    aUnePhoto: photos.length > 0,
    photoPassee,
    chiffresSaisis: code.length,
    chiffresAttendus: CODE_LONGUEUR,
  };
  const etats = etatDesEtapes(parcours);
  const voyage = resumeDuVoyage(parcours);

  /**
   * **D221 — LE PLI OBÉIT AU MEMBRE.** Cette ligne consultait le « manque » du
   * formulaire. Or `ancre` dérive de `manquesDeLaRemise`, c'est-à-dire de
   * l'état BRUT : avec un code vide elle vaut `'code'` en permanence, donc
   * elle écrasait le choix du membre à chaque rendu et **plus aucun en-tête ne
   * s'ouvrait** (signalement de recette).
   *
   * *Une valeur calculée pour un geste n'est pas une valeur pour un rendu.*
   * `ancre` a été créée par D211 pour `amenerAuManque()`, appelée AU CLIC :
   * là, « le premier manque » répond à un geste. Ici, elle est simplement
   * toujours là — la famille de D100.
   *
   * Le manque reste une ACTION, et elle vit dans `envoyer()`.
   */
  const ouverte = etapeAOuvrir(etapeOuverte, parcours);
  /** Ce que le serveur annonçait À L'ARRIVÉE — le point de comparaison. */
  const essaisALArrivee = useRef<number | null>(null);
  const essaisAMontrer = essaisADire(essaisALArrivee.current, saisie.essaisRestants);
  // RN 0.88 — la référence d'un `ScrollView` est un `ScrollViewInstance`,
  // pas le composant : c'est elle qui porte `scrollTo`.
  const defilement = useRef<ScrollViewInstance>(null);
  const hauteurs = useRef<Partial<Record<AncreDuManque, number>>>({});
  const mesurer = (nom: AncreDuManque) => (e: LayoutChangeEvent) => {
    hauteurs.current[nom] = e.nativeEvent.layout.y;
  };
  const amenerAuManque = () => {
    if (ancre === null) return;
    const y = hauteurs.current[ancre];
    // Une section jamais mesurée ne fait pas sauter l'écran au hasard : on
    // remonte en tête, qui est l'endroit le plus utile par défaut.
    defilement.current?.scrollTo({ y: y === undefined ? 0 : Math.max(0, y - 8), animated: true });
  };

  const envoyer = useCallback(async () => {
    const corps = corpsDeLaRemise(formulaire);
    // Pas de bouton désactivé (A209) : il dit ce qui le retient.
    if (corps === null) {
      setMontrerLesManques(true);
      /**
       * **D211 TENUE À L'IDENTIQUE, MAIS COMME UN GESTE (D221).** « Presser le
       * bouton AMÈNE à la cause » : on OUVRE l'étape concernée, une fois, ici.
       * La forcer au rendu revenait à l'ouvrir pour toujours.
       */
      const designee = etapeDuManque(ancre);
      if (designee !== null) setEtapeOuverte(designee);
      return;
    }
    setEnvoi(true);
    setErreur(null);
    try {
      const reponse = await remettre(id ?? '', corps);
      setRemis(versementDeLaReponse(reponse) ?? '');
    } catch (e) {
      if (!(e instanceof ApiError)) {
        // Le réseau n'est PAS un refus : rien n'est parti, et le geste se
        // refait tel quel. Le dire évite la question qui vient debout
        // devant le destinataire — « est-ce que c'est passé ? ».
        setErreur(t('networkFailed'));
        return;
      }
      // Le serveur est la SEULE source du compteur et du verrou.
      setSaisie((avant) => apresLeRefus(avant, { code: e.code, details: e.details }));
      setMaintenant(Date.now());
      setCode('');
      setErreur(messageDuRefus(e, t, etat));
      setMontrerLesManques(false);
      /**
       * **D220 — LE SEUL MOTIF QUE CE LOT AJOUTE, ET IL A SON APPELANT.**
       * Un code refusé est le moment où le Voyageur regarde le destinataire,
       * pas l'écran : le retour tactile dit « recommence » avant la lecture.
       * Le compteur d'essais n'en ajoute pas un second — il accompagne
       * toujours ce même refus, et deux vibrations pour un événement sont du
       * bruit.
       */
      void vibrer('error');
    } finally {
      setEnvoi(false);
    }
  }, [formulaire, id, t, etat, ancre]);

  const entete = (
    <View
      style={[
        styles.entete,
        { borderBottomColor: theme.backgroundElement, paddingTop: topInset + Spacing.two },
      ]}>
      <BackButton label={t('back')} />
      <ThemedText type="subtitle" style={styles.titre}>
        {t('title')}
      </ThemedText>
    </View>
  );

  const animationsReduites = useAnimationsReduites();
  /** Le prénom de l'Expéditeur, lisible AUSSI dans l'issue « remis », où la
   *  demande n'est plus déstructurée. */
  const prenomExpediteur = etat.phase === 'prete' ? etat.demande.expediteur : '';

  const cadre = (contenu: React.ReactNode) => (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.colonne} edges={['left', 'right']}>
        {entete}
        <View style={styles.centre}>{contenu}</View>
      </SafeAreaView>
    </ThemedView>
  );

  /* ── Issue : le colis est remis ───────────────────────────────────────── */
  if (remis !== null) {
    const quand =
      remis.length > 0 ? formatDayMonth(new Date(remis), locale) : null;
    return cadre(
      <>
        {/* **D220 — LA CÉLÉBRATION DE MAISON, PAS UNE SECONDE.** Cette pastille
            portait une coche STATIQUE, exactement le défaut que D152 a corrigé
            sur la publication : *le seul instant où le Voyageur est à la fois
            convaincu et disponible passait sans être marqué.* La fin d'une
            livraison — celle qui libère l'argent — le méritait au moins autant.
            Même composition que `publish-trip/done.tsx` : *deux célébrations
            dans une application, ce sont deux produits.* */}
        <VoleeDePastilles active={devraitLancerLaVolee(animationsReduites)} />
        <MarqueDeReussite nomAccessible={t('doneTitle')} />
        <ThemedText type="subtitle" style={styles.centreTexte}>
          {t('doneTitle')}
        </ThemedText>
        {/* **VÉRIFIÉ CÔTÉ SERVEUR AVANT D'ÊTRE ÉCRIT** : `booking.delivered`
            part en outbox, et `booking-emails.ts` l'adresse au `SHIPPER`
            (gabarit `booking-delivered-shipper`). On n'écrit pas « il est
            prévenu » parce que c'est rassurant. */}
        <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
          {prenomExpediteur.length > 0
            ? t('donePrevenuNamed', { name: prenomExpediteur })
            : t('donePrevenu')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
          {/* Le délai de vérification est une règle SERVEUR : on affiche la
              date qu'il a servie, on ne la recalcule pas (c'est de l'argent). */}
          {quand === null ? t('doneBody') : t('doneBodyWithDate', { date: quand })}
        </ThemedText>
        <Action label={t('keep')} tone="primary" onPressAction={() => revenir()} />
      </>
    );
  }

  if (etat.phase === 'chargement') return cadre(<ActivityIndicator color={theme.text} />);

  if (etat.phase === 'erreur')
    return cadre(
      <>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
          {etat.mauvaisRole ? t('wrongRole') : t('loadError')}
        </ThemedText>
        <Action label={t('keep')} tone="neutral" onPressAction={() => revenir()} />
      </>
    );

  if (etat.phase === 'interdite')
    return cadre(
      <>
        <ThemedText type="subtitle" style={styles.centreTexte}>
          {t('notAllowedTitle')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
          {t('notAllowedBody')}
        </ThemedText>
        <Action label={t('keep')} tone="primary" onPressAction={() => revenir()} />
      </>
    );

  const { demande } = etat;
  const prenom = demande.destinataire.prenom;
  const telephone = demande.destinataire.telephone;
  const manque = montrerLesManques ? phraseDuManque() : null;
  const verrouille = restantMs > 0;

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.colonne} edges={['left', 'right']}>
        <KeyboardAvoidingView
          style={styles.remplit}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {entete}

          <ScrollView
            ref={defilement}
            contentContainerStyle={styles.page}
            keyboardShouldPersistTaps="handled">
            {/* ── ① Le voyage : raconté AILLEURS, résumé ici (D219) ─────────
                Les trois crans se posent PENDANT le vol, sur la page du deal.
                Ici c'est du passé : une ligne, et aucun geste. */}
            <Accordeon
              titre={t('steps.journey.title')}
              resume={
                voyage.tousPoses
                  ? t('steps.journey.all')
                  : voyage.aucunPose
                    ? t('steps.journey.none')
                    : t('steps.journey.some', { faits: voyage.faits, total: voyage.enTout })
              }
              ouvert={ouverte === 'voyage'}
              onBasculerAction={(o) => setEtapeOuverte(o ? 'voyage' : 'aucune')}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('steps.journey.body')}
              </ThemedText>
            </Accordeon>

            {/* ── ② La photo : avant le code, parce que le code est irréversible ─ */}
            <View onLayout={mesurer('photos')}>
              <Accordeon
                titre={t('photosTitle')}
                resume={photos.length > 0 ? t('steps.photo.count', { count: photos.length }) : photoPassee ? t('steps.photo.without') : null}
                signale={etats.photo === 'courante'}
                ouvert={ouverte === 'photo'}
                onBasculerAction={(o) => setEtapeOuverte(o ? 'photo' : 'aucune')}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('photosWhy', { max: PHOTOS_REMISE_MAX })}
                </ThemedText>
                {permissionRefusee !== null ? (
                  <Notice icon="alert-circle-outline">
                    {`${t(
                      permissionRefusee === 'camera'
                        ? 'permissionCameraTitle'
                        : 'permissionLibraryTitle'
                    )} — ${t(
                      permissionRefusee === 'camera'
                        ? 'permissionCameraBody'
                        : 'permissionLibraryBody'
                    )}`}
                  </Notice>
                ) : null}
                <PhotoShelf
                  photos={photos}
                  max={PHOTOS_REMISE_MAX}
                  textes={{
                    prendre: t('takePhoto'),
                    photothèque: t('fromLibrary'),
                    retirer: t('remove'),
                    reessayer: t('retry'),
                    echec: (code_) => t(`uploadErrors.${code_}`, { maxMb: PHOTO_MAX_MB }),
                  }}
                  onChoisirAction={(source) => {
                    setPermissionRefusee(null);
                    void choisir(source);
                  }}
                  onRetirerAction={retirer}
                  onReessayerAction={reessayer}
                />
                {/* Le manque, À CÔTÉ de ce qu'il faut corriger (D211). */}
                {manque !== null && ancre === 'photos' ? (
                  <ThemedText
                    type="small"
                    style={{ color: theme.refus }}
                    accessibilityLiveRegion="polite">
                    {manque}
                  </ThemedText>
                ) : null}

                  {!photoPassee && photos.length === 0 ? (
                    /* **LA PHOTO EST FACULTATIVE (A76), DONC ELLE SE PASSE.**
                       Sans ce geste, son étape resterait courante et le
                       parcours n'avancerait jamais — et la verrouiller aurait
                       changé une règle métier. */
                    <Action
                      label={t('steps.photo.skip')}
                      tone="quiet"
                      onPressAction={() => {
                        setPhotoPassee(true);
                        setEtapeOuverte(null);
                      }}
                    />
                  ) : null}
              </Accordeon>
            </View>

            {/* ── ③ Le code : l'acte, et il vient en dernier ──────────────── */}
            <View onLayout={mesurer('code')}>
              <Accordeon
                titre={t('codeTitle')}
                resume={code.length > 0 ? t('steps.code.typed', { count: code.length }) : null}
                signale={etats.code === 'courante'}
                ouvert={ouverte === 'code'}
                onBasculerAction={(o) => setEtapeOuverte(o ? 'code' : 'aucune')}>
                <ThemedText type="small" themeColor="textSecondary">
                  {/* Le prénom peut ne pas être servi : la phrase existe en DEUX
                      versions plutôt que de laisser un trou (« demande à  »). */}
                  {prenom.length > 0 ? t('codeWhy', { name: prenom }) : t('codeWhyNoName')}
                </ThemedText>

                <View style={styles.cases}>
                  <CodeInput
                    value={code}
                    onChangeAction={(chiffres) => {
                      setCode(chiffres);
                      setErreur(null);
                    }}
                    accessibilityLabel={t('codeLabel')}
                    palette={{
                      card: theme.backgroundElement,
                      border: theme.backgroundSelected,
                      digit: theme.text,
                    }}
                    // Le code est DICTÉ : aucun indice de remplissage.
                    autofill={false}
                    disabled={verrouille || envoi}
                  />
                </View>

                {/* **D211 — LE COMPTEUR NE PARLE QUE QUAND IL A BAISSÉ.**
                    Il s'affichait dès le chargement, sur six cases vides : un
                    quota d'échecs annoncé à qui n'a rien tapé est un
                    avertissement, pas une information (D100). Le nombre reste
                    celui du SERVEUR (A38) — c'est son apparition qui change. */}
                {!verrouille && essaisAMontrer !== null ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
                    {t('attemptsLeft', { count: essaisAMontrer })}
                  </ThemedText>
                ) : null}

                {/* Le manque, À CÔTÉ de ce qu'il faut corriger (D211). */}
                {manque !== null && ancre === 'code' ? (
                  <ThemedText
                    type="small"
                    style={[styles.centreTexte, { color: theme.refus }]}
                    accessibilityLiveRegion="polite">
                    {manque}
                  </ThemedText>
                ) : null}

                {verrouille ? (
                  <Notice icon="lock-closed-outline">
                    {t('lockedBody', { countdown: compteARebours(restantMs) })}
                  </Notice>
                ) : null}

                {erreur !== null ? (
                  <ThemedText type="small" style={[styles.centreTexte, { color: theme.refus }]}>
                    {erreur}
                  </ThemedText>
                ) : null}

                {/* L'issue quand le code ne vient pas : appeler. Elle n'apparaît
                    que si le serveur a servi un numéro (il ne l'ouvre qu'à
                    partir de la prise en charge — ANO-API-15). */}
                {telephone !== null ? (
                  /* **D211 — LE RECOURS RESSEMBLE À UN BOUTON.** C'était un ton
                     `quiet` : fond transparent, pas de bordure, centré au milieu
                     d'un écran aligné à gauche — il se lisait comme une légende.
                     C'est pourtant la SEULE issue quand le code ne vient pas. */
                  <Action
                    label={prenom.length > 0 ? t('callNamed', { name: prenom }) : t('call')}
                    tone="neutral"
                    icon="call-outline"
                    onPressAction={() => void Linking.openURL(`tel:${telephone}`)}
                  />
                ) : null}
              </Accordeon>
            </View>
          </ScrollView>

          <View
            style={[
              styles.barre,
              {
                borderTopColor: theme.backgroundElement,
                paddingBottom: insets.bottom + Spacing.two,
              },
            ]}>
            {/* **D211 — LA BARRE NE PORTE PLUS QUE CE QUI N'A NULLE PART OÙ
                ALLER.** Tout le reste est écrit à l'endroit qui le concerne,
                et presser le bouton y amène. */}
            {manque !== null && ancre === 'barre' ? (
              <ThemedText type="small" style={{ color: theme.refus }}>
                {manque}
              </ThemedText>
            ) : null}
            <Action
              label={t('submit')}
              tone="primary"
              icon="checkmark-done-outline"
              pending={envoi}
              onPressAction={() => {
                // Presser AMÈNE à la cause : un message posé hors de l'écran
                // visible ne vaudrait pas mieux qu'un bouton muet (A209).
                amenerAuManque();
                void envoyer();
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

/**
 * Le refus du serveur, dit avec ses mots.
 *
 * `DELIVERY_LOCKED` n'a pas de message ici : le bandeau de verrou le dit
 * déjà, avec son horizon. Deux phrases pour un seul fait font douter des
 * deux.
 */
function messageDuRefus(
  erreur: ApiError,
  t: (cle: string, valeurs?: Record<string, string | number>) => string,
  etat: Etat
): string | null {
  const prenom =
    etat.phase === 'prete' ? etat.demande.destinataire.prenom : '';
  switch (erreur.code) {
    case 'DELIVERY_LOCKED':
      return null;
    case 'DELIVERY_CODE_INVALID':
      return prenom.length > 0 ? t('wrongCodeNamed', { name: prenom }) : t('wrongCode');
    case 'DELIVERY_CODE_UNAVAILABLE':
      return t('codeUnavailable');
    case 'TRANSITION_NOT_ALLOWED':
      return t('dealChanged');
    default:
      return t('failed');
  }
}

export default function RemiseScreen() {
  return (
    <IdentityGate destination="activity" onDismiss={() => revenir()}>
      <RemiseContent />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  colonne: { flex: 1, maxWidth: MaxContentWidth },
  remplit: { flex: 1 },
  entete: {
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
    gap: Spacing.three,
    padding: Spacing.five,
  },
  centreTexte: { textAlign: 'center' },
  page: {
    flexGrow: 1,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.one,
  },
  cases: { paddingVertical: Spacing.three },
  barre: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
