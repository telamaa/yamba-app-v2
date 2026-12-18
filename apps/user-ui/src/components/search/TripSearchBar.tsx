"use client";

import React, { useCallback, useState } from "react";
import { ArrowLeftRight, MapPin, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePersistedFormState } from "@/hooks/usePersistedFormState";
import { useScrollThreshold } from "@/hooks/useScrollThreshold";
import AppContainer from "@/components/layout/AppContainer";
import CityAutocomplete from "./CityAutocomplete";
import MobileSearchExperience from "./MobileSearchExperience";
import SmartDatePicker, { type DateValue } from "@/components/ui/SmartDatePicker";
import { HAUTEUR_D_EN_TETE } from "@/lib/layout/largeur-de-page";
import { useUiPreferences } from "@/components/providers/UiPreferencesProvider";

type Mode = "expanded" | "compact" | "auto";

export type TripSearchValue = {
  from: string;
  to: string;
  dateValue: DateValue | null;
};

type Props = {
  /**
   * Mode d'affichage de la search bar.
   *  - "expanded" : version large avec labels (hero au repos)
   *  - "compact" : version compacte sans labels (header au scroll)
   *  - "auto" : ancien comportement basé sur le scroll (page search legacy)
   */
  mode?: Mode;
  /** [Mode "auto"] Si true, la barre s'ajuste au scroll (sticky + compact). */
  stickyOnScroll?: boolean;
  /** [Mode "auto"] Active uniquement le mode compact au scroll sans sticky. */
  forceCompactOnScroll?: boolean;
  /** [Mode "auto"] Désactive le mode compact même quand sticky est activé. */
  disableCompact?: boolean;
  /**
   * Callback appelé au clic sur le bouton Search.
   * Reçoit le snapshot des valeurs actuelles (from, to, dateValue).
   * Si non fourni, le bouton se contente de logger en console.
   */
  onSearchAction?: (value: TripSearchValue) => void;
  /**
   * Classes ajoutées aux DEUX enveloppes (desktop sticky + carte mobile) —
   * ex. une marge négative pour chevaucher le hero de l'accueil. Une marge
   * sur un élément sticky ne change pas son point de collage.
   */
  wrapperClassName?: string;
};

type FocusedField = "from" | "to" | "date" | null;

/**
 * Le brouillon de recherche vit en `sessionStorage` sous UNE clé, partagée entre la barre
 * (accueil, page de résultats) et la page de résultats elle-même : ce que le visiteur a saisi
 * sur l'accueil est ce que `/search` interroge en arrivant (recette 01-WEB 5.1, WEB-ACC-9).
 */
export const TRIP_SEARCH_STORAGE_KEY = "trip-search";

export const initialSearchDraft: TripSearchValue = {
  from: "",
  to: "",
  dateValue: null,
};

export const SEARCH_VERSION = 2;
const SCROLL_THRESHOLD = 120;
const HEADER_HEIGHT = HAUTEUR_D_EN_TETE;

const CITY_AUTOCOMPLETE_NORMAL_CLASSES =
  "[&_input]:h-6 [&_input]:text-sm [&_input]:leading-6";
const CITY_AUTOCOMPLETE_COMPACT_CLASSES =
  "[&_input]:h-5 [&_input]:text-corps [&_input]:leading-5";

