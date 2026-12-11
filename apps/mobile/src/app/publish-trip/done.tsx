/**
 * publish-trip/done.tsx — LA FIN DU TUNNEL, ET LE RETOUR EN UN GESTE.
 * =====================================================================
 * Le premier jet renvoyait directement sur la fiche publique du trajet. Ce
 * n'était pas faux — on veut voir ce qu'on vient de publier — mais ça
 * laissait passer le seul moment où le Voyageur est à la fois convaincu et
 * disponible : **il vient de publier, et il rentre.**
 *
 * D'où cet écran, et son geste principal : « Publier le retour ». Les deux
 * villes sont inversées, les lieux d'échange avec elles (un lieu de remise à
 * Paris devient un lieu de livraison à Paris — même terminal, autre sens),
 * le prix, la capacité, les familles et les options sont gardés. Il ne reste
 * que les dates : le tunnel rouvre directement à l'écran ②.
 *
 * C'est ce qui remplace l'« Aller-retour » du site, qui promettait un retour
 * et n'en créait jamais (D100 : un contrôle qui affirme ce que le produit ne
 * fait pas). Ici le retour est un VRAI second trajet, que les Expéditeurs
 * trouveront.
 *
 * L'écran n'a pas de retour arrière : le tunnel est terminé, et il a été
 * REMPLACÉ dans la pile (`router.replace`). Ses sorties sont devant.
 *
 * ── D229 — L'ITINÉRAIRE PREND LA ROUTE, PUIS LA MAISON CÉLÈBRE ─────────────
 * L'écran ne disait rien de ce qui venait d'être CRÉÉ : une coche et un titre,
 * alors que le produit tout entier est un itinéraire. La ligne se trace
 * d'abord (`TrajetEnLigne`), la marque de maison se pose ensuite — elle n'est
 * pas remplacée : elle a été arbitrée en recette (D220) et elle est partagée
 * avec la remise du colis et le site.
 *
 * **Toucher l'écran pendant la séquence la fait SAUTER À LA FIN**, il ne
 * l'annule pas : l'état final est le même par tous les chemins (D220 ⑧).
 *
 * ── D229 2A — ET UN PARTAGE, QUI MANQUAIT ──────────────────────────────────
 * Un Voyageur remplit ses kilos par son propre réseau avant de les remplir par
 * la recherche, et l'écran où il est le plus disponible n'avait aucun moyen de
 * le faire. Le message part **SANS lien** tant qu'aucun domaine public
 * n'existe (D214, dette d'infrastructure) : *un partage qui promet une page que
 * personne ne peut ouvrir est pire qu'un partage absent.*
 */
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTranslations } from 'use-intl';

import { MarqueDeReussite } from '@/components/ui/marque-de-reussite';
import { TrajetEnLigne, type PoigneeDuTrajet } from '@/components/ui/trajet-en-ligne';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { VoleeDePastilles } from '@/components/ui/volee-de-pastilles';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import { devraitLancerLaVolee } from '@/lib/volee-de-pastilles';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { oublierLeRetour, reprendreLeRetour, retourEnAttente } from '@/lib/publish-draft';

