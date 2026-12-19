/**
 * conversation/[id].tsx — le fil (D117).
 * ========================================
 * Les EFFETS seulement : les règles vivent dans `lib/fil.ts`, jouables par
 * le harnais (A223). Cet écran lit, sonde, envoie — il ne décide rien.
 *
 * TROIS CHOSES QUE LE SERVEUR DÉCIDE ET QUE L'ÉCRAN AFFICHE :
 *   • `access.canWrite` ferme la saisie, et `access.reason` dit lequel des
 *     deux motifs s'applique — jamais un champ grisé que rien n'explique ;
 *   • `DELIVERY_CODE_IN_MESSAGE` est une RÈGLE (D43), pas une panne : on la
 *     dit en toutes lettres, et le texte RESTE dans la saisie ;
 *   • `flaggedContact` : le serveur a vu des coordonnées. On avertit
 *     l'AUTEUR sur sa propre bulle (D117 4A) — personne d'autre.
 *
 * LE SONDAGE S'ARRÊTE QUAND L'ÉCRAN N'EST PLUS REGARDÉ. `useFocusEffect`
 * couvre la navigation, `AppState` couvre le passage en arrière-plan : les
 * deux sont nécessaires, parce qu'une app réduite garde ses écrans montés
 * et continuerait à sonder dans la poche.
 */
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';

import {
  etatDeRemise,
  type EtatDeRemise,
  type MarqueursDeLaContrepartie,
} from '@packages/accuses-de-lecture/etats';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import { Accordeon } from '@/components/ui/accordeon'; // D173
import { cleDuResume, etatDeLAccordeon } from '@/lib/accordeon-du-rendez-vous'; // D173
import { useHorloge } from '@/hooks/use-horloge'; // D173

import { avecOpacite, ENCRE_SUR_MANGUE } from '@/lib/couleurs';
import { BackButton } from '@/components/back-button';
import { IdentityGate } from '@/components/identity-gate';
import { MeetupSheet } from '@/components/meetup-sheet';
import { MessageReportSheet } from '@/components/message-report-sheet';
import { Icone } from '@/components/ui/icone';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { useTopInset } from '@/hooks/use-top-inset';
import { ApiError } from '@/lib/api/client';
import { rangeeQuiDefile } from '@/lib/gabarit-de-page';
import {
  accepterLeRendezVous,
  envoyerLeMessage,
  leFilDuDeal,
  marquerLu,
  reponsesRapides,
  revelerLeNumero,
} from '@/lib/api/messages.api';
import { useActivite } from '@/lib/activite-context';
import {
  MESSAGE_MAX,
  RYTHME_DU_FIL_MS,
  SEUIL_DU_COMPTEUR,
  avertirDesCoordonnees,
  cleDuRefus,
  corpsAEnvoyer,
  estDeMoi,
  filDeLApi,
  groupesParJour,
  libelleDeLInstant,
  libelleDuJour,
  manquesDuMessage,
  preavisDeFermeture,
  type FilComplet,
  type MessageDuFil,
} from '@/lib/fil';
import { intlTagFor } from '@/lib/number-format';
import { revenir } from '@/lib/revenir';
import {
  attendUneReponse,
  cleDuRefusDuNumero,
  cleDuRefusDuRendezVous,
  etatDuNumero,
  peutAccepter,
  type FenetreDuNumero,
  type RendezVous,
} from '@/lib/rendez-vous';

type ReponseRapide = { key: string; text: string };

function lesReponses(brut: unknown): ReponseRapide[] {
  const corps = typeof brut === 'object' && brut !== null ? (brut as { items?: unknown }) : {};
  if (!Array.isArray(corps.items)) return [];
  return corps.items
    .map((ligne) => {
      const r = typeof ligne === 'object' && ligne !== null ? (ligne as Record<string, unknown>) : {};
      const key = typeof r.key === 'string' ? r.key : '';
      const text = typeof r.text === 'string' ? r.text : '';
      return key.length > 0 && text.length > 0 ? { key, text } : null;
    })
    .filter((r): r is ReponseRapide => r !== null);
}

