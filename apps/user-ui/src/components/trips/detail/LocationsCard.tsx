"use client";

import { useTranslations } from "next-intl";
import { Plane, Train, Building2, PackagePlus, PackageCheck } from "lucide-react";
import type { PublicTrip, TripLocationPoint } from "@/lib/public-trip.types";
import { useUiPreferences } from "@/components/providers/UiPreferencesProvider";


/**
 * Le traducteur de `tripDetail`, tel que `useTranslations` le rend (R72 ⑧).
 *
 * ⚠️ **On le NOMME, on ne le réécrit pas** : une signature réécrite à la main
 * (`(cle: string, params?: …) => string`) ne reçoit pas le type réel de
 * next-intl, et le typecheck l'a dit. *Un type recopié est une copie de plus.*
 */
type Traducteur = ReturnType<typeof useTranslations<"tripDetail">>;
const TEAL = "#0F766E";

const KIND_LABELS: Record<string, { fr: string; en: string }> = {
  AIRPORT: { fr: "À l'aéroport", en: "At the airport" },
  TRAIN_STATION: { fr: "À la gare", en: "At the train station" },
  CITY_AREA: { fr: "Dans la ville", en: "In the city" },
};

const KIND_ICONS: Record<string, React.ElementType> = {
  AIRPORT: Plane,
  TRAIN_STATION: Train,
  CITY_AREA: Building2,
};

/** R72 ⑧ — elle reçoit son traducteur : *une règle pure ne lit pas un hook.* */
function getFlexLabel(
  flex: string,
  radius: number | null | undefined,
  tDetail: Traducteur
): string {
  if (flex === "EXACT") return tDetail("locations.exactSpot");
  if (flex === "CITY_WIDE") return tDetail("locations.wholeCity");
  if (flex === "RADIUS" && radius) {
    return tDetail("locations.withinRadius", { radius: radius });
  }
  return "";
}

function LocationItem({
                        location,
                        tDetail,
                      }: {
  location: TripLocationPoint;
  tDetail: Traducteur;
}) {
  /**
   * ⛔ R72 ⑤ — la locale TYPÉE du site a UN domicile : `useUiPreferences()`, qui
   * la rétrécit une seule fois (`useLocale() as UiLang`). On la lit ; on ne la
   * reconstruit pas depuis le booléen qui en dérive. *Une source de vérité que
   * l'on n'importe pas est un commentaire* (D110).
   */
  const { lang: langue } = useUiPreferences();
  const Icon = KIND_ICONS[location.kind] ?? Building2;
  // ⛔ R72 ⑤ — la carte est indexée par la LOCALE, pas par un booléen qui en
  // dérive : `locale` est déjà le bon index.
  const kindLabel = KIND_LABELS[location.kind]?.[langue] ?? location.kind;
  const flexLabel = getFlexLabel(location.flexibility, location.radiusKm, tDetail);

  return (
    <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
      <div className="flex items-start gap-2.5">
        <Icon size={14} className="mt-0.5 flex-shrink-0 text-mango-deep" />
        <div className="min-w-0 flex-1">
          <div className="text-corps font-medium text-slate-900 dark:text-white">
            {kindLabel}
          </div>
          {location.details && (
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {location.details}
            </div>
          )}
          {flexLabel && (
            <div
              className="mt-1.5 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
              style={{ backgroundColor: "rgba(15,118,110,0.1)", color: TEAL }}
            >
              {flexLabel}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LocationsCard({ trip }: { trip: PublicTrip }) {
  // R72 ⑧ — les libellés de cette carte viennent du dictionnaire.
  const tDetail = useTranslations("tripDetail");

  const pickupLocations = trip.pickupLocations ?? [];
  const deliveryLocations = trip.deliveryLocations ?? [];

  // Don't render the section at all for legacy trips without locations
  if (pickupLocations.length === 0 && deliveryLocations.length === 0) {
    return null;
  }

  return (
    <section className="px-5 py-5">
      <div className="mb-4">
        <h2 className="text-intertitre font-bold tracking-tight text-slate-900 dark:text-white">
          {tDetail("locations.title")}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {tDetail("locations.subtitle")}
        </p>
      </div>

      <div className="space-y-5">
        {pickupLocations.length > 0 && (
          <div>
            <div className="mb-2 flex items-center gap-1.5">
              <PackagePlus className="text-mango-deep" size={12} />
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {tDetail("locations.handover")}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {pickupLocations.map((loc, i) => (
                <LocationItem key={`p-${i}`} location={loc} tDetail={tDetail} />
              ))}
            </div>
          </div>
        )}

        {deliveryLocations.length > 0 && (
          <div>
            <div className="mb-2 flex items-center gap-1.5">
              <PackageCheck className="text-mango-deep" size={12} />
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {tDetail("locations.delivery")}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {deliveryLocations.map((loc, i) => (
                <LocationItem key={`d-${i}`} location={loc} tDetail={tDetail} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