export default function PublishDoneScreen() {
  const { id, billet, fin } = useLocalSearchParams<{
    id?: string;
    billet?: string;
    /** R25.5 / D283 — `misAJour` quand le trajet était DÉJÀ en ligne. */
    fin?: string;
  }>();
  /**
   * **« Ton trajet est en ligne » est faux quand on vient de corriger un trajet
   * déjà publié.** Le repli est `publie` : un paramètre absent (lien direct,
   * ancienne version de l'app) décrit le cas le plus fréquent, et *un repli doit
   * être le cas le plus probable, pas le plus prudent* — ici les deux
   * coïncident, puisqu'un trajet neuf ne peut pas être « mis à jour ».
   */
  const misAJour = fin === 'misAJour';
  const t = useTranslations('publish');
  const theme = useTheme();
  /**
   * D162 — LA VOLÉE DE PASTILLES. Une réussite se fête à l'échelle de l'ÉCRAN : la marque
   * de D152 tenait dans 64 pixels, et sur un vrai iPhone le verdict a été « pas d'effet ».
   *
   * Elle ne part pas quand le mouvement est réduit — une pastille **ne porte aucune
   * information**, exactement comme l'auréole que D152 coupait déjà. La marque, elle,
   * reste : *le réglage demande de ne rien faire bouger, pas de retirer ce qui informe.*
   */
  const animationsReduites = useAnimationsReduites();

  // Lu une fois, à l'affichage : c'est un instantané, pas un état qui vit.
  const retour = retourEnAttente();

  const publierLeRetour = useCallback(() => {
    if (!reprendreLeRetour()) return;
    // On repart à l'écran des DATES : tout le reste est déjà posé.
    router.replace('/publish-trip/when');
  }, []);

  const terminer = useCallback(() => {
    oublierLeRetour();
    router.dismissAll();
  }, []);

  /**
   * D229 1D — la séquence saute à la fin au premier toucher. Une `ref` plutôt
   * qu'un état : faire re-rendre l'écran pour terminer une animation le ferait
   * repartir de zéro.
   */
  const poigneeDuTrajet = useRef<PoigneeDuTrajet>(null);
  const terminerLaSequence = useCallback(() => {
    poigneeDuTrajet.current?.terminer();
  }, []);

  /**
   * D229 2A — le partage. `Share` est déjà employé pour le lien de suivi :
   * c'est la feuille du système, donc les conversations que le membre utilise
   * vraiment, et non un schéma tiers qu'il faudrait déclarer dans le binaire.
   *
   * Une feuille refermée par l'OS n'est PAS un échec : on ne dit rien.
   */
  const partager = useCallback(() => {
    if (retour === null || retour.depart === null || retour.arrivee === null) return;
    void Share.share({
      message: t('done.shareMessage', {
        from: retour.arrivee.ville,
        to: retour.depart.ville,
      }),
    }).catch(() => undefined);
  }, [retour, t]);

  const voirLeTrajet = useCallback(() => {
    oublierLeRetour();
    if (id) router.replace({ pathname: '/trip/[id]', params: { id } });
    else router.dismissAll();
  }, [id]);

  return (
    <ThemedView style={styles.container}>
      {/* D162 — au-dessus du contenu, inerte au toucher et invisible aux lecteurs
          d'écran. Elle part du centre de l'écran, là où la marque est posée. */}
      <VoleeDePastilles active={devraitLancerLaVolee(animationsReduites)} />
      <SafeAreaView style={styles.column} edges={['top', 'left', 'right', 'bottom']}>
        {/* D229 1D — le toucher termine la séquence. `accessible={false}` :
            ce n'est pas une commande, c'est un raccourci de geste ; l'annoncer
            ferait croire à un bouton. */}
        <ScrollView
          contentContainerStyle={styles.content}
          onTouchStart={terminerLaSequence}>
          {/* D152 — **UN MOMENT, PAS UN ÉTAT.** Cette pastille portait une coche
              STATIQUE : teal sur un fond neutre, posée là. Le seul instant où le
              Voyageur est à la fois convaincu et disponible passait sans être
              marqué. La marque arrive maintenant, avec une auréole et une
              vibration de confirmation — et elle **se tait** quand le membre a
              demandé de réduire les animations, sans pour autant disparaître. */}
          {retour !== null && retour.arrivee !== null && retour.depart !== null ? (
            <TrajetEnLigne
              depart={retour.arrivee.ville}
              arrivee={retour.depart.ville}
              poignee={poigneeDuTrajet}
            />
          ) : null}

          <MarqueDeReussite nomAccessible={t(misAJour ? 'done.titleUpdated' : 'done.title')} />

          <ThemedText type="title">{t(misAJour ? 'done.titleUpdated' : 'done.title')}</ThemedText>
          {retour !== null && retour.arrivee !== null && retour.depart !== null ? (
            <ThemedText type="small" themeColor="textSecondary">
              {/* Le retour porte les villes DÉJÀ inversées : on les remet dans
                  le sens de l'aller pour dire ce qui vient d'être publié. */}
              {t('done.route', { from: retour.arrivee.ville, to: retour.depart.ville })}
            </ThemedText>
          ) : null}

          {/* Le trajet est publié, mais son billet n'est pas passé : on le DIT.
              Taire un échec que l'on connaît fait croire à un badge qui ne
              viendra pas. */}
          {billet === 'ko' ? (
            <View style={styles.avertissement}>
              <Ionicons name="alert-circle-outline" size={15} color={Brand.mango} />
              <ThemedText type="small" style={{ color: Brand.mango }}>
                {t('ticket.notAttached')}
              </ThemedText>
            </View>
          ) : null}

          {retour !== null ? (
            <View style={[styles.carte, { borderColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">{t('done.returnTitle')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('done.returnBody')}
              </ThemedText>
              <BoutonPrincipal
                libelle={t('done.returnCta')}
                onPressAction={publierLeRetour}
              />
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={voirLeTrajet}
            style={({ pressed }) => [
              styles.secondaire,
              { borderColor: theme.backgroundElement },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold">{t('done.viewCta')}</ThemedText>
          </Pressable>

          {retour !== null && retour.arrivee !== null && retour.depart !== null ? (
            <Pressable
              accessibilityRole="button"
              onPress={partager}
              style={({ pressed }) => [
                styles.secondaire,
                { borderColor: theme.backgroundElement },
                pressed && styles.pressed,
              ]}>
              <View style={styles.rangeeDeBouton}>
                <Ionicons name="share-outline" size={16} color={Brand.mango} />
                <ThemedText type="smallBold">{t('done.shareCta')}</ThemedText>
              </View>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={terminer}
            style={({ pressed }) => [styles.tertiaire, pressed && styles.pressed]}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('done.doneCta')}
            </ThemedText>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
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
  content: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.six,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
  },
  avertissement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  carte: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.four,
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  // Un texte centré au milieu du vide se lit comme une phrase, pas comme un
  // bouton — et c'est l'action principale quand il n'y a pas de retour à
  // proposer. Elle prend donc un contour.
  secondaire: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.three,
    borderWidth: 1,
    borderRadius: 12,
  },
  rangeeDeBouton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  tertiaire: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