function FilContent() {
  /**
   * D124 — le paramètre de route est un **bookingId**, pas un identifiant de
   * conversation : un fil peut exister sans ligne en base, donc sans
   * identifiant. On l'ouvre par le deal, et le serveur matérialise la ligne à
   * ce moment-là. Les gestes d'ÉCRITURE (envoyer, marquer lu, accepter un
   * rendez-vous), eux, visent la conversation — dont l'identifiant arrive avec
   * la réponse, et seulement là.
   */
  const { id: bookingId } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('messaging');
  const theme = useTheme();
  const topInset = useTopInset();
  const tag = intlTagFor(useLocale());
  /**
   * D173 — **UNE horloge pour tout le fil**, descendue aux bulles. Elle se
   * réveille deux fois par minute (`CADENCE_DE_RAFRAICHISSEMENT_MS`), ce qui
   * garde « il y a N min » à moins de trente secondes de la vérité.
   */
  const maintenant = useHorloge();
  const { rafraichir } = useActivite();

  const [fil, setFil] = useState<FilComplet | null>(null);
  const [enEchec, setEnEchec] = useState(false);
  const [corps, setCorps] = useState('');
  const [envoiEnCours, setEnvoi] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const [reponses, setReponses] = useState<ReponseRapide[]>([]);
  const [aSignaler, setASignaler] = useState<MessageDuFil | null>(null);
  const [proposer, setProposer] = useState(false);
  const [gesteEnCours, setGeste] = useState(false);
  const [refusDuRdv, setRefusDuRdv] = useState<string | null>(null);

  /** L'identifiant de la CONVERSATION — connu seulement une fois le fil lu. */
  const conversationId = fil?.conversation.id ?? null;

  const liste = useRef<FlatList<GroupeAffiche> | null>(null);
  const dernierVu = useRef<string | null>(null);

  const relire = useCallback(async () => {
    if (bookingId === undefined) return;
    try {
      const lu = filDeLApi(await leFilDuDeal(bookingId));
      setFil(lu);
      setEnEchec(lu === null);
    } catch {
      // Une lecture qui échoue le DIT : sans cela, l'écran resterait un
      // squelette perpétuel — le défaut corrigé deux fois sur le site.
      setEnEchec(true);
    }
  }, [bookingId]);

  /* Le sondage : pendant qu'on REGARDE, et pas en arrière-plan (D117 7A). */
  useFocusEffect(
    useCallback(() => {
      let vivant = true;
      const battre = () => {
        if (vivant && AppState.currentState === 'active') void relire();
      };
      void relire();
      const minuterie = setInterval(battre, RYTHME_DU_FIL_MS);
      return () => {
        vivant = false;
        clearInterval(minuterie);
      };
    }, [relire])
  );

  /* Le catalogue des réponses rapides : une fois, il ne bouge pas. */
  useEffect(() => {
    let vivant = true;
    void reponsesRapides()
      .then((brut) => {
        if (vivant) setReponses(lesReponses(brut));
      })
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, []);

  /* Marquer lu : à l'ouverture, puis à chaque NOUVEAU dernier message.
     Un échec ne se dit pas — le pire qu'il arrive est une pastille qui
     reste une minute de trop, et interrompre une lecture pour ça serait
     pire que le défaut. */
  const dernierId = fil?.messages[fil.messages.length - 1]?.id ?? null;
  useEffect(() => {
    if (conversationId === null || fil === null) return;
    if (dernierVu.current === dernierId) return;
    dernierVu.current = dernierId;
    void marquerLu(conversationId)
      .then(() => rafraichir())
      .catch(() => undefined);
  }, [conversationId, fil, dernierId, rafraichir]);

  const acces = fil?.conversation.acces ?? {
    peutLire: false,
    peutEcrire: false,
    motif: null,
    fermetureA: null,
  };
  /**
   * D188 — **LES DEUX MARQUEURS DE L'AUTRE, DESCENDUS AUX BULLES.** Même motif
   * que l'horloge de D173 : une seule valeur pour tout le fil, calculée ici
   * plutôt que lue cinquante fois. L'objet est mémoïsé parce qu'il descend en
   * prop : recréé à chaque rendu, il réafficherait les cinquante bulles.
   */
  const marqueursDeLAutre = useMemo(
    () => ({
      luJusquA: fil?.conversation.luJusquA ?? null,
      distribueJusquA: fil?.conversation.livreJusquA ?? null,
    }),
    [fil?.conversation.luJusquA, fil?.conversation.livreJusquA]
  );

  const manques = manquesDuMessage({ corps, acces, envoiEnCours });

  const envoyer = useCallback(async () => {
    if (conversationId === null) return;
    const aEnvoyer = corpsAEnvoyer({ corps, acces, envoiEnCours });
    if (aEnvoyer === null) return;
    setEnvoi(true);
    setRefus(null);
    try {
      await envoyerLeMessage(conversationId, aEnvoyer);
      // Le texte ne quitte la saisie qu'une fois PARTI.
      setCorps('');
      await relire();
      void rafraichir();
    } catch (e) {
      // Un refus métier est une RÈGLE : on la dit, et on GARDE le texte —
      // le perdre ferait tout retaper (D116 1C, même famille).
      setRefus(t(`errors.${cleDuRefus(e instanceof ApiError ? e.code : null)}`));
    } finally {
      setEnvoi(false);
    }
  }, [conversationId, corps, acces, envoiEnCours, relire, rafraichir, t]);

  const accepter = useCallback(
    async (rdvId: string) => {
      if (conversationId === null || gesteEnCours) return;
      setGeste(true);
      setRefusDuRdv(null);
      try {
        await accepterLeRendezVous(conversationId, rdvId);
        await relire();
        void rafraichir();
      } catch (e) {
        setRefusDuRdv(
          t(
            `meetup.errors.${cleDuRefusDuRendezVous(
              e instanceof ApiError ? e.code : null,
              e instanceof ApiError ? e.details?.reason : null
            )}`
          )
        );
      } finally {
        setGeste(false);
      }
    },
    [conversationId, gesteEnCours, relire, rafraichir, t]
  );

  const ouvrirLeNumero = useCallback(async () => {
    if (conversationId === null || gesteEnCours) return;
    setGeste(true);
    setRefusDuRdv(null);
    try {
      // Geste IDEMPOTENT côté serveur : un second appui rend le même
      // numéro, pas une erreur. On relit plutôt que de poser le numéro
      // dans un état local — la vérité est dans le fil.
      await revelerLeNumero(conversationId);
      await relire();
    } catch (e) {
      setRefusDuRdv(
        t(`phone.errors.${cleDuRefusDuNumero(e instanceof ApiError ? e.code : null)}`)
      );
    } finally {
      setGeste(false);
    }
  }, [conversationId, gesteEnCours, relire, t]);

  if (enEchec)
    return (
      <EcranCourt
        titre={t('thread.loadError')}
        action={t('thread.back')}
        onPressAction={() => revenir()}
      />
    );

  if (fil === null)
    return (
      <ThemedView style={styles.centreTout}>
        <ActivityIndicator color={theme.textSecondary} />
      </ThemedView>
    );

  const conversation = fil.conversation;
  const groupes: GroupeAffiche[] = groupesParJour(fil.messages).map((groupe) => ({
    ...groupe,
    // R56.4 — la règle du jour vit dans `lib/fil.ts` : le fil DIRECT en a besoin
    // aussi, et *une règle écrite dans le composant qui s'en sert ne protège
    // qu'une page* (D93). L'instant arrive par argument, sinon la fiche n'est
    // pas jouable.
    libelle: libelleDuJour(groupe.jour, tag, t, Date.now()),
  }));
  const preavis = preavisDeFermeture(acces.fermetureA, Date.now());
  const restants = MESSAGE_MAX - corps.length;
  const premierManque = manques[0];

  return (
    <ThemedView style={styles.plein}>
      <SafeAreaView style={styles.plein} edges={['left', 'right', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.plein}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {/* ── Le bandeau : qui, et sur quel trajet ─────────────── */}
          <View
            style={[
              styles.entete,
              { borderBottomColor: theme.backgroundElement, paddingTop: topInset + Spacing.two },
            ]}>
            <BackButton label={t('thread.back')} />
            <View style={styles.enteteTexte}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {conversation.interlocuteur.prenom}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {conversation.corridor.depart} → {conversation.corridor.arrivee}
              </ThemedText>
            </View>
          </View>

          {/* ── Une porte qui va se fermer le dit AVANT ──────────── */}
          {preavis !== null ? (
            <View style={[styles.bandeau, { backgroundColor: theme.backgroundElement }]}>
              <Ionicons name="time-outline" size={13} color={theme.textSecondary} />
              <ThemedText type="small" themeColor="textSecondary" style={styles.bandeauTexte}>
                {t('notice.closing', { count: preavis })}
              </ThemedText>
            </View>
          ) : null}

          {/* ── Le rendez-vous : un OBJET, en tête du fil (D118 4A) ── */}
          <CarteDuRendezVous
            rdv={conversation.prochainRendezVous}
            monRole={conversation.monRole}
            prenom={conversation.interlocuteur.prenom}
            peutEcrire={acces.peutEcrire}
            occupe={gesteEnCours}
            numero={fil.numero}
            maintenantMs={Date.now()}
            tag={tag}
            refus={refusDuRdv}
            onProposerAction={() => setProposer(true)}
            onAccepterAction={(rdvId) => void accepter(rdvId)}
            onOuvrirLeNumeroAction={() => void ouvrirLeNumero()}
          />

          <FlatList
            ref={liste}
            data={groupes}
            keyExtractor={(groupe, index) => `${groupe.jour}-${index}`}
            contentContainerStyle={
              groupes.length === 0 ? styles.videCorps : styles.filCorps
            }
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => liste.current?.scrollToEnd({ animated: false })}
            renderItem={({ item }) => (
              <View style={styles.groupe}>
                {item.libelle.length > 0 ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.jour}>
                    {item.libelle}
                  </ThemedText>
                ) : null}
                {item.messages.map((message) => (
                  <Bulle
                    key={message.id}
                    message={message}
                    monRole={conversation.monRole}
                    tag={tag}
                    maintenant={maintenant}
                    marqueurs={marqueursDeLAutre}
                    onSignalerAction={() => setASignaler(message)}
                  />
                ))}
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.vide}>
                <ThemedText type="smallBold" style={styles.centreTexte}>
                  {t('thread.empty')}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
                  {t('thread.emptyWhy')}
                </ThemedText>
              </View>
            }
          />

          {/* ── La saisie, ou la raison de son absence ───────────── */}
          {acces.peutEcrire ? (
            <View style={[styles.saisieBloc, { borderTopColor: theme.backgroundElement }]}>
              {reponses.length > 0 ? (
                /* **D206 — LA RANGÉE VA DE BORD À BORD, la gouttière passe
                   dans son CONTENU.** `saisieBloc` porte 24 pt de gouttière :
                   la fenêtre du défilement s'arrêtait donc à 377 pt sur 402, et
                   la pastille suivante était tranchée en plein mot avec 24 pt de
                   blanc derrière elle — rien ne disait qu'il y avait une suite.
                   Le `paddingRight` ci-dessous était déjà la bonne idée du
                   mauvais côté du découpage : c'est la gouttière d'une rangée
                   pleine largeur. Elle le devient. */
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.reponsesRangee}
                  contentContainerStyle={styles.reponses}>
                  {reponses.map((reponse) => (
                    <Pressable
                      key={reponse.key}
                      onPress={() => setCorps(reponse.text.slice(0, MESSAGE_MAX))}
                      accessibilityRole="button"
                      style={[styles.puce, { borderColor: theme.backgroundElement }]}>
                      <ThemedText type="small">{reponse.text}</ThemedText>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}

              {refus !== null ? (
                <ThemedText type="small" style={{ color: theme.refus }}>
                  {refus}
                </ThemedText>
              ) : null}

              <View style={styles.saisieRangee}>
                <TextInput
                  value={corps}
                  onChangeText={(texte) => setCorps(texte.slice(0, MESSAGE_MAX))}
                  placeholder={t('thread.placeholder')}
                  placeholderTextColor={theme.textSecondary}
                  multiline
                  style={[
                    styles.saisie,
                    {
                      backgroundColor: theme.backgroundElement,
                      color: theme.text,
                    },
                  ]}
                />
                <Pressable
                  onPress={() => void envoyer()}
                  accessibilityRole="button"
                  accessibilityLabel={t('thread.sendAccessibility')}
                  accessibilityState={{ busy: envoiEnCours }}
                  style={[
                    styles.envoyer,
                    { backgroundColor: premierManque === undefined ? Brand.mango : theme.backgroundElement },
                  ]}>
                  {envoiEnCours ? (
                    <ActivityIndicator size="small" color={theme.textSecondary} />
                  ) : (
                    <Ionicons
                      name="arrow-up"
                      size={18}
                      color={premierManque === undefined ? Brand.encreSurMangue : theme.textSecondary}
                    />
                  )}
                </Pressable>
              </View>

              {/* Le bouton ne reste jamais muet : il dit ce qui le retient
                  (A209), et le compteur n'apparaît qu'à l'approche. */}
              <ThemedText type="small" themeColor="textSecondary" style={styles.sousSaisie}>
                {premierManque?.quoi === 'trop-long'
                  ? t('missing.tropLong', { count: premierManque.dePlus })
                  : premierManque?.quoi === 'envoi'
                    ? t('missing.envoi')
                    : restants <= SEUIL_DU_COMPTEUR
                      ? t('thread.remaining', { count: restants })
                      : t('thread.codeWarning')}
              </ThemedText>
            </View>
          ) : (
            <View style={[styles.ferme, { borderTopColor: theme.backgroundElement }]}>
              <Ionicons name="lock-closed-outline" size={14} color={theme.textSecondary} />
              <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
                {t(`closed.${acces.motif ?? 'autre'}`)}
              </ThemedText>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>

      <MeetupSheet
        visible={proposer}
        conversationId={conversationId ?? ''}
        peutEcrire={acces.peutEcrire}
        onCloseAction={() => setProposer(false)}
        onProposeAction={() => {
          void relire();
          void rafraichir();
        }}
      />

      <MessageReportSheet
        visible={aSignaler !== null}
        conversationId={conversationId ?? ''}
        messageId={aSignaler?.id ?? ''}
        onCloseAction={() => setASignaler(null)}
      />
    </ThemedView>
  );
}


/**
 * CarteDuRendezVous — « où et quand », en tête du fil (D118 4A).
 *
 * Elle ne décide rien : `peutAccepter` et `attendUneReponse` disent qui
 * peut faire quoi (miroir de `canAcceptMeetup` côté serveur), et la porte
 * du numéro a QUATRE états dont aucun n'est un bouton mort — révélé,
 * ouvrable, trop tôt (on dit QUAND), sans ancre (on dit QUOI FAIRE).
 */
function CarteDuRendezVous({
  rdv,
  monRole,
  prenom,
  peutEcrire,
  occupe,
  numero,
  maintenantMs,
  tag,
  refus,
  onProposerAction,
  onAccepterAction,
  onOuvrirLeNumeroAction,
}: {
  rdv: RendezVous | null;
  monRole: 'SHIPPER' | 'CARRIER';
  prenom: string;
  peutEcrire: boolean;
  occupe: boolean;
  numero: FenetreDuNumero;
  maintenantMs: number;
  tag: string;
  refus: string | null;
  onProposerAction: () => void;
  onAccepterAction: (rdvId: string) => void;
  onOuvrirLeNumeroAction: () => void;
}) {
  const t = useTranslations('messaging');
  const theme = useTheme();

  /**
   * D173 — l'état de l'accordéon, et le résumé de son titre. Le statut est une
   * clé i18n et l'instant un nombre : *un nombre s'écrit dans la langue de
   * celui qui le lit* (D108), et c'est ici qu'on le formate.
   */
  const accordeon = etatDeLAccordeon(
    rdv === null ? null : { statut: rdv.statut, proposePar: rdv.proposePar, debutA: rdv.debutA },
    monRole,
    peutEcrire
  );
  const resumeDuTitre =
    accordeon.resume === null
      ? null
      : t('meetup.resumeComplet', {
          statut: t(cleDuResume(accordeon.resume.statut)),
          quand: new Date(accordeon.resume.debutMs).toLocaleString(tag, {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }),
        });

  const creneau =
    rdv === null
      ? ''
      : t('meetup.slot', {
          day: new Date(rdv.debutA).toLocaleDateString(tag, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }),
          from: new Date(rdv.debutA).toLocaleTimeString(tag, {
            hour: '2-digit',
            minute: '2-digit',
          }),
          to: new Date(rdv.finA).toLocaleTimeString(tag, {
            hour: '2-digit',
            minute: '2-digit',
          }),
        });

  const etat = etatDuNumero(numero, maintenantMs);

  return (
    <View style={[styles.carte, { borderBottomColor: theme.backgroundElement }]}>
      {/**
        * D173 — **LE BLOC ENTIER EST DANS UN ACCORDÉON**, pour que les messages
        * commencent en haut de l'écran. Il occupait le haut du fil en
        * permanence, y compris quand il n'y avait aucun rendez-vous et rien à
        * décider.
        *
        * **Replié SAUF quand on attend quelque chose du membre** : un accordéon
        * toujours replié cacherait une proposition à accepter, et le membre ne
        * saurait pas qu'on l'attend. La décision vit dans `rendez-vous.ts`
        * (`etatDeLAccordeon`), qui réutilise `peutAccepter` au lieu de
        * recomposer la condition.
        */}
      <Accordeon
        titre={t('meetup.title')}
        resume={resumeDuTitre}
        signale={accordeon.signale}
        deplieParDefaut={accordeon.deplieParDefaut}>
      {rdv === null ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('meetup.noneWhy')}
        </ThemedText>
      ) : (
        <>
          <ThemedText type="smallBold">
            {t(rdv.genre === 'PICKUP' ? 'meetup.pickup' : 'meetup.delivery')} · {creneau}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {rdv.lieu}
            {rdv.detail === null ? '' : ` — ${rdv.detail}`}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {rdv.statut === 'ACCEPTED'
              ? t('meetup.accepted')
              : attendUneReponse(rdv, monRole)
                ? t('meetup.waiting', { name: prenom })
                : t('meetup.toAccept')}
          </ThemedText>
        </>
      )}

      {refus !== null ? (
        <ThemedText type="small" style={{ color: theme.refus }}>
          {refus}
        </ThemedText>
      ) : null}

      <View style={styles.carteGestes}>
        {peutAccepter(rdv, monRole, peutEcrire) && rdv !== null ? (
          <Pressable
            onPress={() => onAccepterAction(rdv.id)}
            accessibilityRole="button"
            accessibilityState={{ busy: occupe }}
            style={[styles.geste, { backgroundColor: Brand.mango }]}>
            <ThemedText type="small" style={styles.gesteMangue}>
              {t('meetup.accept')}
            </ThemedText>
          </Pressable>
        ) : null}

        {peutEcrire ? (
          <Pressable
            onPress={onProposerAction}
            accessibilityRole="button"
            style={[styles.geste, styles.gesteBorde, { borderColor: theme.backgroundElement }]}>
            <ThemedText type="small">
              {rdv === null ? t('meetup.propose') : t('meetup.counter')}
            </ThemedText>
          </Pressable>
        ) : null}

        {/* La porte du numéro : jamais un bouton mort. */}
        {etat === 'revele' && numero.numero !== null ? (
          <Pressable
            onPress={() => void Linking.openURL(`tel:${numero.numero}`)}
            accessibilityRole="button"
            style={[styles.geste, styles.gesteBorde, { borderColor: theme.backgroundElement }]}>
            <Ionicons name="call-outline" size={13} color={theme.text} />
            <ThemedText type="small">{t('phone.call', { name: prenom })}</ThemedText>
          </Pressable>
        ) : etat === 'ouvrable' ? (
          <Pressable
            onPress={onOuvrirLeNumeroAction}
            accessibilityRole="button"
            accessibilityState={{ busy: occupe }}
            style={[styles.geste, styles.gesteBorde, { borderColor: theme.backgroundElement }]}>
            <Ionicons name="call-outline" size={13} color={theme.text} />
            <ThemedText type="small">{t('phone.reveal', { name: prenom })}</ThemedText>
          </Pressable>
        ) : null}
      </View>

      {/* Les deux états FERMÉS disent pourquoi, et ce qui les ouvrira. */}
      {etat === 'trop-tot' && numero.ouvreA !== null ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.petit}>
          {t('phone.opensAt', {
            when: `${new Date(numero.ouvreA).toLocaleDateString(tag, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })} ${new Date(numero.ouvreA).toLocaleTimeString(tag, {
              hour: '2-digit',
              minute: '2-digit',
            })}`,
          })}
        </ThemedText>
      ) : etat === 'sans-ancre' ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.petit}>
          {t('phone.needsMeetup')}
        </ThemedText>
      ) : null}
      </Accordeon>
    </View>
  );
}

