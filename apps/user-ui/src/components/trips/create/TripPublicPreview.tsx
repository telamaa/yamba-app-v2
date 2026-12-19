"use client";

import { Eye, Star, Plane, Train, Car, MapPin, Flag } from "lucide-react";
import { useTranslations } from "next-intl";
import useUser from "@/hooks/useUser";
import type {
  CreateTripCopy,
  Draft,
  LocationFlexibility,
  LocationKind,
  ParcelCategory,
  TripLocationPoint,
} from "./create-trip.types";
import { getCategoryOptions } from "./create-trip.copy";
import { PARCEL_FAMILIES } from "./create-trip.config";
import { formatMoney, formatPerKg } from "@/lib/pricing-example";
import { formatRating, intlTagFor } from "@/lib/number-format";
import { MANGO } from "@/lib/charte-de-couleurs";
import { useUiPreferences } from "@/components/providers/UiPreferencesProvider";


/* ── Public helpers (also used by StepReview) ─────── */

export function getLocationKindLabel(
  kind: LocationKind,
  copy: CreateTripCopy
): string {
  if (kind === "AIRPORT") return copy.atAirport;
  if (kind === "TRAIN_STATION") return copy.atTrainStation;
  return copy.inTheCity;
}

export function getLocationFlexibilityShortLabel(
  flexibility: LocationFlexibility,
  radiusKm: number | null,
  copy: CreateTripCopy
): string {
  /**
   * D230 (3a) — **CETTE FONCTION RENDAIT UNE CHAÎNE VIDE** pour tout rayon hors
   * de sa liste figée (5, 10, 15, 20) : l'aperçu public affichait alors un lieu
   * SANS sa souplesse, sans rien signaler. *Le dernier `return` d'une cascade
   * n'est pas un cas, c'est un fourre-tout* — la leçon d'A224 lot 3, ici sur une
   * liste de nombres au lieu d'un `NaN`.
   *
   * Le libellé est désormais CALCULÉ : il tient pour n'importe quel rayon, y
   * compris ceux que les trajets déjà publiés portent et que le catalogue ne
   * propose plus.
   */
  if (flexibility === "EXACT") return copy.flexExact;
  if (flexibility === "CITY_WIDE") return copy.flexCityWide;
  if (flexibility === "RADIUS" && typeof radiusKm === "number" && radiusKm > 0) {
    return copy.flexRadius(radiusKm);
  }
  return "";
}

/**
 * Inline summary: "CDG T2E hall départ (exact) ou Centre-ville Caen (rayon 10 km)"
 * Returns "—" if no enabled locations.
 * Uses location details if provided, falls back to the kind label.
 */
export function summarizeLocations(
  locations: TripLocationPoint[],
  copy: CreateTripCopy,
  /** R72 ⑧ — le séparateur « ou » est un MOT : il vient du dictionnaire. */
  separateur: string
): string {
  const enabled = locations.filter((l) => l.enabled);
  if (enabled.length === 0) return "—";
  const sep = separateur;
  return enabled
    .map((l) => {
      const main =
        l.details && l.details.trim().length > 0
          ? l.details.trim()
          : getLocationKindLabel(l.kind, copy);
      const flexLabel = getLocationFlexibilityShortLabel(
        l.flexibility,
        l.radiusKm,
        copy
      ).toLowerCase();
      return flexLabel ? `${main} (${flexLabel})` : main;
    })
    .join(sep);
}

/* ── Local helpers ────────────────────────────────── */

/**
 * ⛔ R72 ⑤ — prenait un BOOLÉEN pour en déduire une étiquette de locale. Il prend
 * désormais la locale : *un booléen de langue ne répond qu'à « est-ce du
 * français ? », jamais à « laquelle ».*
 */
function formatPreviewDate(d: Date | undefined, langue: string): string {
  if (!d) return "—";
  return d.toLocaleDateString(intlTagFor(langue), {
    day: "numeric",
    month: "short",
  });
}

function getTransportIcon(mode: Draft["transportMode"]) {
  if (mode === "plane") return Plane;
  if (mode === "train") return Train;
  if (mode === "car") return Car;
  return null;
}

function getTransportLabel(draft: Draft, copy: CreateTripCopy): string {
  const mode =
    draft.transportMode === "plane"
      ? copy.plane
      : draft.transportMode === "train"
        ? copy.train
        : draft.transportMode === "car"
          ? copy.car
          : "—";

  let sub = "";
  if (draft.transportMode === "plane" && draft.flightType) {
    sub = draft.flightType === "direct" ? copy.directFlight : copy.withLayover;
  } else if (draft.transportMode === "train" && draft.trainTripType) {
    sub = draft.trainTripType === "direct" ? copy.directTrain : copy.withConnection;
  } else if (draft.transportMode === "car" && draft.carTripFlexibility) {
    sub = draft.carTripFlexibility === "direct" ? copy.directTrip : copy.detourByAgreement;
  }

  return sub ? `${mode} · ${sub}` : mode;
}

function getCategoryDisplayPrice(
  catKey: ParcelCategory,
  draft: Draft,
  tag: string
): string | null {
  const cond = draft.categoryConditions[catKey];
  if (cond && cond.priceAmount !== "" && Number(cond.priceAmount) > 0) {
    return formatMoney(Number(cond.priceAmount), tag);
  }
  if (
    draft.useGlobalPrice &&
    draft.globalPrice !== "" &&
    Number(draft.globalPrice) > 0
  ) {
    return formatMoney(Number(draft.globalPrice), tag);
  }
  return null;
}

