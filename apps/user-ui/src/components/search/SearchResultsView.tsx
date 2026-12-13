"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { usePersistedFormState } from "@/hooks/usePersistedFormState";
import { PRICING_EXAMPLE_PARAMS } from "@/lib/pricing-example";
import TripSearchBar, { initialSearchDraft, SEARCH_VERSION, TRIP_SEARCH_STORAGE_KEY, type TripSearchValue } from "./TripSearchBar";
import TripResultCard from "./TripResultCard";
import TripResultCardMobile from "./TripResultCardMobile";
import TransportModeTabs from "./TransportModeTabs";
import SearchFiltersSidebar from "./SearchFiltersSidebar";
import MobileSearchExperience from "./MobileSearchExperience";
import TripSearchBarSkeleton from "./TripSearchBarSkeleton";
import MobileSearchExperienceSkeleton from "./MobileSearchExperienceSkeleton";
import SavedRouteCTA from "@/components/saved-routes/SavedRouteCTA";
import { Skeleton } from "@/components/ui/Skeleton";
import { useTripsSearch } from "@/hooks/useTripsSearch";
import { useSearchFacets } from "@/hooks/useSearchFacets";
import type {
  DepartureTimeBucket,
  SearchFamily,
  SortOption,
  TransportMode,
} from "./search-results.types";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { conteneurDePage, HAUTEUR_D_EN_TETE } from "@/lib/layout/largeur-de-page";
import { CIBLE_TACTILE } from "@/lib/boutons/cible-tactile";

type FilterMode = "all" | TransportMode;

/**
 * D237 — LES DEUX DÉFAUTS PORTENT UN NOM, comme sur le téléphone. Le littéral
 * était écrit à plusieurs endroits, et c'est ainsi que la pastille « filtres
 * actifs » a gardé l'ancien défaut (`earliest`) après que D80 l'eut changé en
 * `relevance` : elle était allumée en permanence.
 *
 * *Un défaut recopié n'est pas un défaut : c'est trois défauts qui vont
 * diverger.*
 */
const TRI_PAR_DEFAUT: SortOption = "relevance";
const MODE_PAR_DEFAUT: FilterMode = "all";

const HEADER_HEIGHT = HAUTEUR_D_EN_TETE;
const SEARCH_BAR_FIXED_HEIGHT = 96;
const SIDEBAR_TOP = HEADER_HEIGHT + SEARCH_BAR_FIXED_HEIGHT + 16;

/**
 * D130 1B — CE QUI SUIT LA GRILLE DÉCIDE DE LA HAUTEUR DU PANNEAU.
 *
 * Un élément collant ne peut pas sortir de son bloc conteneur : quand le bas
 * de la grille arrive, il est POUSSÉ vers le haut et passe derrière la barre
 * de recherche fixe. Démonstration par les nombres, mesurés dans le DOM le
 * 29/11 (1440 × 900) : grille 898 px à 337 px du haut, 112 px de contenu
 * SOUS elle, page 1347 px, donc 447 px de défilement ; le panneau reste collé
 * tant que `basDeGrille − hauteurPanneau ≥ SIDEBAR_TOP`, soit jusqu'à 359 px
 * de défilement. **Il manquait exactement 88 px = 112 − 24.**
 *
 * Et AGRANDIR le conteneur ne corrige rien : chaque pixel ajouté à la grille
 * ajoute un pixel à la page, donc un pixel de défilement. L'algèbre le dit —
 * le premier correctif de ce lot, une `min-height` sur la grille, a été
 * MESURÉ INERTE avant d'être remplacé par celui-ci. Ce qui se règle, c'est la
 * HAUTEUR du panneau : il doit tenir dans la fenêtre MOINS ce qui suit la
 * grille, sinon il n'a pas de quoi rester en place jusqu'au bout.
 */
const ESPACE_SOUS_LA_GRILLE = 112;
const WEIGHT_STORAGE_KEY = "yamba.search.weightKg";

