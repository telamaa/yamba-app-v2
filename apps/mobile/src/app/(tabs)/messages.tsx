/**
 * messages.tsx — la liste des conversations (D117).
 * ===================================================
 * Cet onglet était une coquille qui le disait elle-même (« Les conversations
 * arrivent dans un prochain lot »). Elle n'attendait pourtant pas une
 * requête : l'app recevait DÉJÀ la liste entière à chaque rafraîchissement
 * de l'activité et n'en lisait que `totalUnread` (D117 0A).
 *
 * LA LISTE VIENT DU CONTEXTE, pas d'une lecture à elle. C'est la doctrine
 * de D114 : une seule lecture, une seule vérité — un badge ne peut pas
 * annoncer autre chose que l'écran vers lequel il mène. Cet écran ajoute
 * seulement un SONDAGE pendant qu'on le regarde (D117 7A), et il s'arrête
 * dès qu'on le quitte : un sondage à 20 s dans la poche est une facture de
 * batterie, pas une fonctionnalité.
 *
 * La pastille Profil est présente ICI AUSSI : depuis A210 elle est le SEUL
 * accès au compte, elle doit donc exister sur les QUATRE destinations.
 *
 * ── R56.4 — UNE SEULE LISTE, FAITE DE DEUX SOURCES (D338 ⑤) ─────────────────
 * Les fils de DEAL et les fils DIRECTS sont deux objets, deux routes, deux
 * projections — et **une seule boîte de réception**. Les empiler en deux blocs
 * aurait donné *deux langages visuels pour une seule boîte* : on chercherait un
 * nom dans l'une puis dans l'autre, et « le plus récent en haut » ne voudrait
 * plus rien dire à l'échelle de l'écran.
 *
 * L'ORDRE vient d'un module PUR partagé à l'octet avec le site
 * (`fusionnerLesFils`), parce que c'est la seule forme qu'une fiche peut jouer.
 * Et la SÉLECTION est **discriminée** (`{ genre }`) : un identifiant nu ne dirait
 * plus à quoi il appartient, et il faudrait le chercher dans les deux listes
 * pour le savoir — *deux significations sous un même nom, jamais* (D185).
 *
 * ── CE QUI DISTINGUE LES DEUX RANGÉES, ET CE QUI NE LES DISTINGUE PAS ───────
 * La rangée d'un deal porte son corridor (`Paris → Brazzaville`) ; celle d'un
 * fil direct porte une mention discrète (« Discussion »). **Ni couleur, ni icône
 * de genre** : la différence est dans ce qu'il y a À DIRE, pas dans une
 * décoration — *une pastille de plus est une chose de plus à apprendre.*
 */
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import { IdentityGate } from '@/components/identity-gate';
import { HeaderActions } from '@/components/header-actions';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { useActivite } from '@/lib/activite-context';
import {
  RYTHME_DE_LA_LISTE_MS,
  conversationsLisibles,
  type ConversationDeLaListe,
} from '@/lib/fil';
import type { FilDirectDeLaListe } from '@/lib/fil-direct';
import { dealPourLaListe, directPourLaListe } from '@/lib/messagerie/pour-la-liste';
import {
  clefDeSelection,
  fusionnerLesFils,
  type FilSelectionne,
  type RangeeDeFil,
} from '@/lib/messagerie/selection-de-fil';
import { signalerLaRemise } from '@/lib/accuses-en-attente';
import { signalerLesAccuses } from '@/lib/api/messages.api';
import { intlTagFor } from '@/lib/number-format';