export default function TripSearchBar({
                                        mode = "expanded",
                                        stickyOnScroll = false,
                                        forceCompactOnScroll = false,
                                        disableCompact = false,
                                        onSearchAction,
                                        wrapperClassName = "",
                                      }: Props) {
  const t = useTranslations("common");
  /**
   * ⛔ R72 ⑤ — deux lignes écrivaient `locale === "fr" ? "fr" : "en"` pour
   * rétrécir `string` à l'union des deux langues. Ce rétrécissement a UN
   * domicile (`UiPreferencesProvider`, `useLocale() as UiLang`) : *chaque
   * auteur qui le refait tranche à nouveau une question déjà tranchée* (D110).
   */
  const { lang: langue } = useUiPreferences();

  const [draft, setDraft] = usePersistedFormState<TripSearchValue>(
    TRIP_SEARCH_STORAGE_KEY,
    initialSearchDraft,
    { version: SEARCH_VERSION }
  );

  const [focused, setFocused] = useState<FocusedField>(null);
  const [swapRotation, setSwapRotation] = useState(0);
  const isScrolled = useScrollThreshold(SCROLL_THRESHOLD);

  const isCompact =
    mode === "compact"
      ? true
      : mode === "expanded"
        ? false
        : !disableCompact &&
        (stickyOnScroll || forceCompactOnScroll) &&
        isScrolled;

  const useSticky = mode === "auto" && stickyOnScroll;

  // ── Handlers ──

  const setFrom = useCallback(
    (v: string) => setDraft((d) => ({ ...d, from: v })),
    [setDraft]
  );
  const setTo = useCallback(
    (v: string) => setDraft((d) => ({ ...d, to: v })),
    [setDraft]
  );
  const setDateValue = useCallback(
    (v: DateValue | null) => setDraft((d) => ({ ...d, dateValue: v })),
    [setDraft]
  );

  const clearFrom = useCallback(
    () => setDraft((d) => ({ ...d, from: "" })),
    [setDraft]
  );
  const clearTo = useCallback(
    () => setDraft((d) => ({ ...d, to: "" })),
    [setDraft]
  );

  const handleSwap = useCallback(() => {
    setSwapRotation((r) => r + 180);
    setDraft((d) => ({ ...d, from: d.to, to: d.from }));
  }, [setDraft]);

  const onSearch = useCallback(() => {
    const snapshot: TripSearchValue = {
      from: draft.from,
      to: draft.to,
      dateValue: draft.dateValue,
    };

    if (onSearchAction) {
      onSearchAction(snapshot);
    } else {
      // Comportement par défaut : log (utilisé en standalone, ex: homepage)
      console.log("[TripSearchBar] Search:", snapshot);
    }
  }, [draft, onSearchAction]);

  const cityAutocompleteWrapperClasses = isCompact
    ? CITY_AUTOCOMPLETE_COMPACT_CLASSES
    : CITY_AUTOCOMPLETE_NORMAL_CLASSES;

  return (
    <>
      {/* ── Mobile version ── */}
      {/* `relative z-10` : la carte doit peindre AU-DESSUS d'un hero `relative`
          qu'elle chevauche (marge négative de l'accueil) — sans lui, le hero la recouvre */}
      <AppContainer className={`relative z-10 md:hidden ${wrapperClassName}`}>
        <MobileSearchExperience
          mode="card"
          from={draft.from}
          to={draft.to}
          dateValue={draft.dateValue}
          onFromChange={setFrom}
          onToChange={setTo}
          onDateValueChange={setDateValue}
          onSearch={onSearch}
        />
      </AppContainer>

      {/* ── Desktop version ── */}
      <div
        className={[
          "hidden md:block",
          wrapperClassName,
          useSticky ? "sticky z-[90]" : "",
          useSticky && isScrolled
            ? "border-b border-slate-200/60 bg-white/95 py-3 shadow-sm backdrop-blur-xl backdrop-saturate-150 dark:border-slate-800/60 dark:bg-slate-950/95"
            : "",
          "transition-all duration-200",
        ].join(" ")}
        style={useSticky ? { top: HEADER_HEIGHT } : undefined}
      >
        <AppContainer className={isCompact ? "py-1" : "py-0"}>
          <div
            className={[
              "relative overflow-visible rounded-2xl",
              "border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950",
              isCompact ? "shadow-sm" : "shadow-sm",
              "transition-all duration-300 ease-out",
            ].join(" ")}
          >
            <div className="relative grid items-stretch overflow-visible grid-cols-[1fr_36px_1fr_1fr_auto]">
              <FieldWrapper
                isFocused={focused === "from"}
                position="first"
                onFocusCapture={() => setFocused("from")}
                onBlurCapture={() => setFocused(null)}
                isCompact={isCompact}
              >
                {!isCompact && (
                  <FieldLabel
                    active={focused === "from"}
                    icon={<MapPin size={12} strokeWidth={2.5} />}
                    label={t("fields.from")}
                  />
                )}
                <div
                  className={[
                    isCompact ? "" : "mt-1",
                    cityAutocompleteWrapperClasses,
                  ].join(" ")}
                >
                  <CityAutocomplete
                    value={draft.from}
                    action={setFrom}
                    onClear={clearFrom}
                    hideIcon
                    placeholder={t("placeholders.cityFrom")}
                    language={langue}
                  />
                </div>
              </FieldWrapper>

              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label={t("actions.swap")}
                  className={[
                    "inline-flex items-center justify-center rounded-full",
                    "border border-slate-200 bg-white text-slate-500",
                    "hover:border-mango hover:text-mango",
                    "dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400",
                    "dark:hover:border-mango dark:hover:text-mango-on-dark",
                    "transition-all duration-300 ease-out",
                    isCompact ? "h-9 w-9" : "h-9 w-9",
                  ].join(" ")}
                  style={{ transform: `rotate(${swapRotation}deg)` }}
                >
                  <ArrowLeftRight size={isCompact ? 12 : 14} strokeWidth={2} />
                </button>
              </div>

              <FieldWrapper
                isFocused={focused === "to"}
                position="middle"
                onFocusCapture={() => setFocused("to")}
                onBlurCapture={() => setFocused(null)}
                showSeparator={focused !== "to" && focused !== "from"}
                isCompact={isCompact}
              >
                {!isCompact && (
                  <FieldLabel
                    active={focused === "to"}
                    icon={<MapPin size={12} strokeWidth={2.5} />}
                    label={t("fields.to")}
                  />
                )}
                <div
                  className={[
                    isCompact ? "" : "mt-1",
                    cityAutocompleteWrapperClasses,
                  ].join(" ")}
                >
                  <CityAutocomplete
                    value={draft.to}
                    action={setTo}
                    onClear={clearTo}
                    hideIcon
                    placeholder={t("placeholders.cityTo")}
                    language={langue}
                  />
                </div>
              </FieldWrapper>

              <FieldWrapper
                isFocused={focused === "date"}
                position="middle"
                onFocusCapture={() => setFocused("date")}
                onBlurCapture={() => setFocused(null)}
                showSeparator={focused !== "date" && focused !== "to"}
                isCompact={isCompact}
              >
                <SmartDatePicker
                  value={draft.dateValue}
                  onChangeAction={setDateValue}
                  triggerVariant="enriched"
                  showLabel={!isCompact}
                />
              </FieldWrapper>

              <div
                className={[
                  "flex items-center transition-all duration-300 ease-out",
                  isCompact ? "pr-2" : "pr-3",
                ].join(" ")}
              >
                <button
                  type="button"
                  onClick={onSearch}
                  aria-label={t("actions.search")}
                  className={[
                    "inline-flex items-center justify-center gap-2 rounded-xl",
                    "bg-mango text-slate-950 font-semibold",
                    "hover:bg-mango-hover active:bg-mango-active",
                    "transition-all duration-300 ease-out",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-mango/40 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950",
                    isCompact ? "h-8 px-3 text-xs" : "h-11 px-4 text-corps",
                  ].join(" ")}
                >
                  <Search size={isCompact ? 13 : 16} strokeWidth={2.5} />
                  <span className="hidden lg:inline">{t("actions.search")}</span>
                </button>
              </div>
            </div>
          </div>
        </AppContainer>
      </div>
    </>
  );
}

