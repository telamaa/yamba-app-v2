/**
 * shipment/[id]/rate.tsx — la route de l'EXPÉDITEUR vers la notation (D136).
 * ===========================================================================
 * L'écran lui-même vit dans `components/rating/ecran-de-notation.tsx` : il
 * sert les deux rôles, et chaque route lui donne SA sortie (D104/D105).
 */
import { router, useLocalSearchParams } from 'expo-router';

import EcranDeNotation from '@/components/rating/ecran-de-notation';

export default function ShipmentRateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <EcranDeNotation
      dealId={id}
      retourAction={() => router.replace({ pathname: '/shipment/[id]', params: { id: id ?? '' } })}
    />
  );
}
