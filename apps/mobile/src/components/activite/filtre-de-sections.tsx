/**
 * filtre-de-sections.tsx — le filtre d'Activité, et c'est celui du système (D150)
 * ==============================================================================
 * Les trois listes d'Activité — envois, trajets, demandes — sont déjà groupées
 * par une section DÉRIVÉE, et c'est dans ce vocabulaire-là que le membre pense :
 * « où est le colis qui voyage ? », jamais « montre-moi les `IN_TRANSIT` ». Les
 * neuf statuts d'envoi et les six de trajet appartiennent à la machine à états,
 * et **un identifiant technique ne se montre pas** (D83).
 *
 * ── POURQUOI CE COMPOSANT ET PAS DES PASTILLES ──────────────────────────────
 * `SegmentedControl` d'`@expo/ui` rend **trois** choses, lues dans le paquet
 * installé (`src/community/segmented-control/`) :
 *
 *   · `.ios.tsx`     → `SwiftUI.Picker` + `.pickerStyle('segmented')`, c'est-à-dire
 *                      le contrôle segmenté d'iOS, celui des Réglages et de Mail ;
 *   · `.android.tsx` → `SingleChoiceSegmentedButtonRow` + `SegmentedButton`,
 *                      le motif Material 3 ;
 *   · `.tsx`         → le repli générique, pour le web et les outils.
 *
 * Les trois portent **leur propre `Host`** : il n'y a rien à envelopper ici.
 * Et **D125 4A reste maintenue** — une pastille de filtre est un idiome du web
 * importé sur un téléphone. L'onglet Favoris porte déjà ce motif de segments
 * depuis D46 : *on ne fait pas apprendre deux gestes pour une même question.*
 *
 * ── DEUX RÈGLES QUI NE VIVENT PAS ICI, ET C'EST VOULU ───────────────────────
 * Le segment ouvert à l'arrivée et le seuil d'affichage d'un compteur sont dans
 * `lib/segment-d-ouverture.ts`, **pur**, que le harnais charge (A223). Ce
 * composant ne décide de rien : il branche. C'est la forme de D110 — *une source
 * de vérité qu'on n'importe pas est un commentaire.*
 */
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import { StyleSheet, View } from 'react-native';

import { Brand, Spacing } from '@/constants/theme';
import { afficheLeCompte, segmentsVisibles } from '@/lib/segment-d-ouverture';

export type SegmentDeSection<S extends string> = {
  section: S;
  /** Le mot que le membre lit — jamais le nom de la section dans le code. */
  libelle: string;
  compte: number;
};

export function FiltreDeSections<S extends string>({
  segments,
  courant,
  onChangeAction,
  nomAccessible,
  /**
   * Comment un compteur s'écrit. **Une fonction, pas une concaténation** : un
   * nombre affiché s'écrit dans la langue de celui qui le lit (D108), donc il
   * passe par ICU et par le dictionnaire de l'écran — jamais par un
   * `` `${libelle} (${n})` `` écrit ici.
   */
  formaterLeCompte,
}: {
  segments: readonly SegmentDeSection<S>[];
  courant: S;
  onChangeAction: (section: S) => void;
  nomAccessible: string;
  formaterLeCompte: (libelle: string, compte: number) => string;
}) {
  // Un segment vide reste ATTEIGNABLE (D150 1E) : le masquer le ferait
  // disparaître sous le doigt du membre entre deux chargements, et la largeur
  // des autres sauterait. La règle a son domicile dans le module pur.
  const visibles = segmentsVisibles(segments.map((s) => s.section));

  const libelles = segments.map((s) =>
    afficheLeCompte(s.compte) ? formaterLeCompte(s.libelle, s.compte) : s.libelle
  );

  const index = Math.max(0, visibles.indexOf(courant));

  return (
    <View style={styles.rangee}>
      <SegmentedControl
        values={libelles}
        selectedIndex={index}
        accessibilityLabel={nomAccessible}
        /**
         * **D210 — IL REMPLIT SA LARGEUR, comme le contrôle qu'il imite.**
         *
         * Mesuré sur la capture du 05/12 : le segment allait de **49 à 353 pt**
         * sur 402 — centré, intrinsèque — pendant que le bloc juste dessous
         * allait de 24 à 378. C'était le seul élément de la page à ne pas
         * commencer à la gouttière, et **sa largeur dépendait de la longueur
         * des mots** : en anglais il rétrécissait encore.
         *
         * `style` est bien dans le contrat du paquet
         * (`@expo/ui/.../segmented-control/types.d.ts`), lu et non supposé
         * (D202). Un `UISegmentedControl` remplit sa largeur dans le système
         * dont on vient chercher la grammaire (D143).
         */
        style={styles.plein}
        // La marque teinte le segment choisi ; le reste (matériau, hauteur,
        // typographie, animation) suit le système — c'est ce qu'on vient
        // chercher en passant au natif (D143).
        tintColor={Brand.mango}
        onValueChange={(valeur) => {
          // Le contrôle rend le LIBELLÉ, pas la section. On retrouve celle-ci
          // par sa position : les deux tableaux sont construits ensemble, donc
          // l'index est la seule correspondance qui ne puisse pas mentir — un
          // libellé, lui, peut être identique à un autre une fois traduit.
          const i = libelles.indexOf(valeur);
          const choisie = visibles[i];
          if (choisie !== undefined && choisie !== courant) onChangeAction(choisie);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rangee: { paddingHorizontal: Spacing.four, paddingTop: Spacing.three },
  plein: { width: '100%' },
});
