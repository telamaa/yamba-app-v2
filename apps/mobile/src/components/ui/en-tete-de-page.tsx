/**
 * en-tete-de-page.tsx — un retour, un titre, sur la MÊME ligne (D207)
 * ====================================================================
 * **D105 A UNIFIÉ LE BOUTON ET N'A JAMAIS REGARDÉ LA RANGÉE QUI LE PORTE.**
 *
 * Retour de recette : « les libellés des pages devraient être sur le même
 * alignement que la flèche de retour comme sur toutes les autres pages ».
 * Compté — pas lu — les vingt-cinq écrans qui portent un `BackButton` :
 * **treize** mettaient leur titre sur la ligne du retour, **douze** dessous.
 * Chacun est défendable isolément ; le défaut est dans leur collection. C'est
 * la forme de D105 exactement, un cran plus haut que le bouton qu'elle avait
 * corrigé.
 *
 * ── POURQUOI LE TITRE REMONTE, ET NON L'INVERSE ─────────────────────────────
 * Le grand titre sous le retour imite le *large title* d'iOS. Mais celui d'iOS
 * **se replie dans la barre au défilement**, et c'est ce repli qui paie la
 * ligne pleine qu'il occupe à l'arrivée. Ici les en-têtes sont des `View`
 * dessinées à la main dans un `ScrollView` : rien ne se replie jamais. *Une
 * forme prise sans son mécanisme coûte sans rien acheter.*
 *
 * ── CE QU'IL N'EXPOSE PAS ───────────────────────────────────────────────────
 * Ni gouttière, ni écart, ni taille, ni couleur. Ses nombres vivent dans
 * `gabarit-de-page.ts` — *une charte ne se défait pas par malveillance, elle
 * se défait par une prop de trop* (D105, le `BackButton` sans `size`).
 */
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BackButton } from '@/components/back-button';
import { ThemedText } from '@/components/themed-text';
import {
  ECART_RETOUR_TITRE,
  HAUTEUR_DEN_TETE,
  SOUS_LEN_TETE,
} from '@/lib/gabarit-de-page';

export type ProprietesDEnTeteDePage = {
  /** Le nom de la page. Il se tronque plutôt que de pousser l'action dehors. */
  titre: string;
  /**
   * La seconde ligne, sous le titre — un corridor, un compte non lu. Elle est
   * COURTE : la leçon de D154 sur la valeur de rangée vaut ici aussi.
   */
  sousTitre?: string;
  /** Le nom annoncé du retour. REQUIS — un chevron nu n'a pas de nom. */
  retour: string;
  /** La destination naturelle au-dessus de cet écran, quand il n'y a rien derrière. */
  repli?: string;
  /** Ce qui vit à droite : « Tout marquer lu », un menu. Facultatif. */
  action?: ReactNode;
};

export function EnTeteDePage({
  titre,
  sousTitre,
  retour,
  repli,
  action,
}: ProprietesDEnTeteDePage) {
  return (
    <View style={styles.rangee}>
      <BackButton label={retour} repli={repli} />
      {/**
       * Le bloc de texte prend la place LIBRE (`flex: 1`), donc l'action à
       * droite garde sa largeur intrinsèque et c'est le titre qui s'abrège.
       * C'est la priorité de `RangeeDeReglage` (D154), et pour la même raison :
       * un titre tronqué se devine, une action poussée hors de l'écran est
       * perdue.
       */}
      <View style={styles.texte}>
        <ThemedText type="subtitle" numberOfLines={1}>
          {titre}
        </ThemedText>
        {sousTitre !== undefined ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {sousTitre}
          </ThemedText>
        ) : null}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  rangee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ECART_RETOUR_TITRE,
    minHeight: HAUTEUR_DEN_TETE,
    marginBottom: SOUS_LEN_TETE,
  },
  texte: { flex: 1, minWidth: 0 },
});
