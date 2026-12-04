/**
 * alerte/_layout.tsx — la pile de CRÉATION d'une alerte (D197).
 * =============================================================
 * Une pile et non une feuille, et c'est l'arbitrage du lot : le site ouvre un
 * modal, mais sur un téléphone deux champs de ville qui ouvrent eux-mêmes une
 * page plein écran empileraient deux couches de présentation — on ne saurait
 * plus quel geste referme quoi. Le formulaire est donc un écran POUSSÉ comme
 * les dix autres écrans poussés de l'app, et les deux villes se choisissent
 * dans de vraies pages qui glissent depuis la droite, le motif natif des deux
 * OS. *Mobile full natif, jamais le site.*
 *
 * Elle est déclarée dans le layout RACINE (`<Stack.Screen name="alerte" />`),
 * sans quoi elle n'hériterait d'aucune option de la pile et Metro ne le dirait
 * qu'en avertissement — la leçon payée trois fois (D149, D156, D179) : *un
 * ajout de route se termine dans le fichier qui énumère les routes.*
 */
import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

export default function AlerteLayout() {
  const theme = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: theme.background },
      }}>
      <Stack.Screen name="nouvelle" />
      <Stack.Screen name="ville" />
    </Stack>
  );
}
