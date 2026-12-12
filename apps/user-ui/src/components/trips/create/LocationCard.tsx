"use client";

import { memeSouplesse, souplessesPour } from "@/lib/exchange-radius";
import { AdresseDuLieu } from "./AdresseDuLieu";
import { Plane, Train, Building2, X } from "lucide-react";
import type {
  CreateTripCopy,
  LocationFlexibility,
  LocationKind,
  TripLocationPoint,
} from "./create-trip.types";

const TEAL = "#0F766E";

/* ── Helpers ──────────────────────────────────────── */

function getKindIcon(kind: LocationKind) {
  switch (kind) {
    case "AIRPORT":
      return Plane;
    case "TRAIN_STATION":
      return Train;
    case "CITY_AREA":
      return Building2;
  }
}

function getKindLabel(kind: LocationKind, copy: CreateTripCopy): string {
  switch (kind) {
    case "AIRPORT":
      return copy.atAirport;
    case "TRAIN_STATION":
      return copy.atTrainStation;
    case "CITY_AREA":
      return copy.inTheCity;
  }
}

type FlexOption = {
  flexibility: LocationFlexibility;
  radiusKm: number | null;
  label: string;
};

/**
 * D230 (3a) — **LA LISTE N'EST PLUS ÉCRITE ICI.** Elle vient de
 * `@/lib/exchange-radius`, dupliqué à l'octet près avec le téléphone.
 *
 * Elle était écrite deux fois, et les deux copies avaient DIVERGÉ : ce fichier
 * proposait un rayon de **15 km** que le téléphone ignorait. La cause
 * structurelle était dans les libellés — quatre clés figées (`flexRadius5`,
 * `…10`, `…15`, `…20`) là où le téléphone avait une clé PARAMÉTRÉE. Ajouter un
 * rayon coûtait une clé ici et rien là-bas, donc les listes ont divergé sans
 * que personne n'ait rien décidé.
 *
 * Le libellé est donc **calculé** lui aussi : un rayon ne demande plus de clé.
 *
 * `current` est passé pour que la souplesse DÉJÀ enregistrée reste visible et
 * sélectionnée, même si le catalogue ne la propose plus (D99 3C).
 */
function getFlexOptions(
  kind: LocationKind,
  copy: CreateTripCopy,
  current?: TripLocationPoint | null
): FlexOption[] {
  return souplessesPour(kind, current ?? null).map((option) => ({
    flexibility: option.flexibility,
    radiusKm: option.radiusKm,
    label:
      option.flexibility === "RADIUS"
        ? copy.flexRadius(option.radiusKm ?? 0)
        : option.flexibility === "EXACT"
          ? copy.flexExact
          : copy.flexCityWide,
  }));
}

function isFlexOptionActive(opt: FlexOption, current: TripLocationPoint): boolean {
  // D230 (3a) — la règle d'égalité vient du module partagé : elle était écrite
  // ici ET dans `memeFlexibilite` côté téléphone, avec deux traitements
  // différents du `null` et de l'`undefined`.
  return memeSouplesse(opt, { flexibility: current.flexibility, radiusKm: current.radiusKm ?? null });
}

/* ── Component ────────────────────────────────────── */