type GroupeAffiche = { jour: string; libelle: string; messages: MessageDuFil[] };

/**
 * Le libellé d'une journée, dans la langue du lecteur (D108).
 *
 * « Aujourd'hui » et « Hier » valent mieux qu'une date : ce sont les deux
 * seuls jours où l'on compte en jours plutôt qu'en dates.
 */
function Bulle({
  message,
  monRole,
  tag,
  maintenant,
  marqueurs,
  onSignalerAction,
}: {
  message: MessageDuFil;
  monRole: 'SHIPPER' | 'CARRIER';
  tag: string;
  /** D188 — jusqu'où l'AUTRE a reçu et lu. L'état s'en déduit. */
  marqueurs: MarqueursDeLaContrepartie;
  /**
   * D173 — l'instant courant, **descendu de l'écran**. Une seule horloge pour
   * tout le fil : cinquante bulles avec leur propre `setInterval` se
   * réveilleraient à cinquante instants différents, chacune provoquant son
   * rendu (même raison que `useVersionDesFavoris`, D148 1A).
   */
  maintenant: number;
  onSignalerAction: () => void;
}) {
  const t = useTranslations('messaging');
  const theme = useTheme();
  const mienne = estDeMoi(message, monRole);

  // Un message SYSTEM ou MEETUP se lit au CENTRE, en petit : il n'est de
  // personne. Sa clé est CALCULÉE — une clé absente ferait lire son chemin
  // au membre, d'où la fiche qui les épingle dans les deux dictionnaires.
  if (message.genre !== 'TEXT')
    return (
      <ThemedText type="small" themeColor="textSecondary" style={styles.systeme}>
        {message.cleSysteme === null ? message.corps : t(`system.${message.cleSysteme}`)}
      </ThemedText>
    );

  /**
   * D173 — **L'HEURE EST RELATIVE, ET L'EXACTE RESTE ACCESSIBLE.** « 14:32 »
   * obligeait à faire la soustraction soi-même dans un fil où l'on répond en
   * quelques minutes, et ne disait même pas de quel JOUR il s'agissait sur un
   * fil de plusieurs jours.
   *
   * `maintenant` descend de l'écran : **une seule horloge pour tout le fil.**
   * Cinquante bulles avec leur propre `setInterval` se réveilleraient à
   * cinquante instants différents, chacune provoquant son rendu.
   */
  const heureDuMessage = new Date(message.creeA).toLocaleTimeString(tag, {
    hour: '2-digit',
    minute: '2-digit',
  });
  /** La date LONGUE, pour l'appui long seulement — l'affichage, lui, est relatif. */
  const dateDuMessage = new Date(message.creeA).toLocaleDateString(tag, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  /**
   * R56.4 — **la cascade est sortie dans `lib/fil.ts`.** Elle faisait sept lignes
   * de ternaires imbriqués ICI, et la bulle du fil DIRECT allait les recopier :
   * *une règle écrite dans le composant qui s'en sert ne protège qu'une page*
   * (D93). `instantRelatif` rend une décision, `libelleDeLInstant` la met en
   * phrase, et les deux bulles la traversent.
   */
  /**
   * ⛔ **R74 — L'HEURE EXACTE, EN PERMANENCE. Le relatif est RETIRÉ de la bulle.**
   *
   * D173 avait remplacé `14:32` par « il y a 5 min », et ce commentaire défendait
   * le choix : *« le relatif répond à la question qu'on se pose (c'est récent ?),
   * l'exacte à celle qu'on se pose rarement »*. **Le propriétaire a regardé
   * l'écran et a tranché autrement** : dans un fil, on lit une CHRONOLOGIE, pas
   * une fraîcheur — ce que font WhatsApp, iMessage, Signal et Telegram.
   *
   * *Un effet d'interface ne se raisonne pas, il se REGARDE* (D98). Le relatif
   * survit dans la LISTE des conversations, où l'on compare des fils entre eux,
   * c'est-à-dire là où sa question est réellement posée.
   */
  const heure = new Date(message.creeA).toLocaleTimeString(tag, {
    hour: '2-digit',
    minute: '2-digit',
  });

  /**
   * L'heure EXACTE, sur appui long. **Pas un second affichage permanent** : le
   * relatif répond à la question qu'on se pose (« c'est récent ? ») et l'exacte
   * à celle qu'on se pose rarement (« à quelle heure ? »). Les montrer toutes
   * les deux, c'est n'en privilégier aucune.
   *
   * `Alert` et non une infobulle maison : *un contrôle que le système fournit
   * est utilisé, pas redessiné* (D143).
   */
  /**
   * D188 — **L'ÉTAT DE REMISE, ET SEULEMENT SUR MA BULLE.** `etatDeRemise` rend
   * `null` sur la bulle de l'autre : un accusé y dirait « j'ai lu », ce qu'il
   * sait déjà.
   *
   * **Trois états sur cinq peuvent apparaître ici, et ce n'est pas un oubli.**
   * `en-cours` et `echec` sont des faits LOCAUX, et cet écran n'affiche aucune
   * bulle optimiste : le texte reste dans la saisie jusqu'à l'acceptation du
   * serveur (l'attente vit sur le bouton, le refus sous la saisie — D116 1C).
   * *Deux états qui s'affichent déjà au bon endroit n'ont pas à être répétés sur
   * une bulle fantôme.*
   */
  const etat = etatDeRemise({ creeA: message.creeA, deMoi: mienne }, marqueurs);

  const heureDeLEtat = (iso: string | null): string =>
    iso === null
      ? ''
      : new Date(iso).toLocaleTimeString(tag, { hour: '2-digit', minute: '2-digit' });

  /**
   * L'heure exacte, les accusés, **et le recours — sur le MÊME geste** (D206).
   *
   * D173 avait ouvert cette porte pour l'heure du message ; les faits de remise
   * s'y ajoutent. *Un geste, trois faits* — inventer un second appui pour un
   * troisième fait serait deux gestes à apprendre sur une même bulle.
   *
   * **D206 — ET LE SIGNALEMENT Y ENTRE, parce qu'il n'avait nulle part d'autre
   * où être.** Il vivait dans un drapeau de 12 pt posé SOUS la bulle, sans
   * libellé, avec une cible de 32 × 36 pt. C'était le balisage du site recopié
   * sans ce qui le fait marcher : là-bas le drapeau est DANS la rangée de la
   * bulle et n'apparaît qu'au survol (`opacity-60 group-hover:opacity-100`).
   * *Une affordance copiée sans son geste devient de la décoration* — et le
   * geste équivalent, sur un écran sans pointeur, est l'appui long.
   *
   * Le motif est celui du dépôt : `favorites.tsx` ouvre un `Alert` natif pour
   * « découvrir une action que rien d'autre ne rendrait visible ». Un geste, un
   * menu, et le drapeau disparaît du fil.
   */
  const ouvrirLeMenuDeLaBulle = () => {
    const lignes = [t('heure.exacte', { date: dateDuMessage, heure: heureDuMessage })];
    if (etat === 'distribue' || etat === 'lu') {
      lignes.push(t('accuses.distribueA', { heure: heureDeLEtat(marqueurs.distribueJusquA) }));
    }
    if (etat === 'lu') {
      lignes.push(t('accuses.luA', { heure: heureDeLEtat(marqueurs.luJusquA) }));
    }
    // Le recours ne vit QUE sur la bulle de l'autre — signaler son propre
    // message n'a pas de sens, et D117 bis interdit de désigner l'autre du
    // doigt sur sa propre bulle.
    const boutons = mienne
      ? [{ text: t('heure.fermer'), style: 'cancel' as const }]
      : [
          { text: t('heure.fermer'), style: 'cancel' as const },
          { text: t('report.action'), style: 'destructive' as const, onPress: onSignalerAction },
        ];
    Alert.alert(lignes[0], lignes.length > 1 ? lignes.slice(1).join('\n') : undefined, boutons);
  };

  return (
    <View style={styles.bulleRangee}>
      <Pressable
        onLongPress={ouvrirLeMenuDeLaBulle}
        // Le libellé accessible porte l'heure RELATIVE : c'est ce qu'un lecteur
        // d'écran doit entendre, comme ce qui est affiché.
        /**
         * **LE MOT, PAS SEULEMENT LA TEINTE.** Un indicateur qui ne se lit qu'à
         * sa couleur est déjà un défaut d'accessibilité — et le thème du mobile
         * n'a de toute façon aucune couleur sémantique à dépenser (D178 2b).
         */
        accessibilityLabel={
          etat === null
            ? `${message.corps} — ${heure}`
            : `${message.corps} — ${heure} — ${t(`accuses.etat.${etat}`)}`
        }
        accessibilityHint={t(mienne ? 'heure.indiceAppuiLong' : 'heure.indiceAppuiLongAutre')}
        /**
         * **UN APPUI LONG N'EST PAS ATTEIGNABLE À UN LECTEUR D'ÉCRAN** (D206).
         * VoiceOver et TalkBack n'émettent pas ce geste : ils proposent les
         * actions DÉCLARÉES. Sans cette ligne, supprimer le drapeau aurait
         * supprimé le recours pour ceux qui en ont le plus besoin — *une sortie
         * qui n'existe que sur un geste caché est un raccourci, pas une sortie*
         * (D103, transposée du clavier au doigt).
         */
        accessibilityActions={mienne ? undefined : [{ name: 'signaler', label: t('report.action') }]}
        onAccessibilityAction={(evenement) => {
          if (evenement.nativeEvent.actionName === 'signaler') onSignalerAction();
        }}
        style={[
          styles.bulle,
          mienne
            ? { backgroundColor: Brand.mango, alignSelf: 'flex-end' }
            : { backgroundColor: theme.backgroundElement, alignSelf: 'flex-start' },
        ]}>
        <ThemedText type="small" style={mienne ? styles.texteMien : undefined}>
          {message.corps}
        </ThemedText>
        <View style={styles.pied}>
          <ThemedText
            type="small"
            themeColor={mienne ? undefined : 'textSecondary'}
            style={[styles.heure, mienne ? styles.heureMienne : undefined]}>
            {heure}
          </ThemedText>
          {/* L'indicateur, À CÔTÉ de l'heure — jamais à sa place. */}
          {etat !== null ? <IndicateurDeRemise etat={etat} /> : null}
        </View>
      </Pressable>

      {/* D117 4A — on avertit l'AUTEUR, et lui seul. */}
      {avertirDesCoordonnees(message, monRole) ? (
        <View style={styles.avertissement}>
          <Ionicons name="eye-outline" size={12} color={theme.textSecondary} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.avertissementTexte}>
            {t('thread.contactWarning')}
          </ThemedText>
        </View>
      ) : null}

      {/* **LE DRAPEAU A QUITTÉ LE FIL (D206).** Le recours vit toujours sur la
          bulle de l'AUTRE — *un fil sans recours est un fil qu'on quitte* —
          mais il vit maintenant dans le menu de l'appui long, et dans l'action
          accessible déclarée au-dessus. Trois glyphes sans nom sous trois
          bulles ne le rendaient pas découvrable : ils le rendaient illisible. */}
    </View>
  );
}

