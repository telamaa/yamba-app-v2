/**
 * (tabs)/_layout.tsx — la barre d'onglets, redevenue celle du système (D143 1C).
 * ===============================================================================
 * CINQ ROUTES, DONT UNE ACTION — la barre cible (A210) :
 *
 *     Accueil · Favoris · [ + ] · Activité · Messages
 *
 * Le « + » n'est pas une destination : c'est l'action de PUBLIER, logée au centre.
 * **La barre native ne connaît que des destinations** — c'est le seul endroit où le
 * système ne sait pas dire ce que le produit veut dire, et il est NOMMÉ (`estUneAction`
 * dans `lib/barre-native.ts`) plutôt que masqué. Son sort se tranche à l'écran.
 *
 * CE FICHIER NE DESSINE RIEN. Les cinq destinations, leurs glyphes et leurs pastilles
 * vivent dans `lib/barre-native.ts`, pur et éprouvé ; ici il n'y a que le branchement.
 * C'est la forme de D110 : *une source de vérité que l'on n'importe pas est un
 * commentaire*.
 *
 * Profil reste hors de la barre (A210) : il se POUSSE depuis la pastille d'angle.
 * Les quatre destinations hors Accueil restent derrière la porte d'identité (A58/A63,
 * D104) : l'onglet est visible et montre la porte.
 */
