"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Loader2, MapPin, X } from "lucide-react";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { loadPlacesLibrary } from "@/lib/googlePlaces";

export type PlaceDetails = {
  formattedAddress: string;
  placeId: string;
  lat: number | null;
  lng: number | null;
  streetLine1: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  cityCode: string | null;
  regionCode: string | null;
  countryCode: string | null;
  postalCode: string | null;
};

function extractPlaceDetails(place: google.maps.places.Place): PlaceDetails {
  const components = place.addressComponents ?? [];
  const getLong = (type: string): string | null => {
    const comp = components.find((c) => c.types.includes(type));
    return comp?.longText ?? null;
  };
  const getShort = (type: string): string | null => {
    const comp = components.find((c) => c.types.includes(type));
    return comp?.shortText ?? null;
  };

  const streetNumber = getLong("street_number");
  const route = getLong("route");
  let streetLine1: string | null = null;
  if (streetNumber && route) streetLine1 = `${streetNumber} ${route}`;
  else if (route) streetLine1 = route;

  const countryLong = getLong("country");
  const countryCode = getShort("country");
  const regionLong = getLong("administrative_area_level_1");
  const regionShortRaw = getShort("administrative_area_level_1");
  let regionCode: string | null = null;
  if (regionShortRaw && countryCode) {
    regionCode = regionShortRaw.includes("-")
      ? regionShortRaw.toUpperCase()
      : `${countryCode}-${regionShortRaw}`.toUpperCase();
  }

  const cityLong = getLong("locality") ?? getLong("administrative_area_level_2");

  return {
    formattedAddress: place.formattedAddress ?? "",
    placeId: place.id ?? "",
    lat: place.location?.lat() ?? null,
    lng: place.location?.lng() ?? null,
    streetLine1,
    city: cityLong,
    region: regionLong,
    country: countryLong,
    cityCode: null,
    regionCode,
    countryCode,
    postalCode: getLong("postal_code"),
  };
}

type Props = {
  value: string;
  action: (v: string) => void;
  placeholder: string;
  language?: "fr" | "en";
  regionBias?: string;
  onSelect?: (v: string) => void;
  onPlaceSelect?: (details: PlaceDetails) => void;
  onClear?: () => void;
  showClearButton?: boolean;
  hideIcon?: boolean;
  autoFocus?: boolean;
  inputClassName?: string;
  dropdownInline?: boolean;
  ariaLabel?: string;
  /**
   * Si défini, le composant fait un fetch silencieux au mount et auto-sélectionne
   * la première suggestion qui matche exactement (case-insensitive).
   * Si pas de match exact, la dropdown s'ouvre normalement pour laisser choisir.
   */
  autoSelectIfPrefilled?: string | null;
  /**
   * D178 — **RESTREINT les propositions à ce pays** (ISO alpha-2). À ne pas
   * confondre avec `regionBias`, qui ne fait que *pencher* : une recherche de
   * trajet doit pouvoir sortir du pays, un champ « ta ville » non.
   *
   * Le paramètre de l'API Places (new) est `includedRegionCodes` — doc
   * officielle consultée le 04/12/2026 : *« Array of up to 15 two-character
   * country codes »*, format ccTLD, donc en minuscules.
   */
  restrictToCountry?: string | null;
  /**
   * D178 — les types de lieux proposés. Défaut : villes et aéroports, ce que la
   * recherche de trajets veut. `villes` pour un lieu de VIE — *un aéroport n'est
   * pas un domicile* — et `pays` pour le champ qui filtre la ville.
   */
  genreDeLieu?: "villesEtAeroports" | "villes" | "pays";
};

/**
 * Les mêmes listes que le relais serveur (`places.rules.ts`), parce que les deux
 * fronts doivent proposer les mêmes lieux : le site passe par la bibliothèque du
 * navigateur (clé restreinte par référent, A211), le téléphone par le relais
 * (clé serveur) — **deux transports, un seul résultat attendu**.
 */
const TYPES_PAR_GENRE = {
  villesEtAeroports: ["locality", "airport"],
  villes: ["locality"],
  pays: ["country"],
} as const;