/**
 * D99 3B/3C — le colis SUPPOSÉ tant que l'Expéditeur n'a rien choisi.
 *
 * C'est le colis de RÉFÉRENCE de la recherche (2 kg), celui-là même que la
 * projection de prix utilise pour son exemple : une seule valeur pour les
 * deux, sinon la carte et son aperçu parleraient de deux colis différents.
 *
 * Il part au serveur en `estimateKg`, qui enrichit SANS filtrer — un poids
 * supposé n'a pas à retirer des trajets d'une page qui annonce les montrer
 * tous. Dès que l'Expéditeur touche le curseur, `weightKg` prend le relais et
 * retrouve ses deux pouvoirs : filtrer sur la capacité, et trier.
 */
const DEFAULT_ESTIMATE_KG = PRICING_EXAMPLE_PARAMS.exampleWeightKg;


const PAGE_SIZE = 10;

// ─── Skeletons inline ────────────────────────────────

function TransportModeTabsSkeleton() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex gap-1.5">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-9 w-20 rounded-full" />
        ))}
      </div>
      <Skeleton className="hidden h-4 w-20 rounded-md md:block" />
    </div>
  );
}

function SearchFiltersSidebarSkeleton() {
  return (
    <aside className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800/80 dark:bg-slate-900">
      {/* En-tête 44 px, bandeau teinté — comme le vrai */}
      <div className="flex min-h-[44px] items-center justify-between border-b border-slate-100 bg-slate-50/50 px-5 py-2.5 dark:border-slate-800/60 dark:bg-slate-950/40">
        <Skeleton className="h-4 w-20 rounded-md" />
      </div>
      <div className="space-y-5 px-5 py-4">
        {/* Tri : 3 options (la 2e a un sous-titre) */}
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex items-center justify-between gap-3 px-2 py-2">
              <div className="flex items-center gap-3">
                <Skeleton className="h-3.5 w-3.5 rounded-full" />
                <div className="space-y-1">
                  <Skeleton className="h-4 w-32 rounded-md" />
                  {index === 1 && <Skeleton className="h-3 w-24 rounded-md" />}
                </div>
              </div>
              <Skeleton className="h-4 w-4 rounded-md" />
            </div>
          ))}
        </div>
        {/* Confiance : 2 lignes (les compteurs à 0 sont masqués) */}
        <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800/60">
          <Skeleton className="h-3 w-28 rounded-md" />
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="flex items-center justify-between gap-3 px-2 py-1.5">
              <div className="flex items-center gap-3">
                <Skeleton className="h-3.5 w-3.5 rounded-sm" />
                <Skeleton className="h-4 w-28 rounded-md" />
              </div>
              <Skeleton className="h-4 w-4 rounded-md" />
            </div>
          ))}
        </div>
        {/* Votre colis : libellé + poids, curseur, hint */}
        <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800/60">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-20 rounded-md" />
            <Skeleton className="h-4 w-10 rounded-md" />
          </div>
          <Skeleton className="h-1.5 w-full rounded-full" />
          <Skeleton className="h-3 w-5/6 rounded-md" />
        </div>
        {/* Familles : 8 chips */}
        <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800/60">
          <Skeleton className="h-3 w-44 rounded-md" />
          <div className="flex flex-wrap gap-1.5">
            {["w-36", "w-40", "w-44", "w-44", "w-40", "w-36", "w-40", "w-40"].map((w, index) => (
              <Skeleton key={index} className={`h-9 rounded-full ${w}`} />
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}

/* D99 ter — un squelette est une PROMESSE : il dessine la carte qui va
   arriver. Les deux ci-dessous dessinaient encore la carte d'AVANT D99 —
   bandes peintes en en-tête et en pied, et un bloc prix « au kilo » avec son
   libellé, sa capacité, son filet pointillé et sa ligne d'exemple. D99 a
   aplati la carte (plus aucune bande : la carte entière est un seul lien) et
   remplacé le prix au kilo par le TOTAL suivi d'une mention. Le squelette
   annonçait donc une mise en page que le chargement démentait, et chaque
   résultat « sautait » à l'arrivée des données.
   C'est mot pour mot la leçon de D93 sur `HeaderSkeleton` : toute règle
   écrite dans la vraie branche doit être écrite dans la branche de
   chargement, sans quoi elle ne protège qu'un écran sur deux. */
function TripResultCardSkeletonMobile() {
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800/80 dark:bg-slate-900">
      {/* En-tête : pastille transport + date, et le cœur à droite (h-9 = la
          cible tactile de 44 px de la vraie carte). Aucune bordure, aucun
          fond : la carte est plate. */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Skeleton className="h-[26px] w-14 rounded-full" />
          <Skeleton className="h-3 w-20 rounded-md" />
        </div>
        <Skeleton className="h-9 w-9 rounded-full" />
      </div>

      <div className="px-3.5 py-3">
        <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-start gap-2">
          {/* Départ : ville (14 px), pays (10 px), heure (12 px) */}
          <div className="space-y-1">
            <Skeleton className="h-3.5 w-12 rounded-md" />
            <Skeleton className="h-2.5 w-14 rounded-md" />
            <Skeleton className="h-3 w-10 rounded-md" />
          </div>
          {/* Trajet : durée, ligne, escales */}
          <div className="flex flex-col items-center gap-1 pt-1">
            <Skeleton className="h-2.5 w-8 rounded-md" />
            <Skeleton className="h-px w-full rounded-md" />
            <Skeleton className="h-2 w-10 rounded-md" />
          </div>
          {/* Arrivée : même gabarit, aligné à droite */}
          <div className="flex flex-col items-end space-y-1">
            <Skeleton className="h-3.5 w-12 rounded-md" />
            <Skeleton className="h-2.5 w-14 rounded-md" />
            <Skeleton className="h-3 w-10 rounded-md" />
          </div>
          {/* Prix : le TOTAL (18 px) puis la mention. Deux lignes, pas quatre. */}
          <div className="flex min-w-[50px] flex-col items-end space-y-1 pt-1">
            <Skeleton className="h-[18px] w-14 rounded-md" />
            <Skeleton className="h-2 w-12 rounded-md" />
          </div>
        </div>
      </div>

      {/* Pied : avatar, nom, note — puis pastille et chevron. Plat lui aussi. */}
      <div className="mt-1.5 flex items-center justify-between gap-2 px-3.5 pb-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Skeleton className="h-7 w-7 rounded-full" />
          <div className="space-y-1">
            <Skeleton className="h-3 w-16 rounded-md" />
            <Skeleton className="h-2.5 w-20 rounded-md" />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Skeleton className="h-4 w-10 rounded-md" />
          <Skeleton className="h-4 w-4 rounded-md" />
        </div>
      </div>
    </article>
  );
}

function TripResultCardSkeleton() {
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)] dark:border-slate-800/80 dark:bg-slate-900 dark:shadow-[0_1px_2px_rgba(0,0,0,0.3),0_4px_16px_rgba(0,0,0,0.2)]">
      {/* En-tête : pastille transport + date + cœur (h-8 sur grand écran) */}
      <div className="flex min-h-[44px] items-center gap-3 px-4 pt-3">
        <Skeleton className="h-6 w-16 rounded-full" />
        <Skeleton className="h-3 w-20 rounded-md" />
        <div className="flex-1" />
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>

      <div className="grid items-center gap-4 px-4 py-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:gap-5">
        {/* Départ : le pays est INLINE avec la ville depuis D99 bis — une
            ligne de ville, puis l'heure. Deux lignes, plus trois. */}
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-28 rounded-md" />
          <Skeleton className="h-3.5 w-12 rounded-md" />
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <Skeleton className="h-2.5 w-10 rounded-md" />
          <Skeleton className="h-px w-full rounded-md" />
          <Skeleton className="h-2.5 w-12 rounded-md" />
        </div>
        <div className="flex flex-col items-end space-y-1.5">
          <Skeleton className="h-4 w-28 rounded-md" />
          <Skeleton className="h-3.5 w-12 rounded-md" />
        </div>
        {/* Prix : le gros chiffre (22 px) est le TOTAL, la mention dit pour
            quel colis. Le libellé au-dessus, la capacité et la ligne
            d'exemple ont quitté la carte — ils quittent donc le squelette. */}
        <div className="flex flex-col items-end space-y-1.5">
          <Skeleton className="h-[22px] w-24 rounded-md" />
          <Skeleton className="h-2.5 w-24 rounded-md" />
        </div>
      </div>

      {/* Pied : avatar + nom + note à gauche, catégories et chevron à droite */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 px-4 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Skeleton className="h-8 w-8 rounded-full" />
          <div className="space-y-1">
            <Skeleton className="h-3 w-20 rounded-md" />
            <Skeleton className="h-3 w-32 rounded-md" />
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1">
            <Skeleton className="h-6 w-6 rounded-full" />
            <Skeleton className="h-6 w-6 rounded-full" />
          </div>
          <Skeleton className="h-4 w-4 rounded-md" />
        </div>
      </div>
    </article>
  );
}

