import { setRequestLocale } from "next-intl/server";
import TripDetailClient from "./TripDetailClient";
import type { Locale } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: Locale; tripId: string }>;
};

export default async function TripDetailPage({ params }: Props) {
  const { locale, tripId } = await params;
  setRequestLocale(locale);

  return <TripDetailClient tripId={tripId} />;
}
