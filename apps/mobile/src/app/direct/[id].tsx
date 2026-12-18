/**
 * direct/[id].tsx — le fil DIRECT (R56.4, D338 ⑤).
 * =================================================
 * Les EFFETS seulement : les règles vivent dans `lib/fil-direct.ts` et dans
 * `lib/fil.ts` (ce qui est commun aux deux espèces de fil), jouables par le
 * harnais (A223). Cet écran lit, sonde, envoie — **il ne décide rien.**
 *
 * ── POURQUOI UN ÉCRAN À PART, ET NON UN `if` DANS `conversation/[id].tsx` ───
 * Ce voisin fait **1 173 lignes** et porte quatre gardes du DEAL : le
 * rendez-vous, le téléphone révélé 2 h avant la remise, la fenêtre d'écriture de
 * quatorze jours, les accusés de remise. Un fil direct n'en a aucune. Les loger
 * dans le même composant obligerait **chaque bloc à commencer par demander « y
 * a-t-il un deal ? »** — *une garde qui doit demander si elle s'applique est une
 * garde qu'on oubliera d'appliquer* (D338 1B), ici transposée du modèle à l'écran.
 *
 * ── CE QUI EST PARTAGÉ MALGRÉ TOUT, ET POURQUOI ─────────────────────────────
 * La **langue visuelle** : même bulle, même mangue pour soi, même bandeau, même
 * groupe de jour, même heure RELATIVE (D173) avec l'exacte à l'appui long.
 * *Deux messageries qui ne se ressemblent pas sont deux messageries* — et la
 * liste, elle, est bel et bien UNE (voir l'onglet `messages`).
 *
 * Et les RÈGLES communes sont importées, jamais recopiées : `MESSAGE_MAX`,
 * `corpsAEnvoyer`, `groupesParJour`, `libelleDuJour`, `RYTHME_DU_FIL_MS`.
 * *Deux bornes de longueur de message dans un même produit, c'est une de trop.*
 *
 * ── CE QU'IL N'AFFICHE PAS, ET C'EST ÉCRIT PLUTÔT QU'OUBLIÉ ─────────────────
 *  · **le code de livraison** : son refus compare les groupes de six chiffres au
 *    hash DU DEAL, et il n'y a pas de deal. *Un avertissement sans objet apprend
 *    à ignorer les avertissements* ;
 *  · **les accusés de remise** : `counterpartLastReadAt` est bien servi et bien
 *    projeté (`luParLAutreJusquA`), mais `@packages/accuses-de-lecture/etats`
 *    décide entre TROIS états à partir de DEUX marqueurs. Lui en donner un seul
 *    le ferait répondre « distribué » jamais. Le site ne les affiche pas non
 *    plus : *entre afficher un indicateur à moitié juste et n'en afficher aucun,
 *    on n'en affiche aucun* — et le champ reste projeté, parce qu'*un champ
 *    qu'on ne lit pas n'est pas un champ inutile : c'est une question qu'on ne
 *    peut pas encore poser.*
 */
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { IdentityGate } from '@/components/identity-gate';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { useHorloge } from '@/hooks/use-horloge';
import { useTheme } from '@/hooks/use-theme';
import { useTopInset } from '@/hooks/use-top-inset';
import { ApiError } from '@/lib/api/client';
import {
  ecrireDansLeFilDirect,
  leFilDirect,
  marquerLuLeFilDirect,
} from '@/lib/api/fil-direct.api';
import { useActivite } from '@/lib/activite-context';
import {
  MESSAGE_MAX,
  RYTHME_DU_FIL_MS,
  SEUIL_DU_COMPTEUR,
  corpsAEnvoyer,
  groupesParJour,
  libelleDeLInstant,
  libelleDuJour,
  manquesDuMessage,
  type AccesAuFil,
} from '@/lib/fil';
import {
  avertirDesCoordonnees,
  estDeMoi,
  filDirectDeLApi,
  type FilDirectComplet,
  type MessageDirect,
} from '@/lib/fil-direct';
import { refusDOuvertureDuFil } from '@/lib/messagerie/refus-du-fil-direct';
import { intlTagFor } from '@/lib/number-format';
import { revenir } from '@/lib/revenir';

type GroupeAffiche = { jour: string; messages: MessageDirect[]; libelle: string };