export default function CityAutocomplete({
                                           value,
                                           action,
                                           placeholder,
                                           language = "fr",
                                           regionBias,
                                           onSelect,
                                           onPlaceSelect,
                                           onClear,
                                           showClearButton = true,
                                           hideIcon = false,
                                           autoFocus = false,
                                           inputClassName = "",
                                           dropdownInline = false,
                                           ariaLabel,
                                           autoSelectIfPrefilled = null,
                                           restrictToCountry = null,
                                           genreDeLieu = "villesEtAeroports",
                                         }: Props) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<google.maps.places.PlacePrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const hasSelectedRef = useRef(false);
  const hasInteractedRef = useRef(false);
  const hasAutoSelectedRef = useRef(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const outsideClickEnabled = open && !dropdownInline;
  useOnClickOutside(wrapRef, () => setOpen(false), outsideClickEnabled);

  const canQuery = useMemo(() => value.trim().length >= 2, [value]);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  const select = useCallback(
    async (p: google.maps.places.PlacePrediction) => {
      /*
       * Libellé normalisé « Ville, Pays » — en DEUX temps, parce que la prédiction seule ne
       * suffit pas (recette manuelle du 18/09/2026, captures « paris » / « kinsha ») :
       *
       * Le script Google est chargé avec `region=FR`, et Google OMET le pays de la région dans
       * ses prédictions : « Kinshasa · République démocratique du Congo », mais « Paris » avec un
       * sous-titre VIDE, et « Paris-Beauvais (BVA) · Route de l'Aéroport, Tillé » — une LOCALITÉ
       * en dernière position, pas un pays. L'ancien code prenait « le dernier segment du
       * sous-titre » pour le pays : rien à rétablir sur « Paris », et « …, Tillé » sur un
       * aéroport français.
       *
       * 1. IMMÉDIAT (le champ et `onSelect` ne doivent pas attendre le réseau) : un libellé
       *    provisoire. Sous-titre vide → le pays omis est PAR CONSTRUCTION celui de la région du
       *    chargeur, la France (« France » s'écrit pareil en fr et en en).
       * 2. EXACT (après coup) : le pays lu dans `addressComponents` — même langue et même
       *    graphie que les prédictions Google, tous cas couverts, aéroports compris. Le champ
       *    est raffiné par `action(...)` seul : `onSelect` n'est PAS rejoué (il a pu fermer un
       *    plein écran ou déclencher une navigation). Le serveur, lui, ne lit que le premier
       *    segment avant la virgule (`placeSearchTerm`, ANO-WEB-13) : les deux formes cherchent
       *    pareil.
       *
       * Coût assumé : un appel Place Details par sélection, même sans `onPlaceSelect`. Il clôt
       * la session d'autocomplétion (le jeton posé par `fetchAutocompleteSuggestions` suit le
       * `toPlace()`), ce que la tarification par session de Google attend de toute façon.
       */
      const main = p.mainText?.text ?? "";
      const secondary = p.secondaryText?.text ?? "";
      const dernierSegment = secondary.split(",").map((x) => x.trim()).filter(Boolean).pop() ?? "";
      const paysProvisoire = dernierSegment || "France";
      const label = main
        ? paysProvisoire !== main
          ? `${main}, ${paysProvisoire}`
          : main
        : (p.text?.text ?? "");
      hasSelectedRef.current = true;

      action(label);
      onSelect?.(label);
      setOpen(false);
      setItems([]);
      setHighlightedIndex(-1);

      try {
        const place = p.toPlace();
        await place.fetchFields({
          fields: ["formattedAddress", "location", "addressComponents"],
        });
        const details = extractPlaceDetails(place);
        const pays = details.country;
        const labelExact = main && pays && pays !== main ? `${main}, ${pays}` : label;
        // `action` seul : le texte du champ se corrige (« …, Tillé » → « …, France »), sans
        // rejouer `onSelect` ni rouvrir la liste (`hasSelectedRef` reste posé).
        if (labelExact !== label) action(labelExact);
        onPlaceSelect?.(details);
      } catch (err) {
        console.error("[CityAutocomplete] fetchFields failed:", err);
        onPlaceSelect?.({
          formattedAddress: label,
          placeId: p.placeId ?? "",
          lat: null,
          lng: null,
          streetLine1: null,
          city: null,
          region: null,
          country: null,
          cityCode: null,
          regionCode: null,
          countryCode: null,
          postalCode: null,
        });
      }

      sessionTokenRef.current = null;
    },
    [action, onSelect, onPlaceSelect]
  );

  useEffect(() => {
    let alive = true;

    if (!canQuery) {
      setItems([]);
      setLoading(false);
      setOpen(false);
      setHighlightedIndex(-1);
      hasSelectedRef.current = false;
      return () => {
        alive = false;
      };
    }

    if (hasSelectedRef.current) return;

    const timer = setTimeout(() => {
      (async () => {
        try {
          setLoading(true);
          const places = await loadPlacesLibrary({
            language,
            ...(regionBias ? { region: regionBias } : {}),
          });
          const { AutocompleteSuggestion, AutocompleteSessionToken } = places;

          if (!sessionTokenRef.current) {
            sessionTokenRef.current = new AutocompleteSessionToken();
          }

          const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: value,
            language,
            // Villes et aéroports par défaut : plus de « Paris 13 », de rues ni
            // de POI. D178 — `villes` ou `pays` selon ce que l'écran demande.
            includedPrimaryTypes: [...TYPES_PAR_GENRE[genreDeLieu]],
            ...(regionBias ? { region: regionBias } : {}),
            // D178 — RESTRICTION et non biais : un champ « ta ville » filtré par
            // le pays choisi ne doit pas proposer un autre pays, même en second.
            ...(restrictToCountry && restrictToCountry.trim().length === 2
              ? { includedRegionCodes: [restrictToCountry.trim().toLowerCase()] }
              : {}),
            sessionToken: sessionTokenRef.current,
          });

          const preds = (suggestions ?? [])
            .map((s) => s.placePrediction)
            .filter(Boolean) as google.maps.places.PlacePrediction[];

          if (!alive) return;

          const top = preds.slice(0, 8);
          setItems(top);
          setHighlightedIndex(-1);

          // ✨ AUTO-SELECT au mount si match exact avec valeur préremplie
          if (
            autoSelectIfPrefilled &&
            !hasAutoSelectedRef.current &&
            !hasInteractedRef.current &&
            top.length > 0
          ) {
            const target = autoSelectIfPrefilled.toLowerCase().trim();
            const exactMatch = top.find(
              (p) => (p.mainText?.text ?? "").toLowerCase().trim() === target
            );
            if (exactMatch) {
              hasAutoSelectedRef.current = true;
              select(exactMatch).catch(() => {});
              return; // Ne pas ouvrir la dropdown
            }
          }

          // Un brouillon hydraté (accueil → /search, puce corridor) n'est PAS une
          // interaction : la liste ne s'ouvre que si l'utilisateur a touché le champ
          // (focus ou saisie) — les suggestions restent prêtes pour son premier focus.
          if (hasInteractedRef.current) {
            setOpen(top.length > 0);
          }
        } catch (err) {
          console.warn("[CityAutocomplete] suggestions indisponibles :", err);
          if (!alive) return;
          setItems([]);
          setOpen(false);
        } finally {
          if (!alive) return;
          setLoading(false);
        }
      })().catch(() => {});
    }, 220);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // D178 — `restrictToCountry` et `genreDeLieu` sont dans les dépendances :
    // sans eux, changer de pays laisserait la liste de l'ancien pays à l'écran.
    // *Un filtre absent des dépendances est un filtre qui s'applique au
    // prochain caractère tapé*, ce qui se lit comme une lenteur et non comme un
    // défaut.
  }, [value, canQuery, language, regionBias, restrictToCountry, genreDeLieu, autoSelectIfPrefilled, select]);

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      setItems([]);
      setOpen(false);
      setHighlightedIndex(-1);
      hasSelectedRef.current = false;
      hasInteractedRef.current = false;
      hasAutoSelectedRef.current = false;
      sessionTokenRef.current = null;

      if (onClear) onClear();
      else action("");
      inputRef.current?.focus();
    },
    [action, onClear]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!open || items.length === 0) {
        if (e.key === "Escape") inputRef.current?.blur();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIndex((i) => (i < items.length - 1 ? i + 1 : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIndex((i) => (i > 0 ? i - 1 : items.length - 1));
      } else if (e.key === "Enter" && highlightedIndex >= 0) {
        e.preventDefault();
        select(items[highlightedIndex]);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        setHighlightedIndex(-1);
      }
    },
    [open, items, highlightedIndex, select]
  );

  const handleFocus = useCallback(() => {
    hasInteractedRef.current = true;
    if (canQuery && items.length > 0 && !hasSelectedRef.current) {
      setOpen(true);
    }
  }, [canQuery, items.length]);

  const shouldShowDropdown = open && items.length > 0;

  const dropdown = shouldShowDropdown && (
    <div
      role="listbox"
      className={[
        dropdownInline
          ? "relative z-[400] mt-2 w-full"
          : "absolute left-0 right-0 top-full z-[400] mt-3",
        "max-h-72 overflow-auto rounded-2xl bg-white shadow-xl",
        "dark:bg-slate-950 dark:ring-1 dark:ring-slate-800",
      ].join(" ")}
    >
      {items.map((p, idx) => {
        const title = p.mainText?.text ?? p.text?.text ?? "";
        // Sous-titre vide = Google a omis le pays de la région du chargeur (FR) : on l'affiche,
        // pour que « Paris · France » et « Kinshasa · République démocratique du Congo » se
        // lisent pareil. Un sous-titre non vide est laissé tel quel — pour un lieu français il
        // porte la localité (« Orly »), une information juste, simplement sans pays.
        const subtitle = p.secondaryText?.text || "France";
        const isHighlighted = idx === highlightedIndex;
        return (
          <button
            key={p.placeId ?? `${title}-${idx}`}
            type="button"
            role="option"
            aria-selected={isHighlighted}
            onClick={() => select(p)}
            onMouseEnter={() => setHighlightedIndex(idx)}
            className={[
              "flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors",
              isHighlighted ? "bg-slate-50 dark:bg-slate-900" : "hover:bg-slate-50 dark:hover:bg-slate-900",
              idx === 0 ? "rounded-t-2xl" : "",
              idx === items.length - 1 ? "rounded-b-2xl" : "",
            ].join(" ")}
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">{title}</div>
              {subtitle && (
                <div className="truncate text-sm text-slate-500 dark:text-slate-400">{subtitle}</div>
              )}
            </div>
            <ChevronRight className="shrink-0 text-slate-300 dark:text-slate-600" size={18} />
          </button>
        );
      })}
    </div>
  );

  const showClear = showClearButton && value.length > 0;

  return (
    <div ref={wrapRef} className="relative z-[20]">
      <div className="flex items-center gap-3">
        {!hideIcon && (
          <MapPin className="shrink-0 text-slate-400 dark:text-slate-500" size={18} aria-hidden />
        )}
        <input
          ref={inputRef}
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => {
            hasSelectedRef.current = false;
            hasInteractedRef.current = true;
            action(e.target.value);
          }}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={ariaLabel ?? placeholder}
          aria-expanded={shouldShowDropdown}
          aria-autocomplete="list"
          role="combobox"
          className={[
            "w-full bg-transparent text-slate-900 outline-none placeholder:text-slate-400 dark:text-white dark:placeholder:text-slate-500",
            "text-base md:text-sm",
            inputClassName,
          ].join(" ")}
        />
        {loading && (
          <Loader2 className="shrink-0 animate-spin text-slate-400 dark:text-slate-500" size={16} aria-hidden />
        )}
        {showClear && !loading && (
          <button
            type="button"
            onClick={handleClear}
            onMouseDown={(e) => e.preventDefault()}
            aria-label="Effacer"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X size={12} strokeWidth={2.5} />
          </button>
        )}
      </div>
      {dropdown}
    </div>
  );
}
