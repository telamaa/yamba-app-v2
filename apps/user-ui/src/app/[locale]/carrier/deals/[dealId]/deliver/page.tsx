/**
 * /[locale]/carrier/deals/[dealId]/deliver
 * ========================================
 * Écran de saisie du code de livraison (Voyageur face au destinataire).
 * La validation du code clôt le voyage : Deal → DELIVERED, timer J+4 démarre.
 */

import DealDeliverClient from "@/components/carrier/deal/views/deliver/DealDeliverClient";
import type { Locale } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: Locale; dealId: string }>;
};

export default async function CarrierDealDeliverPage({ params }: Props) {
  const { dealId } = await params;
  return <DealDeliverClient dealId={dealId} />;
}
