/**
 * publish-step-frame.tsx — le cadre commun des SIX écrans de publication.
 * =========================================================================
 * Le jumeau du cadre de réservation (`booking/booking-step-frame.tsx`), et
 * c'est délibéré : les deux parcours du produit se tiennent de la même façon,
 * parce que c'est souvent LA MÊME PERSONNE qui envoie un colis un jour et
 * transporte le suivant (A210). Mêmes gestes, mêmes repères, deux rôles.
 *
 * Ce qui change, et qui n'est pas un détail : **la barre du bas ne montre pas
 * un prix, elle montre un GAIN**. Dans la réservation, chaque choix se paie et
 * on le voit se payer ; dans la publication, chaque choix RAPPORTE et on le
 * voit rapporter (D16 : le prix du Voyageur EST son net). Tant qu'il n'y a
 * rien à chiffrer, la barre dit où en est le trajet plutôt que d'afficher un
 * « 0 € » qui ne veut rien dire.
 *
 * Trois partis pris repris tels quels du parcours de réservation :
 *   • le nombre d'écrans n'est JAMAIS annoncé — trois PHASES le sont
 *     (« Trajet · Conditions · Vérification », les mots du site), la jauge
 *     avance à chaque écran ;
 *   • le titre de l'étape vit dans le contenu, pas dans l'en-tête ;
 *   • le bouton reste ACTIF quand l'étape est incomplète (doctrine A209) : il
 *     NOMME ce qui manque, il ne se tait pas en gris.
 */

import { router } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Icone } from '@/components/ui/icone';
import { usePublishDraft } from '@/lib/publish-draft';
import { ECRANS_PUBLICATION, PHASES_PUBLICATION, phaseDeLEcran } from '@/lib/publish-trip';
import { finDuParcours } from '@/lib/publish-reverse';

type Props = {
  /** Le titre de l'étape — rendu EN TÊTE DU CONTENU, pas dans la barre. */
  title: string;
  subtitle?: string;
  /** 1 pour le premier écran du tunnel. */
  step: number;
  /** Le gain déjà mis en forme, ou l'état du trajet — jamais un zéro muet. */
  valueLabel: string;
  /** La ligne sous la valeur. Absente tant qu'il n'y a rien à dire : une
   *  phrase qui annonce une phrase à venir est du bruit. */
  valueHint?: string;
  ctaLabel: string;
  onContinueAction: () => void;
  children: ReactNode;
};

