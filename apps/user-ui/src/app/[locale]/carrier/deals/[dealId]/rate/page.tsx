/**
 * /[locale]/carrier/deals/[dealId]/rate
 * =====================================
 * Le Voyageur note l'Expéditeur (Deal COMPLETED). Même client que la page de
 * l'Expéditeur : le serveur dit qui note qui (`viewerRole` / `ratedRole`), et
 * chaque page ne lui donne que SA sortie.
 *
 * D243 — cette en-tête portait « **Mock** : le dealId doit contenir "shipper"
 * pour charger le bon contexte ». `rating.api.ts` appelle le serveur RÉEL
 * depuis B5-PR2 : la phrase décrivait un échafaudage retiré. *Un commentaire
 * qui décrit un montage disparu envoie le lecteur chercher une maquette qui
 * n'existe plus.*
 */

import RatingClient from "@/components/rating/RatingClient";
import type { Locale } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: Locale; dealId: string }>;
};

export default async function CarrierDealRatePage({ params }: Props) {
  const { dealId } = await params;
  return (
    <RatingClient dealId={dealId} backPath={"/carrier/deals/" + dealId} />
  );
}
