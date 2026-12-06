import type { Request, Response, NextFunction } from "express";
import { resolveViewerLocale, type SupportedLocale } from "@packages/api-contracts";
import { notHiddenFilter } from "../lib/admin-trips.rules";
import { notSuspendedOwnerFilter } from "@packages/middleware/account-status";
import { recordSearch, tripViews } from "@packages/libs/redis/trip-stats";
import redis from "@packages/libs/redis";
import { Prisma } from "@prisma/client";
import { sortByPriceForWeight, totalForWeightCents, transportForWeightCents, weightPricingFromSettings, type WeightPricingParams } from "../lib/price-for-weight";
import { REFERENCE_KG } from "@packages/pricing";
import { FENETRE_DE_TRI, classerParNoteVivante, curseurSuivant, offsetDuCurseur } from "../lib/tri-de-la-recherche";
import { placeSearchTerm } from "../lib/place-text";
import { platformSettings } from "@packages/libs/settings/default";
import prisma from "@packages/libs/prisma";
import { containsText } from "@packages/libs/prisma/text-search";
import { markFavorites } from "../services/trip-favorite.service";
import { ValidationError } from "@packages/error-handler";
import {
  TRIP_SEARCH_INCLUDE,
  mapTripToYambaResult,
  transportModeUiToDb,
  parcelCategoryUiToDb,
  bucketToHourCondition,
  type UiTransportMode,
  type UiParcelCategory,
  type DepartureBucket,
  type YambaTripResultDto,
} from "../lib/trip-mappers";
import {
  searchTripsQuerySchema,
  searchFacetsQuerySchema,
  PARCEL_FAMILIES,
  type ParcelFamily,
} from "../dto/trip-search.dto";
import { FEED_PARAMS, rankFeedWindow, type FeedAnchor } from "../lib/feed-ranking";
import { resolveIpAnchor } from "@packages/libs/geoip";
import { membresEcartesPour, type BlocageDb } from "@packages/libs/blocage/load"; // D244

/**
 * La langue d'une réponse de recherche (dette D-1, règle commune D44) : la surcharge explicite
 * `?locale=`, puis la langue du COMPTE, puis celle de l'appareil. La recherche est
 * `isOptionallyAuthenticated` : `req.user` peut être absent, et c'est le cas nominal.
 */
/**
 * L'identifiant du lecteur, ou `null` pour un visiteur (D244).
 *
 * La recherche est `isOptionallyAuthenticated` : l'absence de `req.user` est le
 * cas NOMINAL, pas une erreur — et une recherche anonyme n'est pas filtrée,
 * puisqu'il n'y a personne à qui comparer.
 */
function idDuLecteur(req: Request): string | null {
  const u = (req as { user?: { id?: string } }).user;
  return typeof u?.id === "string" && u.id.length > 0 ? u.id : null;
}

function localeDeLaRequete(req: Request): SupportedLocale {
  return resolveViewerLocale({
    query: typeof req.query.locale === "string" ? req.query.locale : null,
    preferred: (req as { user?: { preferredLocale?: string | null } }).user?.preferredLocale,
    header: req.headers["x-locale"] as string | undefined,
    acceptLanguage: req.headers["accept-language"],
  });
}


// ─────────────────────────────────────────────────────
// HARD FILTERS — appliqués TOUJOURS, non-négociables
// ─────────────────────────────────────────────────────
//
// Ces 3 filtres garantissent qu'aucun client (web, mobile, dev curieux)
// ne puisse voir des trips passés, brouillons, ou annulés via la search.
// ─────────────────────────────────────────────────────

type BaseFilterParams = {
  mode: typeof searchTripsQuerySchema._output.mode;
  from?: string;
  to?: string;
  dateFrom?: Date;
  dateTo?: Date;
  categories: UiParcelCategory[];
  families: ParcelFamily[];
  weightKg?: number;
  departureBuckets: DepartureBucket[];
};

/**
 * Construit le `where` Prisma commun aux 2 endpoints.
 * Les soft toggles (superTripper, instantBooking, etc.) sont appliqués
 * APRÈS, séparément, parce qu'ils ne participent pas au baseWhere des facets.
 *
 * @param opts.ignoreMode - permet de retirer le filtre transportMode pour
 *   les counts par mode dans /facets (on veut compter le total dans chaque
 *   mode, peu importe le mode actuellement sélectionné côté UI).
 */