function FilDirectContent() {
  const { id: filId } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('messaging');
  const theme = useTheme();
  const topInset = useTopInset();
  const tag = intlTagFor(useLocale());
  /** D173 — **UNE** horloge pour tout le fil, descendue aux bulles. */
  const maintenant = useHorloge();
  const { rafraichir } = useActivite();

  const [fil, setFil] = useState<FilDirectComplet | null>(null);
  const [enEchec, setEnEchec] = useState(false);
  const [corps, setCorps] = useState('');
  const [envoiEnCours, setEnvoi] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);

  const liste = useRef<FlatList<GroupeAffiche> | null>(null);
  const dernierVu = useRef<string | null>(null);

  const relire = useCallback(async () => {
    if (filId === undefined) return;
    try {
      const lu = filDirectDeLApi(await leFilDirect(filId));
      setFil(lu);
      setEnEchec(lu === null);
    } catch {
      // Une lecture qui échoue le DIT : sans cela, l'écran resterait un
      // squelette perpétuel — le défaut corrigé deux fois sur le site.
      setEnEchec(true);
    }
  }, [filId]);

  /* Le sondage : pendant qu'on REGARDE, et pas en arrière-plan (D117 7A).
     `useFocusEffect` couvre la navigation, `AppState` le passage en
     arrière-plan — les deux sont nécessaires, parce qu'une app réduite garde
     ses écrans montés et continuerait à sonder dans la poche. */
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

  /* Marquer lu : à l'ouverture, puis à chaque NOUVEAU dernier message — et
     jamais à chaque sondage. Un échec ne se dit pas : le pire qu'il arrive est
     une pastille qui reste une minute de trop. */
  const dernierId = fil?.messages[fil.messages.length - 1]?.id ?? null;
  useEffect(() => {
    if (filId === undefined || fil === null) return;
    if (dernierVu.current === dernierId) return;
    dernierVu.current = dernierId;
    void marquerLuLeFilDirect(filId)
      .then(() => rafraichir())
      .catch(() => undefined);
  }, [filId, fil, dernierId, rafraichir]);

  /**
   * L'accès, à la FORME que les règles partagées attendent.
   *
   * ⚠️ Un fil direct n'a qu'un seul droit (`peutEcrire`) : ni motif de
   * fermeture, ni date de fin. On ne lui en invente pas — on compose l'objet
   * que `manquesDuMessage` sait lire, et les champs sans objet restent `null`.
   * *Servir des champs toujours nuls « pour l'uniformité » est un défaut quand
   * c'est un CONTRAT ; c'est une adaptation quand c'est un argument local.*
   */
  const acces: AccesAuFil = {
    peutLire: true,
    peutEcrire: fil?.fil.peutEcrire === true,
    motif: null,
    fermetureA: null,
  };

  const manques = manquesDuMessage({ corps, acces, envoiEnCours });

  const envoyer = useCallback(async () => {
    if (filId === undefined) return;
    const aEnvoyer = corpsAEnvoyer({ corps, acces, envoiEnCours });
    if (aEnvoyer === null) return;
    setEnvoi(true);
    setRefus(null);
    try {
      await ecrireDansLeFilDirect(filId, aEnvoyer);
      // Le texte ne quitte la saisie qu'une fois PARTI.
      setCorps('');
      await relire();
      void rafraichir();
    } catch (e) {
      /**
       * ⚠️ **LA MÊME TABLE QUE L'OUVERTURE, ET ELLE RESTE NEUTRE.** `BLOCKED` y
       * tombe sur la même phrase que `SELF_TARGET` : le serveur ne dit jamais
       * qui a bloqué qui (SIG-04), et une interface bavarde annulerait sa mesure
       * depuis le front. Le texte RESTE dans la saisie — le perdre ferait tout
       * retaper (D116 1C).
       */
      setRefus(t(`direct.refus.${refusDOuvertureDuFil(e instanceof ApiError ? e.code : null)}`));
    } finally {
      setEnvoi(false);
    }
  }, [filId, corps, acces, envoiEnCours, relire, rafraichir, t]);

  if (enEchec)
    return (
      <ThemedView style={styles.centreTout}>
        <ThemedText type="smallBold" style={styles.centreTexte}>
          {t('direct.loadError')}
        </ThemedText>
        <Pressable
          onPress={() => revenir()}
          accessibilityRole="button"
          style={[styles.reessayer, { borderColor: theme.backgroundElement }]}>
          <ThemedText type="small">{t('thread.back')}</ThemedText>
        </Pressable>
      </ThemedView>
    );

  if (fil === null)
    return (
      <ThemedView style={styles.centreTout}>
        <ActivityIndicator color={theme.textSecondary} />
      </ThemedView>
    );

  const interlocuteurId = fil.fil.interlocuteur.id;
  const groupes: GroupeAffiche[] = groupesParJour(fil.messages).map((groupe) => ({
    ...groupe,
    libelle: libelleDuJour(groupe.jour, tag, t, Date.now()),
  }));
  const restants = MESSAGE_MAX - corps.length;
  const premierManque = manques.find((m) => m.quoi !== 'ferme' && m.quoi !== 'vide');

  return (
    <ThemedView style={styles.plein}>
      <SafeAreaView style={styles.plein} edges={['left', 'right', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.plein}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {/* ── Le bandeau : qui, et ce que ce fil EST ───────────── */}
          <View
            style={[
              styles.entete,
              { borderBottomColor: theme.backgroundElement, paddingTop: topInset + Spacing.two },
            ]}>
            <BackButton label={t('thread.back')} />
            <View style={styles.enteteTexte}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {fil.fil.interlocuteur.prenom}
              </ThemedText>
              {/* À la place du corridor : dire ce que ce fil EST, puisqu'il n'a
                  pas de trajet. *Une ligne vide se lit comme une donnée
                  manquante.* */}
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {t('direct.subtitle')}
              </ThemedText>
            </View>
          </View>

          <FlatList
            ref={liste}
            data={groupes}
            keyExtractor={(groupe, index) => `${groupe.jour}-${index}`}
            contentContainerStyle={groupes.length === 0 ? styles.videCorps : styles.filCorps}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => liste.current?.scrollToEnd({ animated: false })}
            renderItem={({ item }) => (
              <View style={styles.groupe}>
                {/* **D173 — L'HEURE SEULE NE SUFFIT QUE SI LE JOUR EST DIT
                    AILLEURS.** `23:23` sans sa date est une information FAUSSE
                    dès que le fil dépasse minuit, pas une information
                    incomplète : le site l'a payé le jour même de R56.3, en
                    écrivant cette vue-ci à côté de celle du deal. */}
                {item.libelle.length > 0 ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.jour}>
                    {item.libelle}
                  </ThemedText>
                ) : null}
                {item.messages.map((message) => (
                  <Bulle
                    key={message.id}
                    message={message}
                    interlocuteurId={interlocuteurId}
                    tag={tag}
                    maintenant={maintenant}
                  />
                ))}
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.vide}>
                <ThemedText type="smallBold" style={styles.centreTexte}>
                  {t('direct.empty')}
                </ThemedText>
              </View>
            }
          />

          {/* ── La saisie, ou la raison de son absence ───────────── */}
          {acces.peutEcrire ? (
            <View style={[styles.saisieBloc, { borderTopColor: theme.backgroundElement }]}>
              {refus !== null ? (
                <ThemedText type="small" style={{ color: theme.refus }}>
                  {refus}
                </ThemedText>
              ) : null}

              <View style={styles.saisieRangee}>
                <TextInput
                  value={corps}
                  onChangeText={(texte) => setCorps(texte.slice(0, MESSAGE_MAX))}
                  placeholder={t('direct.placeholder', { firstName: fil.fil.interlocuteur.prenom })}
                  placeholderTextColor={theme.textSecondary}
                  multiline
                  style={[
                    styles.saisie,
                    { backgroundColor: theme.backgroundElement, color: theme.text },
                  ]}
                />
                <Pressable
                  onPress={() => void envoyer()}
                  accessibilityRole="button"
                  accessibilityLabel={t('thread.sendAccessibility')}
                  accessibilityState={{ busy: envoiEnCours }}
                  style={[
                    styles.envoyer,
                    {
                      backgroundColor:
                        manques.length === 0 ? Brand.mango : theme.backgroundElement,
                    },
                  ]}>
                  {envoiEnCours ? (
                    <ActivityIndicator size="small" color={theme.textSecondary} />
                  ) : (
                    <Ionicons
                      name="arrow-up"
                      size={18}
                      color={manques.length === 0 ? Brand.encreSurMangue : theme.textSecondary}
                    />
                  )}
                </Pressable>
              </View>

              {/* Le bouton ne reste jamais muet : il dit ce qui le retient
                  (A209), et le compteur n'apparaît qu'à l'approche. */}
              {premierManque?.quoi === 'trop-long' ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.sousSaisie}>
                  {t('missing.tropLong', { count: premierManque.dePlus })}
                </ThemedText>
              ) : premierManque?.quoi === 'envoi' ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.sousSaisie}>
                  {t('missing.envoi')}
                </ThemedText>
              ) : restants <= SEUIL_DU_COMPTEUR ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.sousSaisie}>
                  {t('thread.remaining', { count: restants })}
                </ThemedText>
              ) : null}
            </View>
          ) : (
            /* `peutEcrire` est FAUX quand un blocage existe (dans un sens OU
               dans l'autre, BLO-01) ou quand le compte d'en face est effacé. La
               phrase ne nomme ni l'un ni l'autre — c'est la même neutralité que
               le refus du serveur. */
            <View style={[styles.ferme, { borderTopColor: theme.backgroundElement }]}>
              <Ionicons name="lock-closed-outline" size={14} color={theme.textSecondary} />
              <ThemedText type="small" themeColor="textSecondary" style={styles.centreTexte}>
                {t('direct.readOnly')}
              </ThemedText>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

function Bulle({
  message,
  interlocuteurId,
  tag,
  maintenant,
}: {
  message: MessageDirect;
  interlocuteurId: string;
  tag: string;
  maintenant: number;
}) {
  const t = useTranslations('messaging');
  const theme = useTheme();
  const mienne = estDeMoi(message, interlocuteurId);

  /**
   * D173 — **l'heure est RELATIVE, et l'exacte reste atteignable** (appui long).
   *
   * La mise en phrase vient de `lib/fil.ts` : elle vivait dans la bulle du fil
   * de deal, en sept lignes de ternaires, et R56.4 l'en a sortie **avant** que
   * cette bulle-ci ne la recopie. *On sort une règle avant de la dupliquer, pas
   * après* — le site a appris l'inverse à ses dépens le jour même de R56.3.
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
  const heureDuMessage = new Date(message.creeA).toLocaleTimeString(tag, {
    hour: '2-digit',
    minute: '2-digit',
  });
  const dateDuMessage = new Date(message.creeA).toLocaleDateString(tag, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <View style={styles.bulleRangee}>
      <Pressable
        onLongPress={() =>
          Alert.alert(t('heure.exacte', { date: dateDuMessage, heure: heureDuMessage }), undefined, [
            { text: t('heure.fermer'), style: 'cancel' },
          ])
        }
        accessibilityLabel={`${message.corps} — ${heure}`}
        accessibilityHint={t(mienne ? 'heure.indiceAppuiLong' : 'heure.indiceAppuiLongAutre')}
        style={[
          styles.bulle,
          mienne
            ? { backgroundColor: Brand.mango, alignSelf: 'flex-end' }
            : { backgroundColor: theme.backgroundElement, alignSelf: 'flex-start' },
        ]}>
        <ThemedText type="small" style={mienne ? styles.texteMien : undefined}>
          {message.corps}
        </ThemedText>
        <ThemedText
          type="small"
          themeColor={mienne ? undefined : 'textSecondary'}
          style={[styles.heure, mienne ? styles.heureMienne : undefined]}>
          {heure}
        </ThemedText>
      </Pressable>

      {/* D117 4A, réemployé — on avertit l'AUTEUR, et lui seul : une mention sur
          la bulle de l'autre le désignerait du doigt sur la foi d'une expression
          régulière qui ne distingue pas un numéro de vol d'un téléphone.

          ⚠️ **Et c'est l'écart ASSUMÉ de D338 1A** : la décision range le
          signalement des coordonnées parmi les gardes « attachées à la
          transaction ». Le fil direct l'applique quand même, parce qu'il est le
          vecteur de désintermédiation le plus direct du produit — *réemployer
          une règle écrite n'est pas inventer une architecture.* */}
      {avertirDesCoordonnees(message, interlocuteurId) ? (
        <View style={styles.avertissement}>
          <Ionicons name="eye-outline" size={12} color={theme.textSecondary} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.avertissementTexte}>
            {t('thread.contactWarning')}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

export default function FilDirectScreen() {
  /**
   * D104 — **la sortie est la responsabilité de la PORTE**, parce que c'est elle
   * qui remplace l'écran : un visiteur déconnecté ne voit jamais le bandeau,
   * donc jamais son bouton de retour.
   */
  return (
    <IdentityGate destination="messages" onDismiss={() => revenir()}>
      <FilDirectContent />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  plein: { flex: 1 },
  centreTout: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  centreTexte: { textAlign: 'center' },
  reessayer: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    borderRadius: 12,
    borderWidth: 1,
  },
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  enteteTexte: { flex: 1, gap: 2 },
  filCorps: {
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    gap: Spacing.three,
  },
  videCorps: { flexGrow: 1, justifyContent: 'center' },
  vide: { alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.four },
  groupe: { gap: Spacing.two },
  jour: { textAlign: 'center' },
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
  heureMienne: { color: Brand.encreSurMangue, opacity: 0.8 },
  avertissement: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    alignSelf: 'flex-end',
    gap: Spacing.one,
    maxWidth: '82%',
  },
  avertissementTexte: { flexShrink: 1 },
  saisieBloc: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  saisieRangee: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  saisie: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  envoyer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sousSaisie: { textAlign: 'right' },
  ferme: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
