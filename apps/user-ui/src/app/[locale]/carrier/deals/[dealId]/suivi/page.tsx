/**
 * /[locale]/carrier/deals/[dealId]/suivi
 * ======================================
 * **Le jumeau web de `deal/[id]/suivi.tsx`** (R43.4). Le journal du colis de
 * bout en bout : chaque acte avec son acteur, *« qui doit le faire ou qui l'a
 * fait »*.
 *
 * ⚠️ **Il vit sur sa propre page, et c'est la décision d'origine** : la page du
 * Deal garde sa contrainte de hauteur (D242) et ne reçoit qu'un lien — *une
 * frise qui se lit « terminé » au-dessus d'une tâche à faire est pire qu'une
 * frise absente.*
 */

import JournalClient from "@/components/carrier/deal/views/tracking/JournalClient";
import type { Locale } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: Locale; dealId: string }>;
};

export default async function CarrierDealSuiviPage({ params }: Props) {
  const { dealId } = await params;
  return <JournalClient dealId={dealId} />;
}