function buildBaseWhere(
  params: BaseFilterParams,
  /**
   * D244 / BLO-02 — les membres à ÉCARTER pour le lecteur connecté : ceux qu'il
   * a bloqués et ceux qui l'ont bloqué, dans les deux sens, calculés une fois
   * par requête par `membresEcartesPour`.
   *
   * Le paramètre est **requis**, et c'est le point : il y a cinq appels à cette
   * fonction, dont trois servent les COMPTEURS de facettes. Un filtre appliqué
   * à la liste mais pas aux compteurs ferait annoncer « 8 trajets » au-dessus
   * de six — *un contrôle qui affiche une valeur qu'il n'applique pas est pire
   * qu'un contrôle vide* (D99 3C), et c'est le défaut de D100 à l'envers. En le
   * rendant obligatoire, en oublier un ne compile plus : *ce qu'un contrôle
   * requis peut attraper, il doit l'attraper* (D126).
   *
   * Vide pour un visiteur non connecté : il n'y a pas de « qui » à comparer.
   */
  membresEcartes: readonly string[],
  opts: { ignoreMode?: boolean } = {}
): Prisma.TripWhereInput {
  const where: Prisma.TripWhereInput = {
    status: "PUBLISHED",
    // C-PR3 (D56 2A) — les trajets d'un compte SUSPENDU disparaissent de la recherche
    // sans écriture croisée (le trip-service ne touche pas au Trip d'un autre domaine).
    // `not` matche aussi les documents sans le champ (comptes antérieurs à C-PR3).
    // ANO-ADM-07 — une suspension dont la date de fin est passée ne cache plus rien.
    user: { is: notSuspendedOwnerFilter() },
    // C-PR4 (D57 3A) — « masqué par Yamba » : absent OU null (pitfall Mongo).
    ...notHiddenFilter(),
  };

  // D244 / BLO-02 — les trajets d'un membre bloqué (dans un sens ou dans
  // l'autre) sortent des résultats : leur réservation répondrait 409. On ne
  // pose la clause que si la liste n'est pas vide — `notIn: []` est un filtre
  // qui ne filtre rien, donc une clause morte dans chaque requête anonyme.
  if (membresEcartes.length > 0) where.userId = { notIn: [...membresEcartes] };

  // ─── Date range ──────────────────────────────────
  // dateFrom override la borne "now()" SEULEMENT s'il est dans le futur.
  // Sinon on garde now() (un user qui demande dateFrom dans le passé n'aura
  // jamais de trip rétroactif, c'est volontaire).
  const now = new Date();
  const effectiveFrom =
    params.dateFrom && params.dateFrom > now ? params.dateFrom : now;
  const departureAtFilter: { gte: Date; lte?: Date } = { gte: effectiveFrom };
  if (params.dateTo) departureAtFilter.lte = params.dateTo;
  where.departureAt = departureAtFilter;

  // ─── Mode ─────────────────────────────────────────
  if (params.mode !== "all" && !opts.ignoreMode) {
    where.transportMode = transportModeUiToDb(params.mode as UiTransportMode);
  }

  // ─── Filtres composables (AND) ────────────────────
  const andClauses: Prisma.TripWhereInput[] = [];

  // Le libellé « Ville, Pays » de l'autocomplétion se réduit à la ville (lib/place-text.ts) :
  // comparé entier, il ne touchait ni la ville ni le pays → zéro résultat (WEB-ACC-9).
  const from = placeSearchTerm(params.from);
  if (from) {
    andClauses.push({
      OR: [
        // ANO-ADM-15 — saisie d'un visiteur : « ( » faisait tomber la recherche (500), « . » rendait tout.
        { originCity: containsText(from) },
        { originCountry: containsText(from) },
      ],
    });
  }

  const to = placeSearchTerm(params.to);
  if (to) {
    andClauses.push({
      OR: [
        { destinationCity: containsText(to) },
        { destinationCountry: containsText(to) },
      ],
    });
  }

  // Categories (legacy PER_CATEGORY) : au moins une des acceptedCategories
  // doit matcher — MAIS un trajet PER_KG n'a pas de catégories (D14 : la
  // famille les remplace) → il passe toujours ce filtre (D33).
  if (params.categories.length > 0) {
    andClauses.push({
      OR: [
        { pricePerKgCents: { gt: 0 } },
        { acceptedCategories: { hasSome: params.categories.map(parcelCategoryUiToDb) } },
      ],
    });
  }

  // Poids du colis (D33 V2) : un trajet au kilo doit pouvoir le contenir.
  // Approximation par la CAPACITÉ déclarée (Prisma/Mongo ne compare pas deux
  // champs entre eux) ; le front grise ceux dont remainingKg < poids, et la
  // réservation (CAP-01) fait la vérification exacte.
  if (params.weightKg) {
    andClauses.push({
      OR: [
        { pricePerKgCents: null },
        { pricePerKgCents: { lte: 0 } },
        { capacityKg: { gte: params.weightKg } },
      ],
    });
  }

  // Familles (D14/D33) : exclure les trajets qui REFUSENT une famille demandée.
  // Un trajet sans familyConditions accepte tout (legacy compris).
  for (const family of params.families) {
    andClauses.push({
      familyConditions: { none: { familyKey: family, mode: "REFUSE" } },
    });
  }

  // Departure buckets : OR des conditions horaires
  if (params.departureBuckets.length > 0) {
    const orClauses: Prisma.TripWhereInput[] = params.departureBuckets.map(
      (b) => bucketToHourCondition(b) as Prisma.TripWhereInput
    );
    andClauses.push({ OR: orClauses });
  }

  if (andClauses.length > 0) where.AND = andClauses;

  return where;
}