import { router } from 'expo-router';
import { NativeTabs, NativeTabTrigger } from 'expo-router/native-tabs';
import { Platform, StyleSheet, useColorScheme, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { BoutonActionFlottant } from '@/components/ui/bouton-action-flottant';

import { useTabBadges } from '@/lib/activite-context';
import {
  actionDansLaBarre,
  COULEURS_DE_BARRE,
  fondDeLaBarre,
  icôneActive,
  icôneAuRepos,
  libelleActif,
  libelleDePastille,
  LIBELLES_PERMANENTS,
  ONGLETS_NATIFS,
  REPLI_IOS,
} from '@/lib/barre-native';

/** La plateforme, lue une fois : `web` retombe sur le comportement iOS (barre complète). */
const PLATEFORME = Platform.OS === 'android' ? 'android' : 'ios';

export default function TabsLayout() {
  const t = useTranslations('tabs');
  const badges = useTabBadges();
  // D147 — l'apparence COURANTE : `useColorScheme()` reflète la surcharge posée par
  // `Appearance.setColorScheme`, donc elle suit le choix du membre et pas seulement
  // le réglage de l'OS. Lue en tête du composant, jamais dans un attribut JSX.
  const sombre = useColorScheme() === 'dark';

  const compteurs = {
    activite: badges.pendingDeals + badges.draftTrips,
    messages: badges.unreadMessages,
  };

  return (
    <View style={styles.pile}>
      <NativeTabs
        // iOS 26 : la barre se réduit au défilement et revient en remontant. Sur un
        // iOS antérieur, le système ignore la valeur — la forme suit l'OS du membre.
        minimizeBehavior={REPLI_IOS}
        // La marque teinte la sélection ; le reste suit le système (matériau, flou,
        // hauteur, typographie), parce que c'est précisément ce qu'on vient chercher.
        //
        // D249 — la teinte suit le THÈME. `Brand.mango` en dur rendait 2,14:1 sur
        // une barre claire : la teinte iOS s'applique aussi à ce que le système
        // dessine lui-même (l'indicateur de la barre latérale d'iPad, par exemple).
        tintColor={icôneActive(PLATEFORME, sombre)}
        // Android (Material 3) : la pastille ET ce qui se pose dessus. Poser l'une
        // sans l'autre, c'est le demi-réglage qui a fait disparaître l'icône active.
        indicatorColor={COULEURS_DE_BARRE.indicateur}
        iconColor={{
          // D249 — LES DEUX suivent le thème, et l'active suit AUSSI la plateforme.
          // Ce commentaire disait « la SEULE couleur de la barre qui suive le
          // thème » et c'était faux : `selected` recevait l'encre de la pastille
          // mangue — une surface qu'iOS ne dessine pas. Résultat mesuré sur un
          // iPhone : **1,11:1**, une icône noire sur une barre noire.
          // *Une propriété qui vaut pour deux plateformes ne peut pas porter la
          // justification d'une seule.*
          default: icôneAuRepos(sombre),
          selected: icôneActive(PLATEFORME, sombre),
        }}
        // D109 bis — LE LIBELLÉ REPOSE SUR LE FOND, PAS SUR LA PASTILLE. Il
        // portait `icôneActive` (l'encre du mangue) : 1,15:1 en sombre, mesuré
        // à l'écran — la barre nommait quatre destinations et laissait un trou
        // à la place de la cinquième.
        labelStyle={{ selected: { color: libelleActif(sombre) } }}
        /**
         * **R45.1 / D335 — LE FOND EST FIXÉ, et la barre cesse de changer.**
         *
         * Vu sur l'iPhone réel : *« la couleur est plus foncée quand l'user est
         * connecté »*. Aucun réglage d'ici n'y était pour rien — c'est le
         * **matériau** qui échantillonne ce qui défile dessous : un aplat statique
         * derrière la porte d'identité, des cartes et des listes une fois
         * connecté.
         *
         * ⚠️ Un fond opaque **retire le flou du système**. L'en-tête ci-dessus dit
         * « le reste suit le système (matériau, flou…) » : cette ligne est
         * l'**exception nommée**, et elle est gravée (D335 1C).
         */
        backgroundColor={fondDeLaBarre(sombre)}
        rippleColor={COULEURS_DE_BARRE.ondulation}
        labelVisibilityMode={LIBELLES_PERMANENTS}
        // VU À L'ÉCRAN le 01/12 : la barre restait TRANSPARENTE au-dessus du contenu,
        // libellés illisibles par-dessus une carte de trajet. iOS garde l'apparence
        // « bord de défilement » (transparente) tant qu'il ne RECONNAÎT pas le
        // défilement de l'écran — et la liste d'accueil est imbriquée sous un
        // `BlurTargetView`, donc invisible pour lui. **Une barre dont l'apparence
        // dépend d'une vue qu'elle ne voit pas se rabat sur le pire des deux cas.**
        // Ce réglage lui fait garder son matériau en toutes circonstances : la
        // lisibilité ne doit pas dépendre d'une détection.
        disableTransparentOnScrollEdge>
        {ONGLETS_NATIFS.map((onglet) => {
          // `in` plutôt qu'un accès optionnel : le tableau est `as const`, donc les
          // onglets sans compteur n'ont littéralement pas la propriété — c'est ce qui
          // permet à `tsc` d'attraper un nom de glyphe inventé.
          const pastille =
            'compteur' in onglet ? libelleDePastille(compteurs[onglet.compteur]) : undefined;
          return (
            <NativeTabTrigger
              key={onglet.route}
              name={onglet.route}
              // Sur Android, « Publier » n'est pas une destination : c'est le FAB.
              // La route continue d'exister — elle est seulement absente de la barre.
              hidden={'estUneAction' in onglet && !actionDansLaBarre(PLATEFORME)}>
            <NativeTabs.Trigger.Icon sf={onglet.sf} md={onglet.md} />
            <NativeTabs.Trigger.Label>{t(`bar.${onglet.cleDeLibelle}`)}</NativeTabs.Trigger.Label>
              {pastille ? <NativeTabs.Trigger.Badge>{pastille}</NativeTabs.Trigger.Badge> : null}
            </NativeTabTrigger>
          );
        })}
      </NativeTabs>
      <BoutonActionFlottant
        onPress={() => router.push('/(tabs)/publish')}
        nomAccessible={t('bar.publish')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pile: { flex: 1 },
});
