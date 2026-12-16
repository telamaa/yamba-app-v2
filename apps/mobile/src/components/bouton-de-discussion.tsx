/**
 * bouton-de-discussion.tsx — « Discuter avec X », **une seule fois** (R56.4, D338 ④)
 * ==================================================================================
 * ── POURQUOI UN COMPOSANT PARTAGÉ, DÈS LE PREMIER JOUR ──────────────────────
 * Le site a appris la leçon à ses dépens : R56.1 a corrigé **un** bouton
 * « Discuter avec X » et a laissé l'autre — `FollowSidebar.tsx` est resté
 * `disabled` EN DUR avec un badge « Bientôt » pendant douze jours, c'est-à-dire
 * *exactement* le défaut que R56.1 dénonçait, intact, sur la page voisine.
 * *« Grep ton jumeau » contient un singulier tacite : il faut COMPTER les copies.*
 *
 * Le téléphone n'avait **aucun** de ces boutons. Il en reçoit deux emplacements
 * — la fiche publique d'un trajet et le profil public — et **un seul composant**,
 * écrit avant eux plutôt qu'extrait après coup.
 *
 * ── LES QUATRE ÉTATS VIENNENT DU MODULE PUR, PARTAGÉ AVEC LE SITE ───────────
 * `etatDuBoutonDeDiscussion` décide ; ce composant rend. *Un écran qui calcule
 * son propre état en invente un cinquième.* Le module est dupliqué à l'octet
 * depuis le site (fiche de parité) — *un `import` à travers une frontière de
 * projet est une dépendance de BUILD* (D93).
 *
 * ── CE QU'IL N'EXPOSE PAS ───────────────────────────────────────────────────
 * Ni hauteur, ni rayon, ni couleur : *une charte ne se défait pas par malice,
 * elle se défait par une prop de trop* (D105/D203). Une `variante` fermée à deux
 * valeurs dit la place qu'il occupe, jamais son aspect.
 *
 * ── ET LA GARDE DE BLOCAGE N'EST PAS ICI, ELLE EST CHEZ SES APPELANTS ───────
 * `discussionProposable` (BLO-07) décide s'il doit EXISTER ; ce composant décide
 * ce qu'il fait quand il existe. Les deux questions sont distinctes, et les
 * confondre ferait porter au bouton la connaissance d'une relation qu'il n'a pas
 * à connaître. **Une fiche vérifie que les DEUX montages posent la garde** — sur
 * le site, une copie l'avait et l'autre non (trouvé par R56.4).
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { useTranslations } from 'use-intl';

import { Icone } from '@/components/ui/icone';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useActivite } from '@/lib/activite-context';
import { ApiError } from '@/lib/api/client';
import { ouvrirLeFilDirect } from '@/lib/api/fil-direct.api';
import { filDirectDeLApi } from '@/lib/fil-direct';
import { etatDuBoutonDeDiscussion } from '@/lib/messagerie/fil-avec-un-membre';
import { refusDOuvertureDuFil } from '@/lib/messagerie/refus-du-fil-direct';
import { useSession } from '@/lib/session-context';

export type ProprietesDuBoutonDeDiscussion = {
  /** Le membre à qui l'on veut écrire — son identifiant, jamais son slug. */
  membreId: string;
  /** Son prénom, déjà mis en forme par l'appelant. */
  prenom: string;
  /**
   * `rangee` — à la suite d'autres informations, dans une carte ;
   * `pleine` — seul dans sa colonne, pleine largeur.
   *
   * Fermée à deux valeurs, comme la `variante` du site : un style ouvert
   * rouvrirait les divergences que D105 a comptées sur neuf chevrons.
   */
  variante?: 'rangee' | 'pleine';
  style?: ViewStyle;
};