/** D5 / C-PR6 (D59) — vues sur les cartes + compteur de recherches par corridor (demande, dont sans résultat). Jamais un 500 pour un compteur. */
async function markViewsAndCountSearch(mapped: Array<{ id: string; viewsCount?: number }>, params: { from?: string | null; to?: string | null }, totalCount: number): Promise<void> {
  try {
    const views = await tripViews(redis, mapped.map((m) => m.id));
    for (const m of mapped) m.viewsCount = views.get(m.id) ?? 0;
    await recordSearch(redis, { from: params.from, to: params.to, hadResults: totalCount > 0, now: new Date() });
  } catch {
    /* Redis absent : les cartes restent sans compteur */
  }
}

/** D33 V2 — prix de CE colis sur cette carte (euros, tout compris). */
function enrichForWeight(
  dto: YambaTripResultDto,
  trip: { pricePerKgCents?: number | null; minPriceCents?: number | null },
  weightKg: number,
  pricing: WeightPricingParams
): YambaTripResultDto {
  const transport = transportForWeightCents(trip, weightKg, pricing);
  const total = totalForWeightCents(trip, weightKg, pricing);
  return {
    ...dto,
    weightKg,
    transportForWeight: transport === null ? null : transport / 100,
    totalForWeight: total === null ? null : total / 100,
  };
}

/**
 * L'ordre du SEUL tri qui se pagine par curseur de document.
 *
 * **La signature ne prend plus que `earliest`, et c'est la garde de D235.**
 * Elle en acceptait trois : `lowestPrice` classait sur `comparablePriceCents`
 * et `bestRated` sur `carrierRatingSnapshot`, deux champs OPTIONNELS — or
 * Prisma fabrique la condition de curseur depuis la valeur de la ligne-curseur,
 * et `clé == null AND id > curseur` **ne matche pas un champ ABSENT** (piège
 * §6.5). Mesuré : « Les mieux notés » rendait deux trajets sur huit, la page
 * suivante vide. Les deux sont passés au patron « fenêtre + offset » plus bas.
 *
 * `departureAt` est nullable au schéma mais **le `where` de la recherche exige
 * `departureAt >= now`** : la clé est donc toujours présente sur les lignes
 * paginées — balayage complet des treize trajets vérifié vert. C'est la seule
 * des trois à pouvoir être indexée, donc la seule qui passe l'échelle.
 *
 * *Ce qu'un contrôle requis peut attraper, il doit l'attraper* (D126) : ajouter
 * ici un tri sur une clé nullable ne compile plus.
 */
function buildOrderBy(sort: "earliest"): Prisma.TripOrderByWithRelationInput[] {
  void sort;
  // Le `id` en second garantit la stabilité du curseur : deux trajets au même
  // instant de départ sont ordonnés de façon déterministe.
  return [{ departureAt: "asc" }, { id: "asc" }];
}

