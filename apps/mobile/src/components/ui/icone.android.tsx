/**
 * icone.android.tsx — les Material Symbols de Google (D143 1B).
 * ==============================================================
 * Le pendant exact du jumeau iOS : Android reçoit le vocabulaire qu'il connaît.
 * Même signature, mêmes tailles, même règle d'accessibilité — seul le glyphe change.
 *
 * `MaterialIcons` est servi par `@expo/vector-icons`, déjà présent (59 fichiers
 * l'utilisaient pour des Ionicons). **Zéro dépendance nouvelle dans ce lot** : les
 * trois briques natives étaient installées et ne rendaient pas un pixel.
 */
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { CATALOGUE_DICONES, TAILLES_DICONE } from '@/lib/icones';

import type { ProprietesDIcone } from './icone';

export function Icone({ nom, taille = 'moyenne', couleur, nomAccessible }: ProprietesDIcone) {
  const decorative = nomAccessible === undefined;
  return (
    <MaterialIcons
      name={CATALOGUE_DICONES[nom].material as never}
      size={TAILLES_DICONE[taille]}
      color={couleur}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
      accessibilityLabel={nomAccessible}
    />
  );
}