export function BoutonDeDiscussion({
  membreId,
  prenom,
  variante = 'rangee',
  style,
}: ProprietesDuBoutonDeDiscussion) {
  const t = useTranslations('messaging');
  const theme = useTheme();
  const { status } = useSession();
  /**
   * **LA LISTE VIENT DU CONTEXTE, pas d'une lecture à elle** — doctrine D114,
   * la même que l'onglet des messages. L'app reçoit déjà la liste entière à
   * chaque rafraîchissement de l'activité : *une question à laquelle le contrat
   * répond déjà ne mérite pas un appel de plus* (D326).
   *
   * ⚠️ `pret` est la condition de l'état `chargement` : tant qu'il est faux, la
   * liste est vide pour une raison qui n'est pas « il n'y a rien ». *« Je ne sais
   * pas encore » n'est pas « il n'y en a pas »* — et cliquer trop tôt ouvrirait
   * un fil direct avec quelqu'un dont on a déjà le fil de deal.
   */
  const { conversations, pret } = useActivite();
  const [ouverture, setOuverture] = useState(false);

  const connecte = status === 'authenticated';
  /**
   * L'adaptation de FORME, et elle est assumée : les deux fronts projettent la
   * réponse du serveur différemment (le téléphone met le prénom en forme à la
   * lecture, D176), mais la question posée est la même. *On partage une règle,
   * pas une projection.*
   */
  const fils = pret
    ? conversations.map((fil) => ({
        bookingId: fil.bookingId,
        counterpart: { id: fil.interlocuteur.id },
      }))
    : undefined;

  const etat = etatDuBoutonDeDiscussion(connecte, fils, membreId);
  const libelle = t('direct.chatWith', { firstName: prenom });

  async function ouvrir(id: string) {
    if (ouverture) return;
    setOuverture(true);
    try {
      const fil = filDirectDeLApi(await ouvrirLeFilDirect(id));
      if (fil === null) {
        Alert.alert(t('direct.refus.echec'));
        return;
      }
      router.push({ pathname: '/direct/[id]', params: { id: fil.fil.id } });
    } catch (erreur) {
      /**
       * ⚠️ **LE REFUS RESTE NEUTRE À L'ÉCRAN.** Le serveur ne dit jamais qui a
       * bloqué qui (SIG-04 / BLO-02) ; une interface qui écrirait « cette
       * personne vous a bloqué » **annulerait la mesure du serveur depuis le
       * front**. La table de correspondance vit dans un module pur et sous
       * fiche — et `BLOCKED` y tombe sur la même phrase que `SELF_TARGET`.
       */
      const code = erreur instanceof ApiError ? erreur.code : null;
      Alert.alert(t(`direct.refus.${refusDOuvertureDuFil(code)}`));
    } finally {
      setOuverture(false);
    }
  }

  const pleine = variante === 'pleine';
  const inerte = etat.quoi === 'chargement' || ouverture;
  const encre = inerte ? theme.textSecondary : theme.text;

  function presser() {
    if (etat.quoi === 'connexion') {
      // La porte d'identité, jamais un refus : le visiteur n'a rien fait de mal.
      router.push('/login');
      return;
    }
    if (etat.quoi === 'ouvrir') {
      // D124 — on ouvre un fil de deal par son DEAL : sa ligne en base n'existe
      // peut-être pas encore, et c'est l'ouverture qui la matérialise.
      router.push({ pathname: '/conversation/[id]', params: { id: etat.bookingId } });
      return;
    }
    if (etat.quoi === 'ouvrirDirect') void ouvrir(etat.membreId);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ busy: ouverture, disabled: inerte }}
      disabled={inerte}
      onPress={presser}
      style={({ pressed }) => [
        styles.bouton,
        pleine && styles.pleine,
        { borderColor: theme.backgroundElement },
        style,
        (pressed || inerte) && styles.enfonce,
      ]}>
      {ouverture ? (
        <ActivityIndicator size="small" color={encre} />
      ) : (
        <Icone nom="message" taille="petite" couleur={encre} />
      )}
      <View style={styles.texte}>
        <ThemedText type="smallBold" numberOfLines={1} style={{ color: encre }}>
          {ouverture ? t('direct.opening') : libelle}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  /**
   * **48 pt, comme `BoutonPrincipal`** — le plancher tactile du dépôt
   * (`CIBLE_TACTILE_MINIMALE`), au-dessus des 44 pt d'Apple. La hauteur est la
   * MÊME dans les quatre états : #755 a payé exactement ce défaut sur le site
   * (un bouton à libellé sans hauteur déclarée), et un bouton qui change de
   * taille en changeant d'état fait sauter la page sous le pouce.
   */
  bouton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Spacing.four,
  },
  pleine: {
    alignSelf: 'stretch',
  },
  /** `flexShrink` sur le texte seul : un prénom long rétrécit, l'icône non. */
  texte: {
    flexShrink: 1,
  },
  enfonce: { opacity: 0.6 },
});