// ─────────────────────────────────────────────────────
// GET /trips/search — résultats paginés (cursor-based)
// ─────────────────────────────────────────────────────

export const searchTrips = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    // Dette D-1 — sans `?locale=`, la recherche répondait TOUJOURS en français (le défaut du
    // schéma), même pour un membre anglophone : ni la langue du compte ni celle de l'appareil
    // n'étaient consultées. Le front s'en sortait parce qu'il passe le paramètre ; un autre
    // client de l'API, non. On résout AVANT l'analyse, avec la règle commune.
    const parsed = searchTripsQuerySchema.safeParse({ ...req.query, locale: localeDeLaRequete(req) });
    if (!parsed.success) {
      return next(
        new ValidationError(
          `Invalid query parameters: ${parsed.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; ")}`
        )
      );
    }
    const params = parsed.data;
    // D99 3C — le poids qui sert aux CHIFFRES : celui que l'Expéditeur a CHOISI,
    // sinon celui que le front SUPPOSE (`estimateKg`, le colis par défaut du flux
    // d'atterrissage). Le filtrage de capacité et le tri par prix, eux, ne
    // connaissent que `weightKg` : estimer n'est pas filtrer, et un poids supposé
    // n'a pas à retirer des trajets d'une page qui annonce les montrer tous.
    const enrichKg = params.weightKg ?? params.estimateKg;

    // Base : hard filters + filtres structurants
    // D244 / BLO-02 — une lecture par requête, partagée par la liste et son total.
    const membresEcartes = await membresEcartesPour(prisma as unknown as BlocageDb, idDuLecteur(req));

    let where = buildBaseWhere({
      mode: params.mode,
      from: params.from,
      to: params.to,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      categories: params.categories,
      families: params.families,
      weightKg: params.weightKg,
      departureBuckets: params.departureBuckets,
    }, membresEcartes);

    // Soft toggles
    if (params.superTripper) {
      where.carrierPage = {
        ...((where.carrierPage as object) ?? {}),
        isSuperCarrier: true,
      };
    }
    if (params.profileVerified) {
      where.carrierPage = {
        ...((where.carrierPage as object) ?? {}),
        isVerified: true,
      };
    }
    if (params.instantBooking) where.instantBooking = true;
    if (params.verifiedTicket) where.ticketVerificationStatus = "VERIFIED";

    // ANO-API-11 (recette API 08/09/2026) — on n'exclut PLUS les trajets sans prix
    // comparable. L'exclusion faisait disparaître les deux tiers de l'offre du tri le plus
    // utilisé (mesuré : 1 résultat sur 3), et `totalCount` le cachait : un tri doit changer
    // l'ORDRE, jamais le NOMBRE.
    //
    // D235 — CE PARAGRAPHE DISAIT ENSUITE QUE LE TRI PAR PRIX S'APPUIE SUR
    // `comparablePriceCents`, « posé à la publication et rattrapé par le script de
    // backfill ». Les deux moitiés étaient périmées : le script portait une formule
    // FAUSSE (plancher D81 absent, minimum de 8 € supprimé par D81 — voir son en-tête),
    // et surtout le tri ne lit plus ce champ du tout. Il classe le prix AFFICHÉ, calculé
    // à la lecture comme la carte le calcule. *Un commentaire qui cite une garde est faux
    // le jour où la garde part, et rien ne le relit.*
    //
    // Le champ reste écrit et lu par `feed-ranking.ts` (l'échelle de prix de la
    // pertinence) : il n'est plus une clé de tri, il est un signal de classement.

    // ⭐ D33 V2 / D235 — les tris « prix » et « notes » classent la valeur du DTO : la clé
    // dépend du poids demandé, de la note vivante et des paramètres de plateforme, donc
    // aucun index n'est possible → classement en mémoire sur une fenêtre bornée
    // (`FENETRE_DE_TRI`) avec un curseur-offset « o:<n> ».
    const pricing = weightPricingFromSettings(await platformSettings().get()); // D62

    // ⭐ D80 — le DÉFAUT du contrat : flux d'atterrissage localisé. Anneaux de proximité à
    // l'ancrage + score qualité, calculés en LECTURE sur la même fenêtre bornée que le tri
    // prix-au-poids ci-dessous (patron D33, curseur-offset `o:<n>`). L'ancrage : la position
    // envoyée par le client (`nearLat`/`nearLng`), sinon l'IP posée par le gateway
    // (`x-client-ip`) résolue HORS-LIGNE par GeoLite2 — sans base ni ancrage, flux découverte
    // (score qualité + diversité par corridor). Quand `from` est saisi, la proximité de la
    // POSITION de l'utilisateur n'a plus de sens : pertinence = qualité seule, sans anneaux.
    if (params.sort === "relevance") {
      let anchor: FeedAnchor | null = null;
      if (!placeSearchTerm(params.from)) {
        if (typeof params.nearLat === "number" && typeof params.nearLng === "number") {
          anchor = { lat: params.nearLat, lng: params.nearLng, city: null, countryCode: params.nearCountry ?? null, source: "query" };
        } else {
          const clientIp = (req.headers["x-client-ip"] as string | undefined) ?? req.ip;
          const ipAnchor = await resolveIpAnchor(clientIp, params.locale);
          if (ipAnchor) anchor = { ...ipAnchor, source: "ip" };
        }
      }
      const offset = offsetDuCurseur(params.cursor);
      const [all, totalCount] = await Promise.all([
        // D235 — LA FENÊTRE EST ORDONNÉE. Un curseur-offset relit la fenêtre à
        // chaque page : si elle n'est pas déterministe, la page 2 peut répéter
        // ou sauter des trajets. L'ordre naturel de Mongo n'est pas une
        // promesse — `id` l'est, et il est indexé.
        prisma.trip.findMany({ where, orderBy: { id: "asc" }, take: FEED_PARAMS.windowSize, include: TRIP_SEARCH_INCLUDE }),
        prisma.trip.count({ where }),
      ]);
      const ranked = rankFeedWindow(all, anchor, new Date());
      const page = ranked.slice(offset, offset + params.limit);
      const nextCursor = curseurSuivant(offset, params.limit, ranked.length);
      const mapped: YambaTripResultDto[] = [];
      for (const r of page) {
        try {
          const dto = mapTripToYambaResult(r.trip as any, params.locale);
          const enriched = enrichKg ? enrichForWeight(dto, r.trip, enrichKg, pricing) : dto;
          enriched.ring = r.ring; // null sans ancrage — le front ne rend alors aucune section
          mapped.push(enriched);
        } catch (err) {
          console.warn(`[search] Skipping invalid trip ${r.trip.id}: ${(err as Error).message}`);
        }
      }
      await markFavorites((req as { user?: { id?: string } }).user?.id, mapped); // D46
      await markViewsAndCountSearch(mapped, params, totalCount); // D5 / C-PR6
      return res.status(200).json({
        trips: mapped,
        nextCursor,
        totalCount: Math.min(totalCount, ranked.length),
        // L'ancrage rendu au client : sa source et, quand l'IP l'a résolue, la ville — jamais
        // les coordonnées, jamais l'IP. Le front en fait la chip « Autour de : X ».
        anchor: anchor ? { source: anchor.source, city: anchor.city, countryCode: anchor.countryCode } : null,
      });
    }

    /**
     * ⭐ D235 — LES DEUX TRIS QUI CLASSENT CE QUE LA CARTE AFFICHE.
     *
     * `lowestPrice` ne passait ici qu'avec un poids saisi (D33 V2) ; sans poids
     * il tombait sur `orderBy comparablePriceCents`, c'est-à-dire sur une valeur
     * FIGÉE à la publication, alors que la carte affiche un total recalculé à la
     * lecture — mesuré, `29,62 €` au-dessus de `26,00 €` à l'écran. `bestRated`
     * triait sur `carrierRatingSnapshot`, figé de même, et sa pagination par
     * curseur rendait **deux trajets sur huit** (piège §6.5 : un curseur est un
     * filtre, et `null` n'y matche pas un champ ABSENT).
     *
     * Les deux rejoignent donc le patron de `relevance` : une fenêtre bornée,
     * ordonnée, classée en mémoire sur la valeur du DTO, paginée par offset.
     */
    if (params.sort === "lowestPrice" || params.sort === "bestRated") {
      const offset = offsetDuCurseur(params.cursor);
      const [all, totalCount] = await Promise.all([
        // Même raison que pour `relevance` : un curseur-offset relit la fenêtre.
        prisma.trip.findMany({ where, orderBy: { id: "asc" }, take: FENETRE_DE_TRI, include: TRIP_SEARCH_INCLUDE }),
        prisma.trip.count({ where }),
      ]);
      /**
       * Le poids qui CLASSE est celui qui est AFFICHÉ : le poids choisi, sinon
       * le colis supposé par le front, sinon le colis de référence — auquel
       * `transportForWeightCents` applique de lui-même le plancher D81, si bien
       * que ce dernier cas rend exactement le prix comparable de D33, mais
       * calculé avec les paramètres de plateforme D'AUJOURD'HUI.
       */
      const sorted =
        params.sort === "lowestPrice"
          ? sortByPriceForWeight(all, enrichKg ?? REFERENCE_KG, pricing)
          : classerParNoteVivante(all);
      const page = sorted.slice(offset, offset + params.limit);
      const nextCursor = curseurSuivant(offset, params.limit, sorted.length);
      const mapped: YambaTripResultDto[] = [];
      for (const t of page) {
        try {
          const dto = mapTripToYambaResult(t as any, params.locale);
          mapped.push(enrichKg ? enrichForWeight(dto, t, enrichKg, pricing) : dto);
        } catch (err) {
          console.warn(`[search] Skipping invalid trip ${t.id}: ${(err as Error).message}`);
        }
      }
      await markFavorites((req as { user?: { id?: string } }).user?.id, mapped); // D46
      await markViewsAndCountSearch(mapped, params, totalCount); // D5 / C-PR6
      /**
       * `Math.min` : le compte annoncé ne dépasse pas ce que la pagination sait
       * rendre — choix repris des deux branches « fenêtre » existantes (D33 V2,
       * D80), pour que les trois tris disent la même chose.
       *
       * **La tension avec ANO-API-11 est réelle et assumée** (« un tri doit
       * changer l'ORDRE, jamais le NOMBRE ») : au-delà de `FENETRE_DE_TRI`,
       * changer de tri FERAIT bouger le compte. Sans objet aujourd'hui (le
       * corridor le plus fourni est à deux chiffres) ; le jour où ça compte, le
       * bon correctif est de classer côté base, pas de choisir entre deux
       * nombres faux. *Un arbitrage nommé se rouvre ; un arbitrage hérité se
       * redécouvre comme un bug.*
       */
      return res.status(200).json({ trips: mapped, nextCursor, totalCount: Math.min(totalCount, sorted.length) });
    }

    const orderBy = buildOrderBy(params.sort);

    // Cursor pagination : take limit+1 pour détecter la page suivante
    // sans avoir à faire un count séparé.
    const [items, totalCount] = await Promise.all([
      prisma.trip.findMany({
        where,
        orderBy,
        take: params.limit + 1,
        ...(params.cursor && {
          cursor: { id: params.cursor },
          skip: 1,
        }),
        include: TRIP_SEARCH_INCLUDE,
      }),
      prisma.trip.count({ where }),
    ]);

    const hasNext = items.length > params.limit;
    const trips = hasNext ? items.slice(0, params.limit) : items;
    const nextCursor = hasNext ? trips[trips.length - 1].id : null;

    // Mapping vers le DTO. On skip silencieusement les trips malformés
    // (ex: sans departureAt) plutôt que de crash toute la page.
    const mapped: YambaTripResultDto[] = [];
    for (const t of trips) {
      try {
        const dto = mapTripToYambaResult(t as any, params.locale);
        mapped.push(enrichKg ? enrichForWeight(dto, t, enrichKg, pricing) : dto);
      } catch (err) {
        console.warn(
          `[search] Skipping invalid trip ${t.id}: ${(err as Error).message}`
        );
      }
    }

    await markFavorites((req as { user?: { id?: string } }).user?.id, mapped); // D46 — visiteur → false
    await markViewsAndCountSearch(mapped, params, totalCount); // D5 / C-PR6 — vues sur les cartes, demande par corridor

    return res.status(200).json({
      trips: mapped,
      nextCursor,
      totalCount,
    });
  } catch (err) {
    return next(err);
  }
};

