/**
 * deal/[id]/rate.tsx — la route du VOYAGEUR vers la notation (D136).
 * ===================================================================
 * Elle n'existait pas : l'app savait publier, accepter, prendre en charge et
 * remettre, mais pas noter — et le double-aveugle de D53 transformait cette
 * absence en pénalité pour celui qui l'avait, puisque la note REÇUE restait
 * invisible quatorze jours faute de réciprocité.
 *
 * Le serveur était prêt : `GET /deals/:id/rating` répond au Voyageur
 * `viewerRole: CARRIER · ratedRole: SHIPPER · canRate: true` (mesuré sur la
 * pile le 29/11).
 */
import { router, useLocalSearchParams } from 'expo-router';

import EcranDeNotation from '@/components/rating/ecran-de-notation';

export default function DealRateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <EcranDeNotation
      dealId={id}
      retourAction={() => router.replace({ pathname: '/deal/[id]', params: { id: id ?? '' } })}
    />
  );
}