function MessagesContent() {
  const t = useTranslations('messaging');
  const theme = useTheme();
  const tag = intlTagFor(useLocale());
  const { conversations, conversationsEnEchec, filsDirects, filsDirectsEnEchec, pret, rafraichir } =
    useActivite();

  // Le sondage ne vit que pendant qu'on REGARDE l'écran (D117 7A).
  useFocusEffect(
    useCallback(() => {
      void rafraichir();
      const minuterie = setInterval(() => void rafraichir(), RYTHME_DE_LA_LISTE_MS);
      return () => clearInterval(minuterie);
    }, [rafraichir])
  );

  const fils = conversationsLisibles(conversations);

  /**
   * D188 — **LA REMISE SE SIGNALE SUR LE BATTEMENT QUI EXISTE DÉJÀ.**
   *
   * La réponse de la liste porte, par fil, le dernier message et son auteur :
   * « mon appareil a vu que ces messages existent » est donc déductible **sans
   * une requête de plus**. *Ajouter un sondage pour savoir ce qu'un sondage
   * existant dit déjà serait une facture de batterie pour rien* (D117 7A).
   *
   * Le geste est muet et n'affiche rien : un accusé que J'ENVOIE ne change pas
   * mon écran, il change celui de l'autre. `signalerLaRemise` ne poste que la
   * différence, avale ses échecs et ne met à jour sa mémoire qu'au succès.
   */
  useEffect(() => {
    if (!pret) return;
    void signalerLaRemise(
      fils.map((fil) => ({
        id: fil.id,
        dernierMessage:
          fil.dernierMessage === null
            ? null
            : {
                creeA: fil.dernierMessage.creeA,
                // `SYSTEM` n'est pas moi, et une annonce du système se « remet »
                // comme un message : c'est bien une chose que mon appareil a vue.
                deMoi: fil.dernierMessage.roleAuteur === fil.monRole,
              },
        vivant: fil.acces.peutEcrire,
      })),
      signalerLesAccuses
    );
  }, [fils, pret]);

  /**
   * **LES DEUX SOURCES EN UNE, TRIÉES PAR ACTIVITÉ** (R56.4, D338 ⑤).
   *
   * Le tri vit dans `fusionnerLesFils`, module pur partagé À L'OCTET avec le
   * site. Il est **stable** à activité égale, et c'est une exigence et non un
   * détail : sans cela, le sondage de 20 s réordonnerait la liste sous le doigt
   * sans qu'aucune donnée n'ait bougé.
   */
  const rangees = useMemo(
    () => fusionnerLesFils(fils.map(dealPourLaListe), filsDirects.map(directPourLaListe)),
    [fils, filsDirects]
  );

  /**
   * De quoi peindre chaque rangée. **Deux index plutôt qu'un `find` par rangée** :
   * une boîte de réception se lit en entier à chaque rendu, et deux balayages
   * imbriqués coûteraient le carré du nombre de fils pour rien.
   */
  const parDeal = useMemo(() => new Map(fils.map((fil) => [fil.bookingId, fil])), [fils]);
  const parDirect = useMemo(
    () => new Map(filsDirects.map((fil) => [fil.id, fil])),
    [filsDirects]
  );

  /**
   * ⚠️ **LA SÉLECTION DIT SON GENRE, ET C'EST LUI QUI CHOISIT LA ROUTE.**
   *
   * D124 pour les deals — on ouvre par le DEAL, parce qu'un fil peut exister sans
   * ligne en base (il se matérialise à l'ouverture) et que son identifiant de
   * conversation est donc parfois `null`. Un fil DIRECT, lui, n'existe que parce
   * qu'on l'a ouvert : son `id` est toujours une adresse.
   *
   * *Deux significations sous un même nom, jamais* (D185) — TypeScript rend
   * l'oubli impossible : on ne peut pas lire `.threadId` sans avoir prouvé le
   * genre.
   */
  const ouvrir = useCallback((selection: FilSelectionne) => {
    if (selection.genre === 'deal') {
      router.push({ pathname: '/conversation/[id]', params: { id: selection.bookingId } });
      return;
    }
    router.push({ pathname: '/direct/[id]', params: { id: selection.threadId } });
  }, []);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.titleRow}>
          <ThemedText type="title" style={styles.title}>
            {t('list.title')}
          </ThemedText>
          <HeaderActions />
        </View>

        <FlatList
          data={rangees}
          keyExtractor={(rangee) => rangee.clef}
          contentContainerStyle={rangees.length === 0 ? styles.videCorps : styles.listeCorps}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => <Rangee rangee={item} parDeal={parDeal} parDirect={parDirect} tag={tag} onPressAction={ouvrir} />}
          ListEmptyComponent={
            // Une absence et une PANNE ne se disent pas avec la même phrase.
            // Sans cette distinction, un réseau coupé annoncerait « aucune
            // conversation » — le mensonge que le site a payé deux fois.
            //
            // ⚠️ **UNE SEULE des deux lectures en échec SUFFIT à le dire** : si
            // les fils directs ne se lisent pas, annoncer « aucune conversation »
            // parce que les fils de deal, eux, sont vides serait exactement le
            // même mensonge, avec une moitié de vérité en plus.
            conversationsEnEchec || filsDirectsEnEchec ? (
              <View style={styles.vide}>
                <ThemedText type="smallBold" style={styles.centre}>
                  {t('list.loadError')}
                </ThemedText>
                <Pressable
                  onPress={() => void rafraichir()}
                  accessibilityRole="button"
                  style={[styles.reessayer, { borderColor: theme.backgroundElement }]}>
                  <ThemedText type="small">{t('list.retry')}</ThemedText>
                </Pressable>
              </View>
            ) : pret ? (
              <View style={styles.vide}>
                <ThemedText type="smallBold" style={styles.centre}>
                  {t('list.empty')}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={styles.centre}>
                  {t('list.emptyWhy')}
                </ThemedText>
              </View>
            ) : undefined
          }
        />
      </SafeAreaView>
    </ThemedView>
  );
}

