/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 *
 * **D146 — `'unspecified'` n'existe plus, et il cachait un vrai défaut.** React Native
 * 0.88 réduit `ColorSchemeName` à `"light" | "dark"` : l'absence de préférence se dit
 * maintenant `null`, là où une version précédente la disait `'unspecified'`.
 *
 * L'ancienne ligne (`scheme === 'unspecified' ? 'light' : scheme`) ne traitait QUE la
 * sentinelle — jamais `null`, que `useColorScheme()` pouvait déjà rendre. Dans ce cas
 * `Colors[null]` valait `undefined` et **toutes** les couleurs de l'écran l'étaient avec
 * lui. Le typage du SDK 58 n'a pas créé ce défaut, il l'a rendu visible : *un code qui
 * nomme un cas d'absence sans couvrir l'absence elle-même est vert jusqu'au jour où elle
 * arrive.*
 *
 * `?? 'light'` couvre les deux formes d'absence, l'ancienne comme la nouvelle.
 */

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme() {
  const theme = useColorScheme() ?? 'light';

  return Colors[theme];
}