export default function LocationCard({
  location,
  autreVille,
  removable,
  onRemoveAction,
  onChangeAction,
  copy,
}: {
  location: TripLocationPoint;
  /**
   * D233 (3d) — la ville du trajet à ce bout, quand le lieu est AILLEURS.
   * `null` sinon. *Un avertissement qui bloque n'est plus un avertissement.*
   */
  autreVille: string | null;
  /** D231 (3b) — seul l'ALTERNATIF se retire : le principal est obligatoire. */
  removable: boolean;
  onRemoveAction: () => void;
  onChangeAction: (next: TripLocationPoint) => void;
  copy: CreateTripCopy;
}) {
  const Icon = getKindIcon(location.kind);
  const label = getKindLabel(location.kind, copy);
  const flexOptions = getFlexOptions(location.kind, copy, location);
  const enabled = location.enabled;

  const updateDetails = (details: string) => {
    onChangeAction({ ...location, details });
  };

  const updateFlexibility = (opt: FlexOption) => {
    onChangeAction({
      ...location,
      flexibility: opt.flexibility,
      radiusKm: opt.radiusKm,
    });
  };

  return (
    <div
      className={[
        "rounded-lg border p-3 transition-all",
        enabled
          ? "border-mango bg-mango/[0.04] dark:bg-mango/[0.06]"
          : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900",
      ].join(" ")}
    >
      {/* D231 (3b) — Header : l'interrupteur est remplacé par un retrait.
          La carte n'est plus rendue que lorsqu'elle est PROPOSÉE, donc un
          interrupteur n'y a plus d'objet — et *un contrôle à deux états dont
          un seul est jamais visible n'est pas un contrôle.* */}
      <div className="flex w-full items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[13px] font-medium text-slate-900 dark:text-white">
          <Icon size={14} className="text-mango-deep" />
          {label}
        </span>
        {removable && (
          <button
            type="button"
            onClick={onRemoveAction}
            aria-label={`${copy.removePlace} — ${label}`}
            className="-m-2 flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mango dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X size={14} aria-hidden />
          </button>
        )}
      </div>

      {/* Body: details + flexibility — only when enabled */}
      {enabled && (
        <div className="mt-3 animate-[fadeSlide_0.15s_ease]">
          {/* D233 (3d) — L'ADRESSE SE CHOISIT, via le RELAIS SERVEUR. C'est le
              premier appelant du relais côté site : `CityAutocomplete` charge
              encore la bibliothèque Google dans le navigateur, dette nommée
              par A211, que ce lot commence à fermer par le lieu NEUF. */}
          <AdresseDuLieu
            valeurInitiale={location.label ?? ""}
            copy={copy}
            onPickAction={(choix) =>
              onChangeAction({
                ...location,
                label: choix.label,
                placeId: choix.placeId,
                addressLine: choix.addressLine,
                city: choix.city,
                lat: choix.lat,
                lng: choix.lng,
              })
            }
          />
          {location.addressLine && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {location.addressLine}
            </p>
          )}
          {autreVille && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {copy.otherCity(location.city ?? "", autreVille)}
            </p>
          )}

          {/* D232 (3c) — DEUX CHAMPS, DEUX PORTÉES, et chacun le DIT.
              L'unique champ d'avant était servi DANS L'ANNONCE PUBLIQUE : un
              Voyageur qui y écrivait son adresse la publiait sans le savoir. */}
          <input
            type="text"
            value={location.label ?? ""}
            onChange={(e) => onChangeAction({ ...location, label: e.target.value })}
            placeholder={copy.locationLabelPlaceholder}
            className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] text-slate-900 placeholder:text-slate-400 focus:border-mango focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
            maxLength={80}
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {copy.locationLabelScope}
          </p>

          <input
            type="text"
            value={location.details ?? ""}
            onChange={(e) => updateDetails(e.target.value)}
            placeholder={copy.locationDetailsPlaceholder}
            className="mt-2 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] text-slate-900 placeholder:text-slate-400 focus:border-mango focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
            maxLength={120}
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {copy.locationDetailsScope}
          </p>

          <div className="mt-2.5 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {copy.flexibility}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {flexOptions.map((opt) => {
              const active = isFlexOptionActive(opt, location);
              return (
                <button
                  key={`${opt.flexibility}-${opt.radiusKm ?? "x"}`}
                  type="button"
                  onClick={() => updateFlexibility(opt)}
                  className={[
                    "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                    active
                      ? "border-transparent text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600",
                  ].join(" ")}
                  style={active ? { backgroundColor: TEAL } : undefined}
                  aria-pressed={active}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