/**
 * Une rangée, et le GENRE décide de ce qu'elle peint.
 *
 * Elle ne contient aucune règle : l'ordre et le genre viennent du module pur, et
 * les deux index lui donnent de quoi peindre. *Un écran qui retrouve lui-même à
 * quelle liste appartient un identifiant finit par répondre « à aucune » pendant
 * qu'une des deux charge* — c'est pour cela que le genre voyage AVEC
 * l'identifiant.
 */
function Rangee({
  rangee,
  parDeal,
  parDirect,
  tag,
  onPressAction,
}: {
  rangee: RangeeDeFil;
  parDeal: Map<string, ConversationDeLaListe>;
  parDirect: Map<string, FilDirectDeLaListe>;
  tag: string;
  onPressAction: (selection: FilSelectionne) => void;
}) {
  // Extrait dans une const : TypeScript ne rétrécit pas une union lue à travers
  // une propriété d'objet, et c'est ce rétrécissement qui rend l'oubli du genre
  // impossible.
  const selection = rangee.selection;

  if (selection.genre === 'deal') {
    const fil = parDeal.get(selection.bookingId);
    // Une rangée dont la source a disparu entre deux sondages ne se peint pas :
    // *mieux vaut une rangée de moins qu'une rangée vide.*
    if (fil === undefined) return null;
    return (
      <LigneDeConversation fil={fil} tag={tag} onPressAction={() => onPressAction(selection)} />
    );
  }

  const fil = parDirect.get(selection.threadId);
  if (fil === undefined) return null;
  return (
    <LigneDeFilDirect fil={fil} tag={tag} onPressAction={() => onPressAction(selection)} />
  );
}

