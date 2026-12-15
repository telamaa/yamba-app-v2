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
 * LE GESTE DES JALONS EST SUR LA PAGE DU DEAL (D219), **LEUR ÉTAT EST ICI**
 * (D258). Les trois crans se posent PENDANT le vol, la remise se fait à
 * l'arrivée : les réunir obligeait cet écran à afficher trois actions déjà
 * passées au moment d'agir. D242 en a retiré jusqu'au RÉSUMÉ — 72 pt pour une
 * ligne non actionnable, sur un écran qui débordait.
 *
 * Les deux raisons étaient justes, et **aucune ne disait qu'il fallait cacher
 * le parcours** : elles disaient qu'il ne faut pas l'ACTIONNER ici, et qu'il
 * ne doit pas coûter cher. Le `RubanDuParcours` fait les deux — une rangée de
 * 44 pt, trois pastilles, aucun geste. *Montrer n'est pas offrir.*
 *
 * Demandé mot pour mot (10/12/2026) : *« il y avait l'état d'avancement mais
 * il n'apparaît peut-être plus car déjà renseigné. Il doit toujours apparaître
 * mais en lecture seule dans ce cas. »*
 *
 * L'ORDRE EST PHOTO → CODE (D219, D242). Le code vient en DERNIER parce
 * qu'il est irréversible : il confirme la remise, arme la fenêtre de
 * vérification de l'Expéditeur, puis la libération des fonds. *Une photo prise
 * après documente une remise déjà close.*
 *
 * ⚠️ LE CADRAGE DU 06/12 LISTE L'ORDRE INVERSE (« code de livraison → photo de
 * la remise ») parmi les exigences « déjà validées ». **L'ordre de D219 est
 * conservé et la contradiction est signalée** : changer l'ordre d'un geste
 * irréversible n'est pas une décision d'écran. *Entre deux lectures d'une
 * exigence, on garde celle qui porte une raison écrite, et on nomme l'autre.*
 *
 * RIEN N'EST REPLIÉ, ET C'EST UNE DÉCISION (D223). Deux phrases promettaient
 * ici qu'« une SEULE étape est ouverte à la fois » et qu'« une étape à venir
 * est REPLIÉE » : c'était le mécanisme de D219, **retiré le lendemain par
 * D223** sur objection de recette — un acte irréversible ne valide pas ce qu'on
 * ne voit pas. Les deux phrases étaient restées. *Un husk de commentaire
 * survit à son mécanisme et promet ce qui n'existe plus* (D242).
 *
 * CE PARCOURS NE VERROUILLE RIEN. La photo est facultative (A76) : la mettre
 * en garde du code changerait une règle métier.
 */
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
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
import { Icone } from '@/components/ui/icone';
import { RubanDuParcours } from '@/components/ui/ruban-du-parcours';
import { MarqueDeReussite } from '@/components/ui/marque-de-reussite';
import { VoleeDePastilles } from '@/components/ui/volee-de-pastilles';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import { vibrer } from '@/lib/haptique';
import { devraitLancerLaVolee } from '@/lib/volee-de-pastilles';
import { Action, Notice, Section } from '@/components/shipment/shipment-kit';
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
import { jalonsConfirmes, type Jalon } from '@/lib/jalons';
import { hauteurDeLEtatCourant } from '@/lib/hauteur-de-la-remise'; // R43.4 ③ / D334
import { cransPoses, parcoursAffiche } from '@/lib/parcours-de-la-remise';
import { ESPACE_DE_BASE, respirationDeLaRemise } from '@/lib/respiration-de-la-remise'; // R43.4 ③ / D334, R46.1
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
  /** R43.4 ③ / D334 — la hauteur RÉELLE de l'appareil, pas un palier supposé. */
  const fenetre = useWindowDimensions();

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
   * **D223 — PLUS D'ÉTAPES, DONC PLUS D'ÉTAT D'ÉTAPES.** L'écran montrait trois
   * plis pilotés ; il montre trois sections, comme son jumeau `pickup.tsx`.
   * *Un acte irréversible ne valide pas ce qu'on ne voit pas* — et le bouton
   * du bas cessait d'être orphelin dès lors que plus rien n'est caché.
   *
   * Il ne reste du module de parcours que le RÉSUMÉ du voyage, qui a emménagé
   * dans `jalons.ts` : *une fonctionnalité qui survit à sa raison est une
   * dette qui a l'air d'un acquis.*
   */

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
       * **D211 RETROUVE SON EMPLOI (D223).** « Presser le bouton AMÈNE à la
       * cause » : sur un écran où tout est visible, c'est un DÉFILEMENT — ce
       * qu'il a toujours été avant que D219 ne le remplace par un pli.
       */
      amenerAuManque();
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
  // D258 — l'état d'avancement, lu du serveur, affiché dans TOUS ses états.
  const crans = parcoursAffiche(confirmes);
  const poses = cransPoses(confirmes);

  /**
   * **R43.4 ③ / D334 — LA PAGE REND LA PLACE QU'ELLE A.**
   *
   * L'écart entre les blocs valait **4 pt** sur tous les appareils, pendant que
   * 150 à 300 pt restaient vides sous le contenu sur un iPhone récent. *Le même
   * écran était trop serré en haut et trop vide en bas parce qu'il était
   * dimensionné pour un seul budget — celui du pire appareil* (D107 transposé).
   *
   * La forme passée au budget est celle de l'écran **en ce moment** : c'est la
   * leçon de D334 (1A), où un chiffre juste avait été calculé sur une forme
   * périmée. Et `respirationDeLaRemise` rend **zéro** dès que la marge manque —
   * un iPhone SE verrouillé reste donc exactement comme aujourd'hui.
   */
  const hauteurUtile = fenetre.height - insets.top - insets.bottom;
  const respiration = respirationDeLaRemise(
    hauteurUtile,
    hauteurDeLEtatCourant({
      photoPosee: photos.length > 0,
      verrouille,
      appelPossible: telephone !== null,
      essaisMontres: essaisAMontrer !== null,
    })
  );

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.colonne} edges={['left', 'right']}>
        <KeyboardAvoidingView
          style={styles.remplit}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {entete}

          <ScrollView
            ref={defilement}
            /**
             * **R46.1 — UNE SEULE DÉCLARATION DE GOUTTIÈRE, ET C'EST CELLE-CI.**
             * La feuille de styles portait `gap: Spacing.one` pendant que cette
             * ligne posait `rowGap` : deux propriétés **distinctes** côté Yoga,
             * et l'ordre du tableau de styles ne décide pas laquelle l'emporte —
             * l'objet est aplati, puis ses clés appliquées dans un ordre que
             * rien ne garantit. *Deux déclarations du même espacement sur le
             * même nœud, et c'est l'implémentation qui tranche.* `styles.page`
             * n'en porte donc plus aucune.
             */
            contentContainerStyle={[styles.page, { gap: ESPACE_DE_BASE + respiration }]}
            keyboardShouldPersistTaps="handled">
            {/* ── ① LE PARCOURS, VU SANS ÊTRE OFFERT (D258) ─────────────────
                D242 avait retiré le résumé du voyage : 72 pt pour une section
                NON ACTIONNABLE, sur un écran qui débordait. La raison tenait,
                et elle ne disait pas de CACHER — elle disait de ne pas
                ACTIONNER ici, et de ne pas coûter cher.

                Le ruban coûte 44 pt, n'a pas de titre de section (un titre en
                coûterait 54 pour annoncer ce que trois pastilles montrent) et
                ne porte AUCUN geste : une contre-fiche l'interdit. Le plus
                lourd des quatre états mesure 596 pt pour un plafond de 627
                (`lib/hauteur-de-la-remise.ts`), contre 668 avant ce lot. */}
            <View style={styles.ruban}>
              <View style={styles.enTeteDuRuban}>
                <ThemedText type="smallBold">{t('parcours.title')}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('parcours.summary', { done: poses, total: crans.length })}
                </ThemedText>
              </View>
              <RubanDuParcours
                crans={crans.map((cran) => ({
                  cle: cran.cran,
                  libelle: t(cran.cleDeLibelle),
                  etat: cran.etat,
                }))}
                /* Trois pastilles et trois mots lus un par un donnent six
                   arrêts pour une information : le ruban est UN élément, et
                   c'est ici qu'on a les mots pour le nommer (D105). */
                nomAccessible={`${t('parcours.title')} — ${t('parcours.summary', {
                  done: poses,
                  total: crans.length,
                })} : ${crans
                  .map((cran) => `${t(cran.cleDeLibelle)} ${t(`parcours.statuses.${cran.etat}`)}`)
                  .join(', ')}`}
              />
            </View>

            {/* ── ② La photo : AVANT le code, parce que le code est irréversible ─ */}
            <View onLayout={mesurer('photos')}>
            <Section title={t('photosTitle')}>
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
                ajouter: t('addPhoto'),
                prendre: t('takePhoto'),
                photothèque: t('fromLibrary'),
                annuler: t('cancel'),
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
            </Section>
            </View>

            {/* ── ③ Le code : l'acte, et il vient en dernier ──────────────── */}
            <View onLayout={mesurer('code')}>
            <Section title={t('codeTitle')}>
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
                partir de la prise en charge — ANO-API-15).

                **D258 — UN RECOURS N'EST PAS UNE ACTION, ET IL REDEVIENT UN
                LIEN.** D211 l'avait promu en bouton plein parce qu'il était un
                ton `quiet` centré sur un écran aligné à gauche — il se lisait
                comme une légende, et c'était vrai. Mais sur la capture du
                10/12 le résultat est pire : « Appeler Lukeni » occupe une
                bande de 48 pt, bordée, pleine largeur, **au même poids visuel
                que « Valider la remise »**. L'écran propose donc deux gestes
                de rang égal, dont un seul termine la tâche.

                > *Hiérarchiser, ce n'est pas rendre le second plus petit :
                > c'est lui donner la forme de ce qu'il est.* Un recours est
                > une sortie de secours — on la voit quand on la cherche, elle
                > ne vous attend pas au milieu du couloir.

                Un lien de 24 pt, aligné comme le reste, et la cible tactile
                reste au plancher par `hitSlop`. */}
            {telephone !== null ? (
              <Pressable
                accessibilityRole="link"
                hitSlop={12}
                onPress={() => void Linking.openURL(`tel:${telephone}`)}
                style={({ pressed }) => [styles.recours, pressed && styles.recoursPresse]}>
                <Icone nom="telephone" taille="petite" couleur={theme.tint} />
                <ThemedText type="smallBold" themeColor="tint">
                  {prenom.length > 0 ? t('callNamed', { name: prenom }) : t('call')}
                </ThemedText>
              </Pressable>
            ) : null}
            </Section>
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
    // R46.1 — **pas de gouttière ici** : elle est posée au point de montage, qui
    // seul connaît la respiration. Deux déclarations se disputeraient le nœud.
  },
  cases: { paddingVertical: Spacing.three },
  // D258 — le ruban du parcours : pas de `Section`, donc sa propre respiration.
  ruban: { paddingTop: Spacing.three, gap: Spacing.one },
  enTeteDuRuban: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  /**
   * Le recours : aligné à gauche comme tout le reste de l'écran, et une cible
   * de 24 pt complétée par `hitSlop` plutôt qu'une bande de 48 (D105 — le
   * plancher porte sur la CIBLE, jamais sur le dessin).
   */
  recours: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 24 },
  recoursPresse: { opacity: 0.6 },
  barre: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
