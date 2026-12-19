/**
 * rangee-de-reglage.tsx — une ligne de réglage, une seule ligne (D149, C2)
 * ========================================================================
 * Libellé à gauche, **une** chose à droite : une valeur, un contrôle, ou rien.
 * Le choix s'ouvre ailleurs — dans un écran poussé ou un menu natif.
 *
 * ── TROIS DÉCISIONS DE FORME, ET AUCUNE N'EST COSMÉTIQUE ────────────────────
 *
 * **① LE CARRÉ D'ICÔNE EST NEUTRE, PAS COLORÉ.** Les Réglages d'Apple donnent une
 * couleur par rangée — orange pour le mode avion, bleu pour le Wi-Fi. C'est
 * l'identité d'un produit d'Apple, pas une convention du système. Yamba a DEUX
 * couleurs (mangue, teal) : en inventer huit ferait de cette page la seule du
 * produit à parler une autre langue. Le carré est donc teinté du fond
 * d'élément, et **le mangue est réservé à ce qui demande une action** — une
 * vérification à faire, un versement bloqué. *Si tout est coloré, plus rien ne
 * signale.*
 *
 * **② LA VALEUR EST À DROITE, ET ELLE EST TRONQUÉE AVANT LE LIBELLÉ.** Sur une
 * langue plus longue que l'autre, c'est la valeur qui cède — « Compte de
 * versement » doit rester lisible même si « PayPal •••• 4242 » s'abrège.
 *
 * **③ UNE RANGÉE SANS GESTE N'EST PAS UNE RANGÉE PRESSABLE.** Sans `onPressAction`
 * ni contrôle, elle se rend comme une `View` : un `Pressable` inerte annonce un
 * geste qui n'existe pas, et les lecteurs d'écran l'annoncent comme un bouton.
 */
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { avecOpacite, MANGUE } from '@/lib/couleurs';
import { Icone } from '@/components/ui/icone';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { NomDIcone } from '@/lib/icones';
import {
  COTE_DE_LICONE,
  ECART_ICONE_LIBELLE,
  HAUTEUR_DE_RANGEE,
  rangeeValide,
} from '@/lib/gabarit-de-reglages';

export type ProprietesDeRangee = {
  icone: NomDIcone;
  libelle: string;
  /** Ce qui s'affiche à droite — « Clair », « Français », « 1 240 € ». */
  valeur?: string;
  /** Un contrôle à droite (interrupteur). Exclusif de `valeur`. */
  controle?: React.ReactNode;
  /** Le geste. Son absence rend la rangée non pressable, à dessein. */
  onPressAction?: () => void;
  /**
   * La rangée demande une ACTION (vérification à faire, versement bloqué) :
   * son icône passe au mangue. À réserver — c'est le seul signal de la page.
   */
  attire?: boolean;
  style?: ViewStyle;
};

export function RangeeDeReglage({
  icone,
  libelle,
  valeur,
  controle,
  onPressAction,
  attire = false,
  style,
}: ProprietesDeRangee) {
  const theme = useTheme();

  // Le garde du gabarit, à l'exécution ET au typage : une rangée qui porterait
  // les deux laisserait le lecteur deviner lequel répond au toucher (D100).
  if (!rangeeValide({ valeur, controle: controle !== undefined })) {
    throw new Error(
      'RangeeDeReglage : une rangée dit UNE seule chose à droite — une valeur, un contrôle, ou rien.'
    );
  }

  const contenu = (
    <>
      <View style={[styles.carre, { backgroundColor: attire ? avecOpacite(MANGUE, 0.15) : theme.backgroundElement }]}>
        <Icone nom={icone} taille="petite" couleur={attire ? Brand.mango : theme.textSecondary} />
      </View>
      <ThemedText style={styles.libelle} numberOfLines={1}>
        {libelle}
      </ThemedText>
      {valeur !== undefined ? (
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.valeur}>
          {valeur}
        </ThemedText>
      ) : null}
      {controle}
      {onPressAction ? (
        <Icone nom="chevron-avant" taille="petite" couleur={theme.textSecondary} />
      ) : null}
    </>
  );

  if (!onPressAction) {
    return <View style={[styles.rangee, style]}>{contenu}</View>;
  }

  return (
    <Pressable
      onPress={onPressAction}
      accessibilityRole="button"
      // Le lecteur d'écran entend le réglage ET son état, pas deux nœuds séparés
      // qu'il devrait recoller lui-même.
      accessibilityLabel={valeur === undefined ? libelle : `${libelle} — ${valeur}`}
      style={({ pressed }) => [styles.rangee, pressed && styles.pressee, style]}>
      {contenu}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rangee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ECART_ICONE_LIBELLE,
    minHeight: HAUTEUR_DE_RANGEE,
    paddingVertical: 6,
  },
  carre: {
    width: COTE_DE_LICONE,
    height: COTE_DE_LICONE,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /**
   * **CE COMMENTAIRE AFFIRMAIT L'INVERSE DE CE QUI SE PASSE, et D154 l'a vu à
   * l'écran.** Il disait « le libellé prend la place et NE cède pas : c'est la
   * valeur qui s'abrège ». Mesuré sur l'émulateur avec une valeur longue
   * (« Réglages du téléphone », 21 caractères) : c'est le LIBELLÉ qui s'est
   * tronqué — « Verrouiller Ya… » — et la valeur qui est restée entière.
   *
   * La raison tient à une propriété de flexbox que la phrase ignorait :
   * `flex: 1` vaut `flexGrow:1 flexShrink:1 flexBasis:0%`. Le libellé part donc
   * d'une base NULLE et ne reçoit que l'espace LIBRE — c'est-à-dire le
   * conteneur moins la largeur intrinsèque de la valeur, qui, elle, part de
   * `auto`. *La valeur se sert d'abord, et le libellé prend ce qui reste.*
   *
   * **On ne change pas le gabarit, on corrige l'affirmation** : inverser la
   * priorité (un `flexShrink: 0` sur le libellé) ferait, à l'inverse, déborder
   * un libellé long et pousser la valeur hors de la rangée — on remplacerait un
   * cas gênant par un cas pire. La règle réelle est donc : **une valeur de
   * rangée est COURTE** (« Sombre », « Français », « Non configuré »), et une
   * phrase se met dans le pied du bloc, jamais à droite d'un libellé.
   * `page-de-parametres.spec.ts` l'épingle désormais.
   *
   * *Une affirmation fausse laissée en place fera rater le troisième cas*
   * (D109 bis, dont le commentaire disait « la SEULE » alors qu'il y en avait
   * deux — même défaut, même mois).
   */
  libelle: { flex: 1 },
  valeur: { flexShrink: 1, textAlign: 'right' },
  pressee: { opacity: 0.6 },
});
