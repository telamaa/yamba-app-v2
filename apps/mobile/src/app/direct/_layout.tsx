/**
 * direct/_layout.tsx — la pile d'UN fil direct (R56.4, D338).
 * ============================================================
 * Même parti pris que `conversation/` : aucun en-tête natif. L'écran porte son
 * propre bandeau, parce que le nom de l'interlocuteur et la NATURE du fil
 * (« Hors réservation ») se lisent ensemble — un en-tête système les aurait
 * séparés, et répété le premier en petit.
 *
 * ⚠️ **Une pile à part de `conversation/`, et c'est D338 jusqu'au routeur** : un
 * fil direct n'est pas une `Conversation` sans deal. Les ranger sous la même
 * route demanderait à l'écran de commencer par demander « y a-t-il un deal ? » —
 * *une garde qui doit demander si elle s'applique est une garde qu'on oubliera
 * d'appliquer.*
 */
import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

export default function FilDirectLayout() {
  const theme = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: theme.background },
      }}
    />
  );
}