// ─────────────────────────────────────────────────────
// GET /trips/search/facets — counts pour les filtres UI
// ─────────────────────────────────────────────────────

export const searchTripsFacets = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsed = searchFacetsQuerySchema.safeParse({ ...req.query, locale: localeDeLaRequete(req) });
    if (!parsed.success) {
      return next(
        new ValidationError(
          `Invalid query parameters: ${parsed.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; ")}`
        )
      );
    }
    const params = parsed.data;

    // 2 versions du baseWhere :
    //  - WITH mode → pour les counts des soft toggles (on veut le count
    //    "X trips Super Tripper PARMI le mode actif")
    //  - WITHOUT mode → pour les counts par mode (on veut savoir combien il
    //    y a dans chaque mode peu importe le mode actuellement sélectionné)
    // D244 / BLO-02 — la MÊME liste pour les trois `where` de facettes : un
    // compteur qui ignore le filtre de la liste annoncerait plus que ce que la
    // liste montre.
    const membresEcartes = await membresEcartesPour(prisma as unknown as BlocageDb, idDuLecteur(req));

    const baseWhere = buildBaseWhere({
      mode: params.mode,
      from: params.from,
      to: params.to,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      categories: params.categories,
      families: params.families,
      weightKg: params.weightKg,
      departureBuckets: params.departureBuckets,
    }, membresEcartes);

    const baseWhereNoMode = buildBaseWhere(
      {
        mode: params.mode,
        from: params.from,
        to: params.to,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
        categories: params.categories,
        families: params.families,
        weightKg: params.weightKg,
        departureBuckets: params.departureBuckets,
      },
      membresEcartes,
      { ignoreMode: true }
    );

    // 9 counts en parallèle = 1 round-trip Mongo
    const [
      totalCount,
      modeAll,
      modePlane,
      modeTrain,
      modeCar,
      superTripperCount,
      profileVerifiedCount,
      instantBookingCount,
      verifiedTicketCount,
    ] = await Promise.all([
      prisma.trip.count({ where: baseWhere }),
      prisma.trip.count({ where: baseWhereNoMode }),
      prisma.trip.count({
        where: { ...baseWhereNoMode, transportMode: "PLANE" },
      }),
      prisma.trip.count({
        where: { ...baseWhereNoMode, transportMode: "TRAIN" },
      }),
      prisma.trip.count({
        where: { ...baseWhereNoMode, transportMode: "CAR" },
      }),
      prisma.trip.count({
        where: {
          ...baseWhere,
          carrierPage: {
            ...((baseWhere.carrierPage as object) ?? {}),
            isSuperCarrier: true,
          },
        },
      }),
      prisma.trip.count({
        where: {
          ...baseWhere,
          carrierPage: {
            ...((baseWhere.carrierPage as object) ?? {}),
            isVerified: true,
          },
        },
      }),
      prisma.trip.count({
        where: { ...baseWhere, instantBooking: true },
      }),
      prisma.trip.count({
        where: { ...baseWhere, ticketVerificationStatus: "VERIFIED" },
      }),
    ]);

    // D33 — compte par famille : trajets qui NE refusent PAS la famille
    // (8 counts en parallèle, sur le baseWhere SANS filtre famille courant
    // pour que chaque chip garde son compte propre).
    const baseWhereNoFamily = buildBaseWhere({
      mode: params.mode,
      from: params.from,
      to: params.to,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      categories: params.categories,
      families: [],
      weightKg: params.weightKg,
      departureBuckets: params.departureBuckets,
    }, membresEcartes);
    const familyCountValues = await Promise.all(
      PARCEL_FAMILIES.map((family) =>
        prisma.trip.count({
          where: {
            ...baseWhereNoFamily,
            AND: [
              ...((baseWhereNoFamily.AND as Prisma.TripWhereInput[] | undefined) ?? []),
              { familyConditions: { none: { familyKey: family, mode: "REFUSE" } } },
            ],
          },
        })
      )
    );
    const familyCounts = Object.fromEntries(
      PARCEL_FAMILIES.map((family, i) => [family, familyCountValues[i]])
    ) as Record<ParcelFamily, number>;

    return res.status(200).json({
      totalCount,
      modeCount: {
        all: modeAll,
        plane: modePlane,
        train: modeTrain,
        car: modeCar,
      },
      superTripperCount,
      profileVerifiedCount,
      instantBookingCount,
      verifiedTicketCount,
      familyCounts,
    });
  } catch (err) {
    return next(err);
  }
};