export function PublishStepFrame({
  title,
  subtitle,
  step,
  valueLabel,
  valueHint,
  ctaLabel,
  onContinueAction,
  children,
}: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const t = useTranslations('publish');
  const phase = phaseDeLEcran(step);
  const draft = usePublishDraft();

  /**
   * **R25.6 / D283 — LA SORTIE DU TUNNEL.**
   *
   * L'en-tête de `publish-trip/_layout.tsx` annonçait depuis le premier jour :
   * *« on termine ou ON QUITTE, ce n'est pas une destination où l'on navigue »*.
   * Le bouton n'avait jamais été construit — *une intention n'est pas une
   * garde* (D246), et c'est D104 rejoué : la règle était écrite, correcte, et
   * personne ne l'avait implémentée. Six écrans partagent ce cadre : la sortie
   * est ici, parce qu'*une sortie ajoutée écran par écran en oublie un.*
   *
   * ── TROIS DÉCISIONS ────────────────────────────────────────────────────────
   * ① **Elle CONFIRME.** On peut avoir tapé dix écrans ; une croix qui ferme
   *    sans demander se touche par accident au bord de l'écran.
   * ② **Elle ne DÉTRUIT rien** — ni le brouillon local, ni la copie serveur. Le
   *    seuil sait déjà proposer « Reprendre / Recommencer », et *une sortie qui
   *    détruit se paie une fois, en silence, et sans deuxième chance.*
   * ③ **Elle dit ce qui se passe**, et la phrase dépend d'où l'on vient : le
   *    trajet n'est pas publié, ou n'est pas modifié. Même règle que le message
   *    de fin (`finDuParcours`) : *une distinction qui sert deux écrans mérite
   *    un domicile, pas deux tests.*
   *
   * ── COMMENT ON SORT, ET POURQUOI PAS AUTREMENT (corrigé en recette) ────────
   * Premier jet : `router.dismissAll()` puis `revenir()`. **Vu sur l'appareil,
   * dans les logs de Metro** : `The action 'GO_BACK' was not handled by any
   * navigator`. Enchaîner une fermeture de pile et un retour est une COURSE —
   * `canGoBack()` est lu sur un état que `dismissAll()` vient de changer, et il
   * répond sur l'état d'avant. *Deux gestes de navigation dans la même frappe
   * ne se lisent pas l'un l'autre.*
   *
   * Et `dismissAll()` seule n'est pas la sortie non plus : la doc officielle dit
   * *« Returns to the first screen of the closest stack »* — elle ramène à la
   * première ÉTAPE du tunnel.
   *
   * On sort donc par **une seule navigation, vers une destination connue** :
   *
   *   · on modifiait un trajet → sa FICHE, celle d'où l'on vient ;
   *   · on en créait un → l'onglet **Publier**, là où la publication commence.
   *
   * `replace` et non `push` : *un repli ne laisse pas d'entrée fantôme derrière
   * lui* (D193). Et la destination se DÉDUIT de ce qu'on a déjà —
   * `statutDOrigine` et `tripId` — plutôt que de se faire passer en paramètre
   * par six écrans. *Une sortie qui ne peut pas échouer vaut mieux qu'une
   * sortie élégante.*
   */
  const quitter = useCallback(() => {
    const misAJour = finDuParcours(draft.statutDOrigine) === 'misAJour';
    Alert.alert(
      t('quitter.titre'),
      t(misAJour ? 'quitter.corpsModification' : 'quitter.corpsCreation'),
      [
        { text: t('quitter.rester'), style: 'cancel' },
        {
          text: t('quitter.confirmer'),
          style: 'destructive',
          onPress: () => {
            if (misAJour && draft.tripId !== null) {
              router.replace({ pathname: '/trip/[id]', params: { id: draft.tripId } });
              return;
            }
            router.replace('/(tabs)/publish');
          },
        },
      ]
    );
  }, [draft.statutDOrigine, t]);
  // Le lecteur d'écran a droit au chiffre — TROIS, le nombre annoncé, jamais
  // sept : c'est la même promesse que ce qui est à l'écran.
  const progression = t('phaseProgress', {
    phase: t(`phases.${phase.cle}`),
    current: phase.rang + 1,
    total: PHASES_PUBLICATION.length,
  });

  return (
    <ThemedView style={styles.container}>
      <View style={styles.column}>
        <SafeAreaView edges={['top', 'left', 'right']}>
          <View style={styles.header}>
            <BackButton variant="boxed" label={t('back')} />
            <ThemedText
              type="small"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={styles.phases}
              accessibilityLabel={progression}>
              {PHASES_PUBLICATION.map((item, index) => {
                const courante = index === phase.rang;
                return (
                  <ThemedText
                    key={item.cle}
                    type={courante ? 'smallBold' : 'small'}
                    themeColor={courante ? undefined : 'textSecondary'}
                    style={courante ? { color: Brand.mango } : undefined}>
                    {index > 0 ? '  ·  ' : ''}
                    {t(`phases.${item.cle}`)}
                  </ThemedText>
                );
              })}
            </ThemedText>
            {/* La sortie, au bout de la rangée : à l'opposé du retour, parce
                que *deux gestes voisins qui ne font pas la même chose se
                touchent par erreur*. */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('quitter.nomAccessible')}
              onPress={quitter}
              hitSlop={Spacing.two}
              style={({ pressed }) => [styles.sortie, pressed && styles.sortiePressee]}>
              <Icone nom="fermer" taille="moyenne" couleur={theme.textSecondary} />
            </Pressable>
          </View>
          <View
            style={[styles.gaugeTrack, { backgroundColor: theme.backgroundElement }]}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={progression}>
            <View
              style={[
                styles.gaugeFill,
                { width: `${(Math.min(step, ECRANS_PUBLICATION) / ECRANS_PUBLICATION) * 100}%` },
              ]}
            />
          </View>
        </SafeAreaView>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <ThemedText type="title" style={styles.stepTitle}>
            {title}
          </ThemedText>
          {subtitle ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.stepSubtitle}>
              {subtitle}
            </ThemedText>
          ) : null}
          {children}
        </ScrollView>

        <View
          style={[
            styles.bottomBar,
            {
              backgroundColor: theme.background,
              borderTopColor: theme.backgroundElement,
              paddingBottom: Math.max(insets.bottom, Spacing.three),
            },
          ]}>
          <View style={styles.value}>
            <ThemedText type="subtitle" numberOfLines={1}>
              {valueLabel}
            </ThemedText>
            {valueHint ? (
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {valueHint}
              </ThemedText>
            ) : null}
          </View>
          <BoutonPrincipal
            libelle={ctaLabel}
            onPressAction={onContinueAction}
          />
        </View>
      </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  /** La sortie : une cible de 44 pt, comme tout geste du dépôt (D105). */
  sortie: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  sortiePressee: { opacity: 0.6 },
  phases: {
    flex: 1,
    textAlign: 'right',
  },
  gaugeTrack: {
    height: 3,
    borderRadius: 2,
    marginHorizontal: Spacing.four,
    marginBottom: Spacing.three,
    overflow: 'hidden',
  },
  gaugeFill: {
    height: 3,
    borderRadius: 2,
    backgroundColor: Brand.mango,
  },
  stepTitle: {
    marginBottom: 0,
  },
  stepSubtitle: {
    marginTop: -Spacing.four,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.five,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  value: {
    flex: 1,
  },
});