// ── Sub-components ──

function FieldWrapper({
                        children,
                        isFocused,
                        position,
                        onFocusCapture,
                        onBlurCapture,
                        showSeparator = false,
                        isCompact = false,
                      }: {
  children: React.ReactNode;
  isFocused: boolean;
  position: "first" | "middle" | "last";
  onFocusCapture: () => void;
  onBlurCapture: () => void;
  showSeparator?: boolean;
  isCompact?: boolean;
}) {
  return (
    <div
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
      className={[
        "relative transition-all duration-300 ease-out",
        isCompact ? "flex items-center px-3 py-1.5" : "px-4 py-3",
        isFocused
          ? "bg-mango/[0.04] dark:bg-mango/[0.05]"
          : "hover:bg-slate-50/60 dark:hover:bg-slate-900/40",
        position === "first" ? "rounded-l-2xl" : "",
      ].join(" ")}
    >
      {showSeparator && (
        <div
          aria-hidden
          className="absolute left-0 top-1/2 h-1/2 w-px -translate-y-1/2 bg-slate-200/60 dark:bg-white/[0.06]"
        />
      )}

      {isFocused && (
        <div
          aria-hidden
          className={[
            "pointer-events-none absolute inset-0 ring-1 ring-inset ring-mango/30",
            position === "first" ? "rounded-l-2xl" : "",
          ].join(" ")}
        />
      )}

      {isCompact ? (
        <div className="relative w-full">{children}</div>
      ) : (
        <div className="relative">{children}</div>
      )}
    </div>
  );
}

function FieldLabel({
                      active,
                      label,
                      icon,
                    }: {
  active: boolean;
  label: string;
  icon?: React.ReactNode;
}) {
  return (
    <div
      className={[
        "flex items-center gap-1.5 text-xs font-semibold transition-colors",
        active
          ? "text-amber-700 dark:text-mango-on-dark"
          : "text-slate-500 dark:text-slate-400",
      ].join(" ")}
    >
      {icon}
      <span>{label}</span>
    </div>
  );
}