/**
 * IndicateurDeRemise — trois états, et la couleur n'est jamais seule (D188)
 * ==========================================================================
 * **LE BRIEF DEMANDAIT « LA COULEUR D'ACCENT YAMBA » POUR « LU », ET C'EST
 * IMPOSSIBLE TEL QUEL** : ma bulle est déjà `Brand.mango` — mangue sur mangue
 * est invisible. On prend donc le **teal**, la seconde couleur de la charte, qui
 * se lit sur le mangue. Écart assumé, signalé au registre, et réversible en un
 * jeton.
 *
 * Les deux états non colorés emploient `Brand.encreSurMangue` : la mangue est
 * claire dans les DEUX apparences, donc l'encre qui s'y pose ne dépend pas du
 * thème — c'est pourquoi ce jeton existe (D178 2b).
 *
 * L'icône est nommée par son SENS (`coche`, `deux-coches`), jamais par un glyphe
 * d'Apple ou de Google — et `deux-coches` est une entrée NEUVE du catalogue :
 * `coche-double` y désignait un *sceau de vérification*, et « vérifié » n'est
 * pas « reçu ».
 *
 * `aria-hidden` par construction : le mot est déjà dans le libellé accessible de
 * la bulle, et l'annoncer deux fois le ferait entendre deux fois.
 */