// ─── Empty / Error states ────────────────────────────

function EmptyState({
                      onClearFilters,
                      hasFilters,
                    }: {
  onClearFilters: () => void;
  hasFilters: boolean;
}) {
  const t = useTranslations("search");

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-950">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-400">
        <Search size={28} strokeWidth={1.5} />
      </div>
      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
        {t("emptyState.title")}
      </h3>
      <p className="mt-1 max-w-md text-corps text-slate-500 dark:text-slate-400">
        {hasFilters ? t("emptyState.withFilters") : t("emptyState.noResults")}
      </p>
      {hasFilters && (
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-mango px-4 py-2 text-corps font-semibold text-slate-950 transition-colors hover:bg-mango-hover"
        >
          {t("filters.clearAll")}
        </button>
      )}
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("search");

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-6 py-12 text-center dark:border-red-900/40 dark:bg-red-950/20">
      <h3 className="text-base font-semibold text-red-900 dark:text-red-200">
        {t("errorState.title")}
      </h3>
      <p className="mt-1 max-w-md text-corps text-red-700 dark:text-red-300">
        {t("errorState.description")}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-corps font-semibold text-white transition-colors hover:bg-red-700"
      >
        {t("errorState.retry")}
      </button>
    </div>
  );
}

// ─── Main view ───────────────────────────────────────