function getInitials(name?: string | null): string {
  if (!name || name.trim().length === 0) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/* ── Component ───────────────────────────────────── */

export default function TripPublicPreview({
                                            draft,
                                            copy,
                                            isFr,
                                          }: {
  draft: Draft;
  copy: CreateTripCopy;
  isFr: boolean;
}) {
  /**
   * ⛔ R72 ⑤ — la locale TYPÉE du site a UN domicile : `useUiPreferences()`, qui
   * la rétrécit une seule fois (`useLocale() as UiLang`). On la lit ; on ne la
   * reconstruit pas depuis le booléen qui en dérive. *Une source de vérité que
   * l'on n'importe pas est un commentaire* (D110).
   */
  const { lang: langue } = useUiPreferences();
  const { user } = useUser();
  const carrierPage = (user as any)?.carrierPage as
    | {
    name?: string;
    ratingsAvg?: number;
    ratingsCount?: number;
    isVerified?: boolean;
  }
    | undefined;
  const avatarUrl = (user as any)?.avatar?.url as string | undefined;

  const TransportIcon = getTransportIcon(draft.transportMode);
  // R72 ③ — les catégories viennent du dictionnaire, plus d'un ternaire.
  const tCreate = useTranslations("createTrip");
  // R72 ⑧ — le libellé des familles a un domicile : `search.families`.
  const tFamilles = useTranslations("search.families");
  const categoryOptions = getCategoryOptions(tCreate);

  const displayName =
    carrierPage?.name || (user as any)?.firstName || (tCreate("preview.travelerWord"));
  const initials = getInitials(displayName);

  const transportLabel = getTransportLabel(draft, copy);
  const dateLabel = formatPreviewDate(draft.departureDate, langue);
  const hasRating = !!(carrierPage?.ratingsCount && carrierPage.ratingsCount > 0);
  const ratingText = hasRating
    ? `${formatRating(carrierPage!.ratingsAvg ?? 0, intlTagFor(langue))} (${carrierPage!.ratingsCount})`
    : null;

  const route =
    draft.from && draft.to ? `${draft.from} → ${draft.to}` : "—";

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      {/* Hero */}
      <div
        className="flex h-10 items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
        style={{
          background:
            "linear-gradient(135deg, rgba(255,153,0,0.14) 0%, rgba(15,118,110,0.14) 100%)",
        }}
      >
        <Eye size={12} />
        {copy.asSeenByShippers}
      </div>

      {/* Body */}
      <div className="p-4">
        {/* Row 1: avatar + route + meta */}
        <div className="flex items-start gap-3">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="h-9 w-9 flex-shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-xs font-medium text-white"
              style={{ backgroundColor: MANGO.repos }}
            >
              {initials}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
              {route}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
              {TransportIcon && (
                <TransportIcon size={11} className="text-slate-500 dark:text-slate-400" />
              )}
              <span>{transportLabel}</span>
              {dateLabel !== "—" && (
                <>
                  <span>·</span>
                  <span>{dateLabel}</span>
                </>
              )}
              {ratingText && (
                <>
                  <span>·</span>
                  <Star
                    size={11}
                    className="text-amber-700"
                    fill="currentColor"
                  />
                  <span>{ratingText}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Row 2 (PER_KG) : prix au kilo + capacité + familles refusées */}
        {typeof draft.pricePerKg === "number" && draft.pricePerKg > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-full bg-mango/[0.12] px-2 py-0.5 text-badge font-bold text-mango-on-tint dark:text-mango-on-dark">
              {formatPerKg(draft.pricePerKg, intlTagFor(langue))}
            </span>
            {typeof draft.capacityKg === "number" && draft.capacityKg > 0 && (
              <span className="inline-flex items-center rounded-full bg-teal-700/10 px-2 py-0.5 text-puce font-medium text-teal-700">
                {copy.availableKg(draft.capacityKg)}
              </span>
            )}
            {PARCEL_FAMILIES.filter((f) => draft.familyConditions[f.key].mode !== "ACCEPT").map((f) => {
              const c = draft.familyConditions[f.key];
              const refused = c.mode === "REFUSE";
              return (
                <span
                  key={f.key}
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-puce font-medium ${
                    refused
                      ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                      : "bg-mango/[0.12] text-slate-900 dark:text-mango-on-dark"
                  }`}
                >
                  {tFamilles(f.key)}
                  {refused ? ` · ${copy.refused.toLowerCase()}` : ` · ${copy.surchargeShort(c.surchargePct)}`}
                </span>
              );
            })}
          </div>
        )}

        {/* Row 2 (legacy PER_CATEGORY) : category pills with prices */}
        {draft.acceptedCategories.length > 0 && !(typeof draft.pricePerKg === "number" && draft.pricePerKg > 0) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {draft.acceptedCategories.map((catKey) => {
              const opt = categoryOptions.find((o) => o.key === catKey);
              if (!opt) return null;
              const price = getCategoryDisplayPrice(catKey, draft, intlTagFor(langue));
              return (
                <span
                  key={catKey}
                  className="inline-flex items-center gap-1 rounded-full bg-teal-700/10 px-2 py-0.5 text-puce font-medium text-teal-700"
                >
                  {opt.label}
                  {price && <span>{price}</span>}
                </span>
              );
            })}
          </div>
        )}

        {/* Row 3: locations summary */}
        <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <MapPin size={12} className="mt-0.5 flex-shrink-0 text-mango-deep" />
            <span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {copy.pickupLocations} :
              </span>{" "}
              {summarizeLocations(draft.pickupLocations, copy, tCreate("preview.orSeparator"))}
            </span>
          </div>
          <div className="flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Flag size={12} className="mt-0.5 flex-shrink-0 text-mango-deep" />
            <span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {copy.deliveryLocations} :
              </span>{" "}
              {summarizeLocations(draft.deliveryLocations, copy, tCreate("preview.orSeparator"))}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