function IndicateurDeRemise({ etat }: { etat: EtatDeRemise }) {
  if (etat === 'envoye') {
    return <Icone nom="coche" taille="petite" couleur={Brand.encreSurMangue} />;
  }
  if (etat === 'distribue') {
    return <Icone nom="deux-coches" taille="petite" couleur={Brand.encreSurMangue} />;
  }
  if (etat === 'lu') {
    return <Icone nom="deux-coches" taille="petite" couleur={Brand.teal} />;
  }
  /**
   * `en-cours` et `echec` ne peuvent pas survenir ici — cet écran n'affiche
   * aucune bulle optimiste. Le repli existe pour que l'union soit TOTALE : *une
   * branche manquante rendrait `undefined`, et React n'en dirait rien.*
   */
  return <Icone nom={etat === 'echec' ? 'alerte' : 'horloge'} taille="petite" couleur={Brand.encreSurMangue} />;
}

function EcranCourt({
  titre,
  action,
  onPressAction,
}: {
  titre: string;
  action: string;
  onPressAction: () => void;
}) {
  const theme = useTheme();
  return (
    <ThemedView style={styles.centreTout}>
      <ThemedText type="smallBold" style={styles.centreTexte}>
        {titre}
      </ThemedText>
      <Pressable
        onPress={onPressAction}
        accessibilityRole="button"
        style={[styles.reessayer, { borderColor: theme.backgroundElement }]}>
        <ThemedText type="small">{action}</ThemedText>
      </Pressable>
    </ThemedView>
  );
}

