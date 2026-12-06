import axiosInstance from "@/lib/api-client";
import type {
  ParcelCategory,
  SortOption,
  TransportMode,
  DepartureTimeBucket,
  YambaTripResult,
  SearchFamily,
} from "@/components/search/search-results.types";

/**
 * D237 — le défaut ENVOYÉ quand l'appelant n'en nomme aucun : celui du contrat
 * (`trip-search.dto.ts`, `.default("relevance")`). Une fiche inter-fronts les
 * confronte. *Ce qui n'est pas envoyé est décidé ailleurs, et « ailleurs »
 * finit par changer d'avis.*
 */
export const SORT_PAR_DEFAUT: SortOption = "relevance";


// ─── Types ──────────────────────────────────────────

export type SearchTripsParams = {
  mode?: "all" | TransportMode;
  from?: string;
  to?: string;
  dateFrom?: string;     // ISO
  dateTo?: string;       // ISO
  sort?: SortOption;
  superTripper?: boolean;
  profileVerified?: boolean;
  instantBooking?: boolean;
  verifiedTicket?: boolean;
  categories?: ParcelCategory[];
  /** D33 — familles demandées : exclut les trajets qui en refusent une */
  families?: SearchFamily[];
  /** D33 V2 — poids du colis (kg) : prix par carte, tri pour ce poids, capacité */
  weightKg?: number;
  /**
   * D99 3C — le colis SUPPOSÉ, tant que l'Expéditeur n'a rien choisi : il sert
   * à calculer le prix affiché sur chaque carte, et RIEN d'autre. Il ne filtre
   * pas sur la capacité et ne change pas le tri — sans quoi une page qui
   * annonce « tous les trajets disponibles » en retirerait en silence.
   * Ignoré par le serveur dès que `weightKg` est présent.
   */
  estimateKg?: number;
  departureBuckets?: DepartureTimeBucket[];
  cursor?: string | null;
  limit?: number;
  locale?: "fr" | "en";
};

export type SearchTripsPage = {
  trips: YambaTripResult[];
  nextCursor: string | null;
  totalCount: number;
};

export type SearchFacetsParams = {
  mode?: SearchTripsParams["mode"];
  from?: SearchTripsParams["from"];
  to?: SearchTripsParams["to"];
  dateFrom?: SearchTripsParams["dateFrom"];
  dateTo?: SearchTripsParams["dateTo"];
  categories?: SearchTripsParams["categories"];
  families?: SearchTripsParams["families"];
  weightKg?: SearchTripsParams["weightKg"];
  departureBuckets?: SearchTripsParams["departureBuckets"];
  locale?: SearchTripsParams["locale"];
};

export type SearchFacets = {
  totalCount: number;
  modeCount: { all: number; plane: number; train: number; car: number };
  superTripperCount: number;
  profileVerifiedCount: number;
  instantBookingCount: number;
  verifiedTicketCount: number;
  /** D33 — par famille : trajets qui NE la refusent PAS */
  familyCounts?: Partial<Record<SearchFamily, number>>;
};

// ─── Helpers ────────────────────────────────────────

/**
 * Construit une URLSearchParams en omettant les valeurs falsy/empty,
 * pour des URLs propres (pas de `?from=&to=&superTripper=false` parasites).
 */
function buildQueryString(params: SearchTripsParams): string {
  const qs = new URLSearchParams();

  if (params.mode && params.mode !== "all") qs.set("mode", params.mode);
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  if (params.dateFrom) qs.set("dateFrom", params.dateFrom);
  if (params.dateTo) qs.set("dateTo", params.dateTo);
  // D100 1A — le tri part TOUJOURS. Cette ligne omettait le paramètre quand il
  // valait `earliest`, au motif que c'était « le défaut » : c'était vrai avant
  // D80, qui a fait de `relevance` le défaut du SERVEUR
  // (`trip-search.dto.ts`, `.default("relevance")`). Depuis, le site cochait
  // « Départ le plus tôt » et recevait la pertinence — mesuré le 14/11 :
  // `sort=earliest` rend 15 → 18 → 23 novembre, aucun tri rend 18 → 15 → 23,
  // et c'est 18 → 15 → 23 qui s'affichait sous un bouton promettant l'inverse.
  // Un défaut écrit des DEUX côtés d'un contrat finit toujours par diverger.
  //
  // D237 — ET LA CONDITION TOMBE. « Le tri part TOUJOURS » était écrit
  // au-dessus d'un `if` : il ne partait pas quand `sort` était absent, et le
  // serveur appliquait alors SON défaut. Deux lignes qui se contredisent, dont
  // l'une est un commentaire : c'est la seconde qu'on croit. *Un commentaire
  // qui affirme une garantie que le code d'en dessous ne tient pas est pire
  // qu'aucun commentaire — il dispense de regarder.*
  qs.set("sort", params.sort ?? SORT_PAR_DEFAUT);

  if (params.superTripper) qs.set("superTripper", "true");
  if (params.profileVerified) qs.set("profileVerified", "true");
  if (params.instantBooking) qs.set("instantBooking", "true");
  if (params.verifiedTicket) qs.set("verifiedTicket", "true");

  if (params.categories?.length) qs.set("categories", params.categories.join(","));
  if (params.families?.length) qs.set("families", params.families.join(","));
  if (params.weightKg) qs.set("weightKg", String(params.weightKg));
  if (params.estimateKg) qs.set("estimateKg", String(params.estimateKg));
  if (params.departureBuckets?.length)
    qs.set("departureBuckets", params.departureBuckets.join(","));

  if (params.cursor) qs.set("cursor", params.cursor);
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.locale) qs.set("locale", params.locale);

  return qs.toString();
}

// ─── API ────────────────────────────────────────────

/**
 * GET /api/trips/search — résultats paginés (cursor-based).
 *
 * Toutes les requêtes passent par la gateway (port 8080), qui forward
 * vers trip-service (port 6002). Pas d'auth requise sur cet endpoint.
 */
export async function searchTrips(
  params: SearchTripsParams
): Promise<SearchTripsPage> {
  const qs = buildQueryString(params);
  const res = await axiosInstance.get<SearchTripsPage>(
    `/trips/search${qs ? `?${qs}` : ""}`
  );
  return res.data;
}

/**
 * GET /api/trips/search/facets — counts pour les filtres UI.
 *
 * Séparé de searchTrips pour ne pas recompter les facets à chaque
 * fetchNextPage() de l'infinite scroll.
 */
export async function getSearchFacets(
  params: SearchFacetsParams
): Promise<SearchFacets> {
  const qs = buildQueryString(params);
  const res = await axiosInstance.get<SearchFacets>(
    `/trips/search/facets${qs ? `?${qs}` : ""}`
  );
  return res.data;
}