export default function SearchResultsView() {
  const t = useTranslations("search");
  const tCommon = useTranslations("common");
  const locale = useLocale() as "fr" | "en";

  const [activeMode, setActiveMode] = useState<FilterMode>(MODE_PAR_DEFAUT);
  // D100 1A — le défaut de l'écran est celui du CONTRAT (`relevance`, D80), et
  // il est désormais le même des deux côtés. Il valait `earliest` ici pendant
  // que le serveur appliquait la pertinence : l'écran affirmait un ordre qu'il
  // ne demandait pas.
  const [sort, setSort] = useState<SortOption>(TRI_PAR_DEFAUT);

  const [superTripperOnly, setSuperTripperOnly] = useState(false);
  const [profileVerifiedOnly, setProfileVerifiedOnly] = useState(false);
  const [instantBookingOnly, setInstantBookingOnly] = useState(false);
  const [verifiedTicketOnly, setVerifiedTicketOnly] = useState(false);

  const [selectedDepartureBuckets, setSelectedDepartureBuckets] = useState<DepartureTimeBucket[]>([]);
  // D33 — le filtre « catégorie » legacy est remplacé par le filtre FAMILLE
  const [selectedFamilies, setSelectedFamilies] = useState<SearchFamily[]>([]);
  // D33 V2 — poids du colis (null = référence 2 kg). Mémorisé par navigateur.
  const [weightKg, setWeightKgState] = useState<number | null>(null);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(WEIGHT_STORAGE_KEY);
      const v = raw ? Number(raw) : NaN;
      if (Number.isFinite(v) && v >= 0.5 && v <= 30) setWeightKgState(v);
    } catch {
      /* stockage indisponible : on reste sur la référence */
    }
  }, []);
  const setWeightKg = (v: number | null) => {
    setWeightKgState(v);
    try {
      if (v === null) window.localStorage.removeItem(WEIGHT_STORAGE_KEY);
      else window.localStorage.setItem(WEIGHT_STORAGE_KEY, String(v));
    } catch {
      /* ignore */
    }
  };

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const filtresRef = useRef<HTMLDivElement | null>(null);
  // ANO-WEB-94 — focus piégé dans la fenêtre, rendu au geste de départ à la fermeture.
  useDialogFocus(filtresRef, mobileFiltersOpen);

  /* ANO-WEB-93 — une fenêtre qui s'annonce comme telle se ferme par Échap : sans cela, la promesse
     du `role="dialog"` n'est tenue qu'à moitié (et le clavier n'a aucune porte de sortie). */
  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const surEchap = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileFiltersOpen(false);
    };
    window.addEventListener("keydown", surEchap);
    return () => window.removeEventListener("keydown", surEchap);
  }, [mobileFiltersOpen]);


  // Recette 01-WEB 5.1 (WEB-ACC-9) : le brouillon INTERROGÉ est celui que la barre a mémorisé
  // (même clé de sessionStorage) — en arrivant depuis l'accueil, les résultats correspondent à
  // ce que le visiteur vient de saisir, sans avoir à cliquer « Rechercher » une seconde fois.
  const [searchDraft, setSearchDraft, , draftHydrated] = usePersistedFormState<TripSearchValue>(
    TRIP_SEARCH_STORAGE_KEY,
    initialSearchDraft,
    { version: SEARCH_VERSION }
  );

  const tripsParams = useMemo(
    () => ({
      mode: activeMode,
      from: searchDraft.from || undefined,
      to: searchDraft.to || undefined,
      dateFrom:
        searchDraft.dateValue?.mode === "exact" && searchDraft.dateValue.date
          ? searchDraft.dateValue.date.toISOString()
          : undefined,
      sort,
      superTripper: superTripperOnly,
      profileVerified: profileVerifiedOnly,
      instantBooking: instantBookingOnly,
      verifiedTicket: verifiedTicketOnly,
      families: selectedFamilies,
      weightKg: weightKg ?? undefined,
      // Le poids CHOISI l'emporte ; sinon on fait estimer le colis de référence.
      estimateKg: weightKg === null ? DEFAULT_ESTIMATE_KG : undefined,
      departureBuckets: selectedDepartureBuckets,
      limit: PAGE_SIZE,
      locale,
    }),
    [
      activeMode,
      searchDraft.from,
      searchDraft.to,
      searchDraft.dateValue,
      sort,
      superTripperOnly,
      profileVerifiedOnly,
      instantBookingOnly,
      verifiedTicketOnly,
      selectedFamilies,
      weightKg,
      selectedDepartureBuckets,
      locale,
    ]
  );

  const facetsParams = useMemo(
    () => ({
      mode: activeMode,
      from: searchDraft.from || undefined,
      to: searchDraft.to || undefined,
      dateFrom:
        searchDraft.dateValue?.mode === "exact" && searchDraft.dateValue.date
          ? searchDraft.dateValue.date.toISOString()
          : undefined,
      families: selectedFamilies,
      weightKg: weightKg ?? undefined,
      departureBuckets: selectedDepartureBuckets,
      locale,
    }),
    [
      activeMode,
      searchDraft.from,
      searchDraft.to,
      searchDraft.dateValue,
      selectedFamilies,
      weightKg,
      selectedDepartureBuckets,
      locale,
    ]
  );

  // Attendre le brouillon rechargé : une seule requête, un seul `search_performed`.
  const tripsQuery = useTripsSearch(tripsParams, { enabled: draftHydrated });
  const facetsQuery = useSearchFacets(facetsParams, { enabled: draftHydrated });

  const trips = useMemo(
    () => tripsQuery.data?.pages.flatMap((p) => p.trips) ?? [],
    [tripsQuery.data]
  );
  const totalCount = tripsQuery.data?.pages[0]?.totalCount ?? 0;

  const isPageLoading = tripsQuery.isLoading;
  const isLoadingMore = tripsQuery.isFetchingNextPage;
  const isError = tripsQuery.isError;
  const hasMore = tripsQuery.hasNextPage;

  const hasSearchedRoute = !!(searchDraft.from || searchDraft.to);

  const dynamicTitle = useMemo(() => {
    const hasFrom = !!searchDraft.from;
    const hasTo = !!searchDraft.to;
    const hasExactDate =
      searchDraft.dateValue?.mode === "exact" &&
      !!searchDraft.dateValue.date;

    const dateStr = hasExactDate && searchDraft.dateValue?.date
      ? new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(searchDraft.dateValue.date)
      : "";

    if (hasFrom && hasTo) {
      return t("dynamicTitle.fromTo", { from: searchDraft.from, to: searchDraft.to });
    }
    if (hasFrom) return t("dynamicTitle.fromOnly", { from: searchDraft.from });
    if (hasTo) return t("dynamicTitle.toOnly", { to: searchDraft.to });
    if (dateStr) return t("dynamicTitle.dateOnly", { date: dateStr });
    return t("dynamicTitle.noFilter");
  }, [searchDraft, t, locale]);

  const showHint = !searchDraft.from && !searchDraft.to;

  const toggleFamily = (family: SearchFamily) => {
    setSelectedFamilies((prev) =>
      prev.includes(family) ? prev.filter((item) => item !== family) : [...prev, family]
    );
  };

  const toggleDepartureBucket = (bucket: DepartureTimeBucket) => {
    setSelectedDepartureBuckets((prev) =>
      prev.includes(bucket) ? prev.filter((b) => b !== bucket) : [...prev, bucket]
    );
  };

  const clearAll = () => {
    setSort("earliest");
    setSuperTripperOnly(false);
    setProfileVerifiedOnly(false);
    setInstantBookingOnly(false);
    setVerifiedTicketOnly(false);
    setSelectedFamilies([]);
    setWeightKg(null);
    setSelectedDepartureBuckets([]);
    setActiveMode("all");
    setSearchDraft({ from: "", to: "", dateValue: null });
  };

  const handleLoadMore = () => {
    if (!isLoadingMore && hasMore) tripsQuery.fetchNextPage();
  };

  const handleSearchBarSubmit = (value: TripSearchValue) => {
    setSearchDraft({ from: value.from, to: value.to, dateValue: value.dateValue });
  };

  /**
   * D237 — `sort !== "earliest"` ÉTAIT TOUJOURS VRAI. D80 a fait de
   * `relevance` le défaut du serveur et D100 l'a posé comme état de départ des
   * deux écrans ; cette comparaison, elle, est restée sur l'ancien défaut. La
   * pastille « des filtres sont actifs » était donc allumée **en permanence**,
   * y compris sur une page vierge — troisième fois que ce dépôt rencontre
   * *un signal toujours présent n'est pas un signal*, et la même régression que
   * D101 avait corrigée sur le TÉLÉPHONE sans venir ici. « Grep ton jumeau »,
   * une fois de plus.
   *
   * Le littéral n'existe plus : les deux défauts portent un nom, lu par l'état
   * de départ ET par cette comparaison. *Un défaut recopié n'est pas un
   * défaut : c'est trois défauts qui vont diverger.*
   */
  const hasActiveFilters =
    sort !== TRI_PAR_DEFAUT ||
    activeMode !== MODE_PAR_DEFAUT ||
    superTripperOnly ||
    profileVerifiedOnly ||
    instantBookingOnly ||
    verifiedTicketOnly ||
    selectedFamilies.length > 0 ||
    weightKg !== null ||
    selectedDepartureBuckets.length > 0 ||
    !!searchDraft.from ||
    !!searchDraft.to;

  const sidebarProps = {
    sort,
    onSortChange: setSort,
    superTripperOnly,
    onSuperTripperChange: setSuperTripperOnly,
    profileVerifiedOnly,
    onProfileVerifiedChange: setProfileVerifiedOnly,
    instantBookingOnly,
    onInstantBookingChange: setInstantBookingOnly,
    verifiedTicketOnly,
    onVerifiedTicketChange: setVerifiedTicketOnly,
    superTripperCount: facetsQuery.data?.superTripperCount ?? 0,
    profileVerifiedCount: facetsQuery.data?.profileVerifiedCount ?? 0,
    instantBookingCount: facetsQuery.data?.instantBookingCount ?? 0,
    verifiedTicketCount: facetsQuery.data?.verifiedTicketCount ?? 0,
    selectedDepartureBuckets,
    onToggleDepartureBucket: toggleDepartureBucket,
    selectedFamilies,
    onToggleFamily: toggleFamily,
    familyCounts: facetsQuery.data?.familyCounts ?? {},
    weightKg,
    onWeightChange: setWeightKg,
    onClear: clearAll,
  };

  return (
    <>
      <style jsx global>{`
        @keyframes yambaShimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>

      <main className="pb-14">
        <div
          className="fixed inset-x-0 z-[80] hidden bg-white/70 backdrop-blur-xl backdrop-saturate-150 dark:bg-slate-950/65 md:block"
          style={{ top: HEADER_HEIGHT }}
        >
          <div className="pb-3 pt-4 transition-all duration-300 ease-out">
            {isPageLoading ? (
              <div className={conteneurDePage()}>
                <TripSearchBarSkeleton />
              </div>
            ) : (
              <TripSearchBar
                stickyOnScroll={false}
                forceCompactOnScroll={true}
                onSearchAction={handleSearchBarSubmit}
              />
            )}
          </div>
        </div>

        <section className="sticky top-[78px] z-[100] border-b border-slate-200 bg-white/95 px-4 py-4 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 md:hidden">
          {isPageLoading ? (
            <MobileSearchExperienceSkeleton />
          ) : (
            <MobileSearchExperience
              mode="summary"
              from={searchDraft.from}
              to={searchDraft.to}
              dateValue={searchDraft.dateValue}
              resultsCount={totalCount}
              onFromChange={(value) => setSearchDraft((prev) => ({ ...prev, from: value }))}
              onToChange={(value) => setSearchDraft((prev) => ({ ...prev, to: value }))}
              onDateValueChange={(value) => setSearchDraft((prev) => ({ ...prev, dateValue: value }))}
              onSearch={() => {}}
              onOpenFilters={() => setMobileFiltersOpen(true)}
            />
          )}
        </section>

        <section className={conteneurDePage("pb-14")}>
          <div className="md:hidden" style={{ paddingTop: 16 }} />
          <div className="hidden md:block" style={{ paddingTop: SEARCH_BAR_FIXED_HEIGHT + 24 }} />

          <div className="mb-5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {dynamicTitle}
            </h1>
            {showHint && (
              <p className="mt-1.5 text-corps text-slate-500 dark:text-slate-400">
                {t("subtitleHint")}
              </p>
            )}
          </div>

          {isPageLoading ? (
            <>
              <div className="mb-6"><TransportModeTabsSkeleton /></div>
              <div className="grid gap-6 md:grid-cols-[280px_1fr] md:items-start">
                <div className="hidden md:block"><SearchFiltersSidebarSkeleton /></div>
                <div className="space-y-3">
                  <div className="md:hidden space-y-3">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <TripResultCardSkeletonMobile key={index} />
                    ))}
                  </div>
                  <div className="hidden md:block space-y-3">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <TripResultCardSkeleton key={index} />
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="mb-6">
                <TransportModeTabs
                  active={activeMode}
                  onChange={setActiveMode}
                  counts={facetsQuery.data?.modeCount}
                />
              </div>

              <div
                className="grid gap-6 md:grid-cols-[280px_1fr] md:items-start"
                style={{ minHeight: `calc(100vh - ${SIDEBAR_TOP}px)` }}
              >
                {/* Sidebar collante : CSS natif (pas de JS au scroll → pas de retard).
                    Le grid a `md:items-start` (indispensable au sticky) et aucun
                    ancêtre n'a d'overflow hidden — cf. pièges CLAUDE.md.

                    D130 1B — ET IL LUI FAUT DE LA COURSE. Un élément collant ne
                    peut pas sortir de son BLOC CONTENEUR : mesuré dans le DOM,
                    grille de 898 px pour un panneau de 686 = 212 px de course,
                    quand la page en scrollait 447. Le panneau collait, puis
                    repartait vers le haut et finissait DERRIÈRE la barre de
                    recherche fixe. Avec peu de résultats, la colonne de droite
                    est courte — donc la grille l'était aussi. La hauteur
                    minimale rend la course au moins égale à ce que la page
                    peut scroller tant que les résultats ne dépassent pas. */}
                <aside
                  className="yamba-sidebar-scroll hidden overflow-y-auto rounded-2xl md:sticky md:block"
                  style={{
                    top: SIDEBAR_TOP,
                    maxHeight: `calc(100vh - ${SIDEBAR_TOP + ESPACE_SOUS_LA_GRILLE}px - 24px)`,
                  }}
                >
                  <SearchFiltersSidebar {...sidebarProps} />
                </aside>

                {/* Pas de `space-y-3` ici : la liste mobile (md:hidden) est le 1er
                    enfant et Tailwind ne l'exclut pas → marge fantôme de 12 px sur
                    la liste desktop, qui désalignait la 1re carte avec « Trier par ». */}
                <div>
                  {isError ? (
                    <ErrorState onRetry={() => tripsQuery.refetch()} />
                  ) : trips.length === 0 ? (
                    hasSearchedRoute ? (
                      <SavedRouteCTA
                        variant="noResults"
                        originCity={searchDraft.from || undefined}
                        destinationCity={searchDraft.to || undefined}
                      />
                    ) : (
                      <EmptyState onClearFilters={clearAll} hasFilters={hasActiveFilters} />
                    )
                  ) : (
                    <>
                      <div className="md:hidden space-y-3">
                        {trips.map((item) => (
                          <TripResultCardMobile
                            key={item.id}
                            item={item}
                            highlightedFamilies={selectedFamilies}
                            weightKg={weightKg}
                          />
                        ))}
                      </div>

                      <div className="hidden md:block space-y-3">
                        {trips.map((item) => (
                          <TripResultCard
                            key={item.id}
                            item={item}
                            highlightedFamilies={selectedFamilies}
                            weightKg={weightKg}
                          />
                        ))}
                      </div>

                      {hasMore && (
                        <div className="pt-2 text-center">
                          <button
                            type="button"
                            onClick={handleLoadMore}
                            disabled={isLoadingMore}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-mango/35 bg-mango-tint px-5 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-[#FFE8BF] disabled:opacity-60 dark:border-mango/20 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
                          >
                            {isLoadingMore && (
                              <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            )}
                            {t("loadMore")}
                          </button>
                        </div>
                      )}

                      {!hasMore && hasSearchedRoute && (
                        <div className="pt-4">
                          <SavedRouteCTA
                            variant="banner"
                            originCity={searchDraft.from || undefined}
                            destinationCity={searchDraft.to || undefined}
                          />
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </section>

        {mobileFiltersOpen && (
          /* ANO-WEB-93 (recette 5.30) — ce panneau plein écran n'était pas annoncé comme une
             fenêtre : ni `role="dialog"`, ni `aria-modal`, ni nom. Les deux autres feuilles de la
             recherche (`MobileSearchExperience`, `MobileFieldFullScreen`) le font déjà ; celle-ci
             l'avait oublié — un lecteur d'écran continuait donc de parcourir la page en dessous. */
          <div ref={filtresRef} role="dialog" aria-modal="true" aria-label={t("filters.title")} className="fixed inset-0 z-[150] bg-white dark:bg-slate-950 md:hidden">
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between px-4 pb-3 pt-4">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-500 dark:text-slate-400"
                  aria-label={tCommon("actions.close")}
                >
                  <X size={28} />
                </button>
                <button
                  type="button"
                  onClick={clearAll}
                  className={`${CIBLE_TACTILE} text-sm font-semibold text-slate-500 dark:text-slate-400`}
                >
                  {t("filters.clearAll")}
                </button>
              </div>

              <div className="px-4 pb-28">
                <h2 className="mb-5 inline-flex items-center gap-2 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                  <SlidersHorizontal size={22} />
                  {t("filters.title")}
                </h2>

                <div className="h-[calc(100dvh-180px)] overflow-y-auto">
                  <SearchFiltersSidebar
                    hideHeader
                    className="rounded-none border-0 bg-transparent shadow-none dark:bg-transparent"
                    {...sidebarProps}
                  />
                </div>
              </div>

              <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white px-4 py-4 shadow-[0_-8px_30px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-mango px-6 text-base font-semibold text-slate-950"
                >
                  {t("viewTrips", { count: totalCount })}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