export default function ConversationScreen() {
  return (
    <IdentityGate destination="messages" onDismiss={() => revenir()}>
      <FilContent />
    </IdentityGate>
  );
}

/** D206 — les deux moitiés de la rangée pleine largeur, prises ensemble. */
const RANGEE_QUI_DEFILE = rangeeQuiDefile();

const styles = StyleSheet.create({
  plein: { flex: 1 },
  centreTout: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  enteteTexte: { flex: 1 },
  bandeau: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  bandeauTexte: { flex: 1 },
  filCorps: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  videCorps: { flexGrow: 1, justifyContent: 'center' },
  vide: { alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.four },
  centreTexte: { textAlign: 'center' },
  groupe: { gap: Spacing.two, marginBottom: Spacing.three },
  jour: { textAlign: 'center' },
  systeme: { textAlign: 'center' },
  bulleRangee: { gap: 2 },
  bulle: {
    maxWidth: '82%',
    borderRadius: 18,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: 2,
  },
  texteMien: { color: Brand.encreSurMangue },
  heure: { fontSize: 11, textAlign: 'right' },
  // L'heure et l'indicateur sur une rangée : l'icône est À CÔTÉ, pas dessous.
  pied: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: Spacing.one, marginTop: 2 },
  heureMienne: { color: avecOpacite(ENCRE_SUR_MANGUE, 0.7) },
  avertissement: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.one,
    alignSelf: 'flex-end',
    maxWidth: '82%',
  },
  avertissementTexte: { flex: 1, fontSize: 11 },
  saisieBloc: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
    gap: Spacing.two,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  reponsesRangee: { ...RANGEE_QUI_DEFILE.conteneur },
  reponses: { gap: Spacing.two, ...RANGEE_QUI_DEFILE.contenu },
  puce: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: 18,
    borderWidth: 1,
  },
  saisieRangee: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  saisie: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 18,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
    fontFamily: Font.regular,
    fontSize: 15,
  },
  envoyer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sousSaisie: { fontSize: 11 },
  ferme: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  carte: {
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  carteTitre: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  carteGestes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  geste: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: 20,
  },
  gesteBorde: { borderWidth: 1 },
  gesteMangue: { color: Brand.encreSurMangue, fontFamily: Font.semibold },
  petit: { fontSize: 11 },
  reessayer: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    borderRadius: 12,
    borderWidth: 1,
  },
});
