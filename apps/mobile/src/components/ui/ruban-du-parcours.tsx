/**
 * ruban-du-parcours.tsx — L'AVANCEMENT, VU SANS ÊTRE OFFERT (D258).
 * ===================================================================
 * **DEMANDÉ MOT POUR MOT** (10/12/2026) : *« je pense qu'il y avait l'état
 * d'avancement mais il n'apparaît peut-être plus car déjà renseigné. Il doit
 * toujours apparaître mais en lecture seule dans ce cas. »*
 *
 * ── POURQUOI PAS `RailDuVoyage` ─────────────────────────────────────────────
 * Le rail de D220 existe, il est juste, et il est **vertical** : trois rangées
 * de `HAUTEUR_DE_CRAN`, un trait qui les relie, un point lumineux qui le
 * remonte. Sur la page de la réservation, où l'on POSE les crans, c'est le bon
 * objet. Ici on n'en pose aucun — et l'écran de remise a un plafond mesuré
 * (`lib/hauteur-de-la-remise.ts`) que trois rangées feraient sauter.
 *
 * > *Deux lectures d'une même donnée ne demandent pas le même objet : l'une se
 * > parcourt, l'autre se constate.*
 *
 * D'où un RUBAN : une rangée, **44 pt**, le même budget que lui alloue le
 * modèle de hauteur — et c'est une fiche qui confronte les deux, pas un
 * commentaire.
 *
 * ── CE QU'IL NE FAIT PAS, ET C'EST LE SUJET ─────────────────────────────────
 * Il n'est **pas tapable**. D219 a déplacé le geste sur la page du deal parce
 * que les crans se posent pendant le vol ; D242 a retiré jusqu'au résumé parce
 * qu'il signalait un manque irréparable depuis cet écran. Les deux raisons
 * disent qu'il ne faut pas **agir** ici — aucune ne dit qu'il faut **cacher**.
 * *Montrer n'est pas offrir.*
 *
 * Aucune animation non plus : le point lumineux de D220 raconte une
 * progression qu'on vient de faire avancer. Ici rien n'avance — *un mouvement
 * qui ne suit aucun geste est du bruit.*
 *
 * ── D143 : UN CONTRÔLE REDESSINÉ, DONC UNE RAISON ───────────────────────────
 * Ni UIKit ni Material 3 ne fournissent de frise d'étapes système (la même
 * constatation que `rail-du-voyage.tsx`, vérifiée une fois pour les deux).
 * Reste natif : la typographie du thème, les icônes par leur SENS
 * (`lib/icones.ts`), et un ordre de lecture que VoiceOver et TalkBack suivent.
 *
 * ── ACCESSIBILITÉ : UN SEUL ÉLÉMENT, NOMMÉ PAR L'APPELANT ───────────────────
 * Trois pastilles et trois libellés courts, lus un par un, donnent six arrêts
 * pour une information. Le ruban est donc **un** élément, et sa phrase vient de
 * l'appelant : *un glyphe seul n'a pas de nom implicite* (D105), et un ruban
 * de glyphes non plus.
 */
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { EtatDeCran } from '@/lib/parcours-de-la-remise';

export type CranDuRuban = {
  cle: string;
  libelle: string;
  etat: EtatDeCran;
};

/**
 * La hauteur du ruban, en points — **la même constante que le budget**
 * (`HAUTEURS.rangeeDuParcours`). Elle est exportée pour qu'une fiche confronte
 * les deux : *une source de vérité qu'on n'importe pas est un commentaire*
 * (D110), et un module pur ne peut pas importer un composant (A223), donc
 * c'est la fiche qui tient le pont.
 */
export const HAUTEUR_DU_RUBAN = 44;

/** L'épaisseur du trait entre deux pastilles. */
const TRAIT = 2;

export function RubanDuParcours({
  crans,
  nomAccessible,
}: {
  crans: readonly CranDuRuban[];
  /** La phrase que lira VoiceOver — construite par l'appelant, qui a les mots. */
  nomAccessible: string;
}) {
  const theme = useTheme();

  /**
   * Trois états, trois traitements — et le troisième n'est pas « le deuxième
   * en plus pâle » : un cran à venir n'est pas un cran en cours qu'on aurait
   * grisé, c'est un cran dont rien ne dit qu'il arrivera aujourd'hui.
   */
  const dessin = (etat: EtatDeCran) => {
    if (etat === 'fait') return { nom: 'coche-cercle' as const, couleur: theme.tint };
    if (etat === 'courant') return { nom: 'cercle' as const, couleur: theme.tint };
    return { nom: 'cercle' as const, couleur: theme.textSecondary };
  };

  return (
    <View
      style={styles.ruban}
      accessible
      accessibilityRole="text"
      accessibilityLabel={nomAccessible}>
      {crans.map((cran, rang) => {
        const { nom, couleur } = dessin(cran.etat);
        /**
         * Un trait est REMPLI quand le cran qu'il quitte est fait : il montre
         * le chemin parcouru, pas celui qui reste. Les deux demi-traits des
         * extrémités sont transparents plutôt qu'absents — sans eux la
         * pastille se décalerait d'une demi-largeur et les trois colonnes ne
         * seraient plus alignées.
         */
        const gauche =
          rang === 0
            ? 'transparent'
            : crans[rang - 1]?.etat === 'fait'
              ? theme.tint
              : theme.backgroundSelected;
        const droite =
          rang === crans.length - 1
            ? 'transparent'
            : cran.etat === 'fait'
              ? theme.tint
              : theme.backgroundSelected;

        return (
          <View key={cran.cle} style={styles.colonne}>
            <View style={styles.rangeeDePastille}>
              <View style={[styles.trait, { backgroundColor: gauche }]} />
              <Icone nom={nom} taille="petite" couleur={couleur} />
              <View style={[styles.trait, { backgroundColor: droite }]} />
            </View>
            {/* Une seule ligne : un libellé qui passe à la ligne ferait du
                ruban deux rangées, et le budget en compte une (D258). */}
            <ThemedText
              type="small"
              numberOfLines={1}
              style={[styles.libelle, { color: cran.etat === 'a-venir' ? theme.textSecondary : theme.text }]}>
              {cran.libelle}
            </ThemedText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  ruban: { flexDirection: 'row', height: HAUTEUR_DU_RUBAN, alignItems: 'center' },
  // `flex: 1` sur chacune : trois colonnes égales, donc trois pastilles
  // régulièrement espacées quelle que soit la largeur des mots.
  colonne: { flex: 1, alignItems: 'center', gap: Spacing.one },
  rangeeDePastille: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  trait: { flex: 1, height: TRAIT },
  libelle: { textAlign: 'center' },
});
