import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { IdentityGate } from '@/components/identity-gate';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session-context';

// Profil : derrière la porte d'identité. Identité du compte + déconnexion
// (déplacée ici depuis l'accueil — sa place idiomatique). Après la
// déconnexion, l'écran reste ouvert : la porte réapparaît, pas un écran vide.
//
// A210 — Profil n'est PLUS un onglet : il se POUSSE au-dessus des onglets
// depuis la pastille d'angle (`ProfileAvatarButton`), ce qui libère la
// cinquième place de la barre pour le « + » de publication. D'où le retour
// explicite ci-dessous : un écran poussé se referme.
function ProfileContent() {
  const t = useTranslations('tabs');
  const { user, signOut } = useSession();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {/* D125 1A — LA RANGÉE D'EN-TÊTE EST EN HAUT, ET ELLE EST À PART.
            Le retour de D105 vivait dans le même conteneur que le contenu,
            lequel porte `justifyContent: 'center'` : le chevron se retrouvait
            au MILIEU de l'écran, au-dessus d'un bloc centré, sur une page vide
            aux trois quarts. Le bouton était juste, sa place ne l'était pas —
            troisième défaut de COMPOSITION de la semaine (D104, D124, ici). */}
        <View style={styles.enTete}>
          <BackButton label={t('profile.back')} onPress={() => router.back()} />
        </View>

        {/* D125 1B — la phrase « la gestion du profil arrive dans un prochain
            lot » est partie. Un écran qui annonce un lot à venir est une
            promesse, pas une fonction. D134 2B tient la même ligne : l'écran
            reçoit les groupes du web, mais SEULEMENT les destinations qui
            existent en natif. Le site en propose neuf dans Compte / Alertes /
            Réglages ; l'app en possède DEUX. Les sept autres sont nommées dans
            la décision, pas simulées ici — une rangée qui ne mène nulle part
            est exactement ce que D125 a retiré de cet écran. */}
        <View style={styles.contenu}>
          <View style={styles.identite}>
            <ThemedText type="subtitle">
              {user !== null ? `${user.firstName} ${user.lastName}` : t('profile.title')}
            </ThemedText>
            {user !== null && (
              <ThemedText themeColor="textSecondary">{user.email}</ThemedText>
            )}
          </View>

          <View style={styles.groupe}>
            <ThemedText type="smallBold" themeColor="textSecondary">
              {t('profile.alertsTitle')}
            </ThemedText>
            <Rangee
              libelle={t('profile.savedRoutes')}
              icone="notifications-outline"
              onPressAction={() =>
                router.push({ pathname: '/(tabs)/favorites', params: { segment: 'wishes' } })
              }
            />
            <Rangee
              libelle={t('profile.following')}
              icone="person-add-outline"
              onPressAction={() =>
                router.push({ pathname: '/(tabs)/favorites', params: { segment: 'carriers' } })
              }
            />
            {/* D147 — la porte des réglages. Elle est une RANGÉE, parmi les
                destinations : c'est un endroit où l'on va, pas une action
                irréversible comme la suppression plus bas. */}
            <Rangee
              libelle={t('reglages.entree')}
              icone="settings-outline"
              onPressAction={() => router.push('/settings')}
            />
          </View>

          {/* La déconnexion est SÉPARÉE : elle ne se range pas parmi les
              destinations, et on ne la frôle pas en visant une rangée. */}
          <Pressable
            onPress={() => void signOut()}
            accessibilityRole="button"
            style={styles.deconnexion}>
            <ThemedText type="linkPrimary">{t('profile.logout')}</ThemedText>
          </Pressable>

          {/* D143 lot 3 — LA SUPPRESSION DU COMPTE, EXIGÉE DEPUIS L'APP.
              Règle 5.1.1(v) de l'App Store : une app qui crée des comptes doit
              permettre de les supprimer sans passer par un site. Le serveur le
              savait depuis D63, le téléphone n'avait aucun chemin vers lui.

              Elle est EN DERNIER et en gris, pas en rangée : une action
              irréversible ne se range pas parmi les destinations, et on ne la
              frôle pas en visant un chevron — même raison que la déconnexion
              juste au-dessus, poussée d'un cran. */}
          <Pressable
            onPress={() => router.push('/suppression-de-compte')}
            accessibilityRole="button"
            style={styles.suppression}>
            <ThemedText type="small" style={styles.suppressionLibelle}>
              {t('suppression.entree')}
            </ThemedText>
          </Pressable>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

/** Une rangée de destination : libellé, chevron, 44 pt de cible. */
function Rangee({
  libelle,
  icone,
  onPressAction,
}: {
  libelle: string;
  // D147 — union FERMÉE : ajouter une rangée oblige à déclarer son icône ici, et c'est
  // elle qui a attrapé l'ajout des réglages. (Dette connue : cet écran nomme encore des
  // glyphes Ionicons là où D143 1B veut des noms YAMBA — la migration se fait par lots.)
  icone: 'notifications-outline' | 'person-add-outline' | 'settings-outline';
  onPressAction: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPressAction}
      style={({ pressed }) => [
        styles.rangee,
        { borderColor: theme.backgroundElement, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Ionicons name={icone} size={18} color={theme.textSecondary} />
      <ThemedText type="smallBold" style={styles.rangeeLibelle}>
        {libelle}
      </ThemedText>
      <Ionicons name="chevron-forward" size={16} color={Brand.mango} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  // D104 1A — la sortie se passe à la PORTE, pas seulement au contenu.
  // Le retour de `ProfileContent` ci-dessus est juste, et il était placé du
  // mauvais côté de la condition : un visiteur non connecté voit la porte,
  // jamais le contenu — donc jamais le bouton. Profil est le seul des cinq
  // écrans gardés à être POUSSÉ au-dessus des onglets (A210) : les quatre
  // autres gardent la barre, qui leur sert de sortie. Lui n'avait plus rien.
  return (
    <IdentityGate destination="profile" onDismiss={() => router.back()}>
      <ProfileContent />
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
    paddingHorizontal: Spacing.four,
  },
  /** En haut, à gauche, comme sur les huit autres écrans poussés. */
  enTete: {
    paddingTop: Spacing.two,
    alignSelf: 'flex-start',
  },
  /**
   * D134 — le contenu ne se CENTRE plus : il s'empile depuis le haut. Un
   * écran qui portait trois lignes pouvait se centrer ; un écran qui porte
   * des destinations se lit de haut en bas, comme toutes les listes de
   * l'app.
   */
  contenu: {
    flex: 1,
    gap: Spacing.four,
    paddingTop: Spacing.four,
  },
  identite: {
    gap: Spacing.one,
  },
  groupe: {
    gap: Spacing.two,
  },
  rangee: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    borderWidth: 1,
  },
  rangeeLibelle: {
    flex: 1,
  },
  suppression: {
    alignItems: 'center',
    paddingTop: Spacing.three,
  },
  /** Discret À DESSEIN : l'action est offerte, jamais mise en avant. */
  suppressionLibelle: { opacity: 0.6 },
  deconnexion: {
    minHeight: 44,
    justifyContent: 'center',
  },
  centered: {
    textAlign: 'center',
  },
});
