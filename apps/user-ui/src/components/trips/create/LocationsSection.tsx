"use client";

import { peutAjouterUnLieu, villeIncoherente } from "@/lib/exchange-places";
import { PackagePlus, PackageCheck, Check, Plus } from "lucide-react";
import type {
  CreateTripCopy,
  LocationContext,
  TripLocationPoint,
} from "./create-trip.types";
import { FieldError } from "./TripFormUi";
import LocationCard from "./LocationCard";

const TEAL = "#0F766E";

export default function LocationsSection({
                                           context,
                                           title,
                                           subtitle,
                                           locations = [],
                                           onChangeAction,
                                           villeDuTrajet = null,
                                           copy,
                                           error,
                                         }: {
  context: LocationContext;
  title: string;
  subtitle: string;
  /**
   * Locations à afficher. Default `[]` pour rester safe quand
   * useEditTrip n'a pas (encore) peuplé draft.pickupLocations /
   * draft.deliveryLocations en mode édition.
   */
  locations?: TripLocationPoint[];
  onChangeAction: (next: TripLocationPoint[]) => void;
  /** D233 (3d) — la ville du trajet à ce bout, pour l'avertissement. */
  villeDuTrajet?: string | null;
  copy: CreateTripCopy;
  error?: string;
}) {
  const Icon = context === "PICKUP" ? PackagePlus : PackageCheck;
  const enabledCount = locations.filter((l) => l.enabled).length;
  const hasEnabled = enabledCount > 0;

  const handleCardChange = (updated: TripLocationPoint) => {
    onChangeAction(locations.map((l) => (l.id === updated.id ? updated : l)));
  };

  /** Le premier lieu RETIRÉ que l'on peut rajouter, et la borne de deux. */
  const aAjouter = locations.find((l) => !l.enabled) ?? null;
  const peutAjouter = peutAjouterUnLieu(
    locations.map((l) => ({
      kind: l.kind,
      flexibility: l.flexibility,
      radiusKm: l.radiusKm,
      details: l.details,
      actif: l.enabled,
    }))
  );

  return (
    <div className="mb-5">
      {/* Header: title + subtitle + status badge */}
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <Icon size={14} className="text-mango flex-shrink-0" />
            <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {title}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
            {subtitle}
          </p>
        </div>

        <span
          className={[
            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors",
            hasEnabled
              ? "text-white"
              : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500",
          ].join(" ")}
          style={hasEnabled ? { backgroundColor: TEAL } : undefined}
        >
          {hasEnabled && <Check size={10} strokeWidth={3} />}
          {copy.locationsCount(enabledCount)}
        </span>
      </div>

      {/* D231 (3b) — LE PRINCIPAL EST RENDU, L'ALTERNATIF S'AJOUTE.
          L'interrupteur d'avant laissait une carte entière à l'écran pour un
          lieu que la plupart ne proposent pas : deux blocs à lire pour un seul
          à régler. Le bouton dit la même chose en une ligne — et *retirer ne
          perd rien* : le brouillon garde les réglages, les rajouter les
          retrouve. */}
      {locations.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {locations
              .filter((loc) => loc.enabled)
              .map((loc, index) => (
                <LocationCard
                  key={loc.id}
                  location={loc}
                  /* Le PREMIER est le principal : publier sans lui est refusé,
                     donc lui offrir « Retirer » serait offrir un chemin qui ne
                     mène qu'à un refus. */
                  autreVille={
                    villeIncoherente(villeDuTrajet, loc.city) ? villeDuTrajet ?? "" : null
                  }
                  removable={index > 0}
                  onRemoveAction={() => handleCardChange({ ...loc, enabled: false })}
                  onChangeAction={handleCardChange}
                  copy={copy}
                />
              ))}
          </div>

          {aAjouter && peutAjouter && (
            <button
              type="button"
              onClick={() => handleCardChange({ ...aAjouter, enabled: true })}
              className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 text-[12px] font-semibold text-mango-on-light transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mango dark:border-slate-600 dark:text-mango-on-dark dark:hover:bg-slate-800"
            >
              <Plus size={14} aria-hidden />
              {copy.addAlternatePlace}
            </button>
          )}
        </>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-[12px] text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500">
          {copy.emptyValue}
        </div>
      )}

      <FieldError error={error} />
    </div>
  );
}
