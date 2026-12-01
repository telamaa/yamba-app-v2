/**
 * icone.tsx — le rendu GÉNÉRIQUE (web, outils). Les téléphones ont leurs jumeaux.
 * ===============================================================================
 * Metro sert `icone.ios.tsx` à iOS et `icone.android.tsx` à Android ; ce fichier-ci
 * n'est servi qu'ailleurs. Il existe parce que `modules-ios-seuls.spec.ts` l'exige :
 * un jumeau Apple-seul n'est permis QUE s'il a un voisin générique ou Android.
 *
 * Les trois rendus partagent la même signature — une fiche la compare, sans quoi
 * l'un des trois dériverait (le défaut que D110 a payé sur le site).
 */
import Ionicons from '@expo/vector-icons/Ionicons';

import { CATALOGUE_DICONES, TAILLES_DICONE, type NomDIcone, type TailleDIcone } from '@/lib/icones';

export type ProprietesDIcone = {
  /** Ce que l'icône VEUT DIRE — jamais un nom Apple, Google ou Ionicons. */
  nom: NomDIcone;
  taille?: TailleDIcone;
  couleur: string;
  /**
   * Le nom lu par les lecteurs d'écran. **Absent = décorative**, et c'est le cas le
   * plus fréquent : une icône posée à côté de son libellé ne doit pas être annoncée
   * deux fois. Une icône SEULE dans un bouton, elle, se nomme — mais c'est le BOUTON
   * qui porte le nom (D105 2A), pas le glyphe.
   */
  nomAccessible?: string;
};

export function Icone({ nom, taille = 'moyenne', couleur, nomAccessible }: ProprietesDIcone) {
  const decorative = nomAccessible === undefined;
  return (
    <Ionicons
      name={CATALOGUE_DICONES[nom].ionicon as never}
      size={TAILLES_DICONE[taille]}
      color={couleur}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
      accessibilityLabel={nomAccessible}
    />
  );
}
