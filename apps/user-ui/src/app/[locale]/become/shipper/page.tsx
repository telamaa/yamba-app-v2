import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

/** ANO-WEB-11 — même bouchon que `/become/carrier` : envoyer un colis commence par la recherche. */
export default async function BecomeShipperPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  redirect({ href: "/search", locale });
}