function LigneDeConversation({
  fil,
  tag,
  onPressAction,
}: {
  fil: ConversationDeLaListe;
  tag: string;
  onPressAction: () => void;
}) {
  const t = useTranslations('messaging');
  const theme = useTheme();
  const nonLus = fil.nonLus > 0;

  // Le dernier message, préfixé « Toi : » quand c'est moi qui ai parlé —
  // sinon deux lignes voisines se lisent comme deux interlocuteurs.
  const apercu =
    fil.dernierMessage === null
      ? ''
      : fil.dernierMessage.roleAuteur === fil.monRole
        ? t('list.you', { body: fil.dernierMessage.corps })
        : fil.dernierMessage.corps;

  const heure =
    fil.dernierMessage === null
      ? ''
      : new Date(fil.dernierMessage.creeA).toLocaleDateString(tag, {
          day: 'numeric',
          month: 'short',
        });

  return (
    <Pressable
      onPress={onPressAction}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.ligne,
        { borderBottomColor: theme.backgroundElement },
        pressed && { backgroundColor: theme.backgroundElement },
      ]}>
      <View style={[styles.pastille, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold">
          {fil.interlocuteur.prenom.slice(0, 1).toUpperCase()}
        </ThemedText>
      </View>

      <View style={styles.ligneCorps}>
        <View style={styles.ligneHaut}>
          <ThemedText type="smallBold" numberOfLines={1} style={styles.nom}>
            {fil.interlocuteur.prenom}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {heure}
          </ThemedText>
        </View>

        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {fil.corridor.depart} → {fil.corridor.arrivee}
        </ThemedText>

        <View style={styles.ligneBas}>
          <ThemedText
            type="small"
            themeColor={nonLus ? 'text' : 'textSecondary'}
            numberOfLines={1}
            style={[styles.apercu, nonLus && styles.apercuNonLu]}>
            {apercu}
          </ThemedText>
          {nonLus ? (
            <View style={[styles.compteur, { backgroundColor: Brand.mango }]}>
              <ThemedText type="small" style={styles.compteurTexte}>
                {fil.nonLus.toLocaleString(tag)}
              </ThemedText>
            </View>
          ) : null}
          {/* Une conversation close se DIT dans la liste : on sait avant
              d'entrer qu'on ne pourra pas répondre. */}
          {!fil.acces.peutEcrire ? (
            <Ionicons name="lock-closed" size={11} color={theme.textSecondary} />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/**
 * La rangée d'un fil DIRECT — la même, à une ligne près.
 *
 * ── CE QU'ELLE NE PORTE PAS, ET C'EST TOUT D338 1A ──────────────────────────
 * Pas de corridor : il n'y a pas de trajet. Pas de cadenas de fin de fenêtre :
 * la fermeture de quatorze jours est une règle du deal. Pas d'accusé de remise :
 * il n'y a rien à remettre. *Peindre des cases toujours vides « pour
 * l'uniformité » apprendrait à les ignorer sur les rangées où elles comptent.*
 *
 * ── ET CE QU'ELLE PORTE À LA PLACE DU CORRIDOR ──────────────────────────────
 * Une mention discrète qui dit ce que ce fil EST (« Discussion »). *Une ligne
 * vide se lit comme une donnée manquante* — et l'aligner sur la rangée voisine
 * est ce qui fait que les deux espèces se lisent comme UNE boîte de réception.
 *
 * Le cadenas, lui, reste : `peutEcrire` est faux quand un blocage existe (dans
 * un sens OU dans l'autre, BLO-01) ou quand le compte d'en face est effacé — et
 * *on sait avant d'entrer qu'on ne pourra pas répondre.* La phrase ne nomme
 * personne, c'est la neutralité du serveur (SIG-04).
 */
function LigneDeFilDirect({
  fil,
  tag,
  onPressAction,
}: {
  fil: FilDirectDeLaListe;
  tag: string;
  onPressAction: () => void;
}) {
  const t = useTranslations('messaging');
  const theme = useTheme();
  const nonLus = fil.nonLus > 0;

  /**
   * ⚠️ **« Toi : » se décide sur l'AUTEUR, pas sur un rôle.** Un fil direct n'a
   * pas de `monRole` : c'est l'identifiant de l'interlocuteur qui dit laquelle
   * des deux personnes a parlé — même règle que `estDeMoi` dans `fil-direct.ts`,
   * et le site emploie exactement la même.
   */
  const apercu =
    fil.dernierMessage === null
      ? ''
      : fil.dernierMessage.auteurId !== fil.interlocuteur.id
        ? t('list.you', { body: fil.dernierMessage.corps })
        : fil.dernierMessage.corps;

  const heure =
    fil.dernierMessage === null
      ? ''
      : new Date(fil.dernierMessage.creeA).toLocaleDateString(tag, {
          day: 'numeric',
          month: 'short',
        });

  return (
    <Pressable
      onPress={onPressAction}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.ligne,
        { borderBottomColor: theme.backgroundElement },
        pressed && { backgroundColor: theme.backgroundElement },
      ]}>
      <View style={[styles.pastille, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold">
          {fil.interlocuteur.prenom.slice(0, 1).toUpperCase()}
        </ThemedText>
      </View>

      <View style={styles.ligneCorps}>
        <View style={styles.ligneHaut}>
          <ThemedText type="smallBold" numberOfLines={1} style={styles.nom}>
            {fil.interlocuteur.prenom}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {heure}
          </ThemedText>
        </View>

        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {t('direct.listHint')}
        </ThemedText>

        <View style={styles.ligneBas}>
          <ThemedText
            type="small"
            themeColor={nonLus ? 'text' : 'textSecondary'}
            numberOfLines={1}
            style={[styles.apercu, nonLus && styles.apercuNonLu]}>
            {apercu}
          </ThemedText>
          {nonLus ? (
            <View style={[styles.compteur, { backgroundColor: Brand.mango }]}>
              <ThemedText type="small" style={styles.compteurTexte}>
                {fil.nonLus.toLocaleString(tag)}
              </ThemedText>
            </View>
          ) : null}
          {!fil.peutEcrire ? (
            <Ionicons name="lock-closed" size={11} color={theme.textSecondary} />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export default function MessagesScreen() {
  return (
    <IdentityGate destination="messages">
      <MessagesContent />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    width: '100%',
    paddingHorizontal: Spacing.four,
    // La barre d'onglets FLOTTE au-dessus du contenu (D88).
    paddingBottom: ReserveBasse,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  title: {
    flexShrink: 1,
  },
  listeCorps: {
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
  },
  videCorps: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  vide: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  centre: {
    textAlign: 'center',
  },
  reessayer: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    borderRadius: 12,
    borderWidth: 1,
  },
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pastille: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ligneCorps: {
    flex: 1,
    gap: 2,
  },
  ligneHaut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  nom: {
    flexShrink: 1,
  },
  ligneBas: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  apercu: {
    flex: 1,
  },
  apercuNonLu: {
    fontFamily: Font.semibold,
  },
  compteur: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compteurTexte: {
    color: Brand.encreSurMangue,
    fontFamily: Font.bold,
  },
});
