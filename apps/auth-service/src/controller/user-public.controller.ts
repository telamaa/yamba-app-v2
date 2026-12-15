import type { Response, NextFunction, RequestHandler } from "express";
import prisma from "@packages/libs/prisma";
import { AuthError, NotFoundError, ValidationError } from "@packages/error-handler";
import { AuthenticatedRequest } from "@packages/middleware/isAuthenticated";
import { ReviewKind } from "@prisma/client";
import { blocagePose, type BlocageDb } from "@packages/libs/blocage/load"; // D245
import { publicProfileWhere } from "../utils/public-visibility";
import { reputationPublique } from "@packages/api-contracts"; // D327 — une seule projection, deux écrivains

// Helper pour les logs avec timestamp précis
function ts(): string {
  return new Date().toISOString().split("T")[1].slice(0, 12);
}

// ───────────────────────────────────────────────────────
// Constants
// ───────────────────────────────────────────────────────

const PREVIEW_TRIPS_LIMIT = 3;
const PREVIEW_REVIEWS_LIMIT = 3;
const TOP_ROUTES_LIMIT = 3;
const PAGINATION_DEFAULT_LIMIT = 10;
const PAGINATION_MAX_LIMIT = 50;

// ───────────────────────────────────────────────────────
// Types DTO
// ───────────────────────────────────────────────────────

type TripPreviewDto = {
  id: string;
  transportMode: string | null;
  originCity: string | null;
  destinationCity: string | null;
  departureAt: Date | null;
  flightType: string | null;
  trainTripType: string | null;
  carTripFlexibility: string | null;
  minPriceCents: number | null;
  currencyCode: string;
};

type ReviewPreviewDto = {
  criteria: Record<string, "UP" | "DOWN"> | null;
  id: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
  author: {
    firstName: string;
    lastInitial: string;
    avatarUrl: string | null;
  };
};

type TopRouteDto = {
  originCity: string;
  destinationCity: string;
  count: number;
};

// ───────────────────────────────────────────────────────
// Helpers internes
// ───────────────────────────────────────────────────────

function getLastInitial(lastName: string | null | undefined): string {
  if (!lastName) return "";
  return lastName.charAt(0).toUpperCase();
}

function isCarrierActive(user: { carrierStatus: string }): boolean {
  return user.carrierStatus === "ACTIVE";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseLimit(raw: unknown): number {
  const parsed = parseInt(String(raw ?? ""), 10);
  if (Number.isNaN(parsed)) return PAGINATION_DEFAULT_LIMIT;
  return clamp(parsed, 1, PAGINATION_MAX_LIMIT);
}

function calculateTopRoutes(
  trips: Array<{ originCity: string | null; destinationCity: string | null }>
): TopRouteDto[] {
  const map = new Map<string, TopRouteDto>();

  for (const trip of trips) {
    if (!trip.originCity || !trip.destinationCity) continue;
    const key = `${trip.originCity}::${trip.destinationCity}`;
    const existing = map.get(key);
    if (existing) {
      existing.count++;
    } else {
      map.set(key, {
        originCity: trip.originCity,
        destinationCity: trip.destinationCity,
        count: 1,
      });
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_ROUTES_LIMIT);
}

function toTripPreview(t: {
  id: string;
  transportMode: string | null;
  originCity: string | null;
  destinationCity: string | null;
  departureAt: Date | null;
  flightType: string | null;
  trainTripType: string | null;
  carTripFlexibility: string | null;
  minPriceCents: number | null;
  currencyCode: string;
}): TripPreviewDto {
  return {
    id: t.id,
    transportMode: t.transportMode,
    originCity: t.originCity,
    destinationCity: t.destinationCity,
    departureAt: t.departureAt,
    flightType: t.flightType,
    trainTripType: t.trainTripType,
    carTripFlexibility: t.carTripFlexibility,
    minPriceCents: t.minPriceCents,
    currencyCode: t.currencyCode,
  };
}

function toReviewPreview(r: {
  id: string;
  rating: number;
  comment: string | null;
  criteria?: unknown;
  createdAt: Date;
  authorUser: {
    firstName: string;
    lastName: string | null;
    avatar: { url: string } | null;
  };
}): ReviewPreviewDto {
  return {
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    // B5 — pouces des critères (public, comme la note)
    criteria: r.criteria && typeof r.criteria === "object" ? (r.criteria as Record<string, "UP" | "DOWN">) : null,
    createdAt: r.createdAt,
    author: {
      firstName: r.authorUser.firstName,
      lastInitial: getLastInitial(r.authorUser.lastName),
      avatarUrl: r.authorUser.avatar?.url ?? null,
    },
  };
}

// ───────────────────────────────────────────────────────
// GET /users/:slug/public
// DTO complet avec previews. Auth optionnelle.
// ───────────────────────────────────────────────────────

export const getUserPublic: RequestHandler = async (
  req: AuthenticatedRequest,
  res,
  next
) => {
  try {
    const { slug } = req.params;

    if (!slug || typeof slug !== "string" || slug.trim().length === 0) {
      next(new ValidationError("Invalid slug.", { code: "INVALID_SLUG" }));
      return;
    }

    const currentUserId: string | null = req.user?.id ?? null;

    console.log(`[${ts()}] [getUserPublic] 👀 slug=${slug} currentUserId=${currentUserId}`);

    // ANO-API-02 — la visibilité descend dans la requête : un profil privé est
    // introuvable au même prix qu'un slug inexistant (aucune jointure chargée pour
    // rien). `findFirst` car `findUnique` n'accepte pas de critère non unique.
    const user = await prisma.user.findFirst({
      where: publicProfileWhere(slug, currentUserId),
      include: {
        avatar: { select: { url: true } },
        /**
         * D178 — **la jointure vers `primaryAddress` a DISPARU avec son dernier
         * lecteur.** Elle ne servait qu'à la ville du profil, qui vient
         * désormais de `User`. Le commentaire six lignes plus haut dit
         * « aucune jointure chargée pour rien » : la laisser l'aurait démenti.
         *
         * *Supprimer plutôt que vider* — une jointure morte finit par être
         * relue comme une source possible.
         */
        carrierPage: true,
      },
    });

    // D67 1A — profil masqué : 404 pour tout le monde sauf le propriétaire (qui le voit
    // marqué « masqué »). Ceinture et bretelles : le filtre ci-dessus est la garde.
    if (!user || user.isDeleted || (user.profilePublic === false && currentUserId !== user.id)) {
      // D-5 : un seul corps d'erreur — et les deux branches restent indiscernables en temps.
      return next(new NotFoundError("User not found.", { code: "USER_NOT_FOUND" }));
    }

    const isOwnProfile = currentUserId === user.id;
    const isCarrier = isCarrierActive(user);

    const [
      tripsForRoutes,
      availableTripsPreview,
      availableTripsCount,
      carrierReviewsPreview,
      carrierReviewsCount,
      shipperReviewsPreview,
      shipperReviewsCount,
      followersCount,
      followingCount,
      myFollow,
      myBlock,
    ] = await Promise.all([
      isCarrier
        ? prisma.trip.findMany({
          where: {
            userId: user.id,
            status: { in: ["PUBLISHED", "COMPLETED", "PAUSED", "ARCHIVED"] },
          },
          select: { originCity: true, destinationCity: true },
        })
        : Promise.resolve([]),

      isCarrier
        ? prisma.trip.findMany({
          where: {
            userId: user.id,
            status: "PUBLISHED",
            departureAt: { gt: new Date() },
          },
          orderBy: { departureAt: "asc" },
          take: PREVIEW_TRIPS_LIMIT,
          select: {
            id: true,
            transportMode: true,
            originCity: true,
            destinationCity: true,
            departureAt: true,
            flightType: true,
            trainTripType: true,
            carTripFlexibility: true,
            minPriceCents: true,
            currencyCode: true,
          },
        })
        : Promise.resolve([]),

      isCarrier
        ? prisma.trip.count({
          where: {
            userId: user.id,
            status: "PUBLISHED",
            departureAt: { gt: new Date() },
          },
        })
        : Promise.resolve(0),

      prisma.review.findMany({
        // B5/D53 — seuls les avis RÉVÉLÉS sont publics (double-aveugle)
        where: { subjectUserId: user.id, kind: ReviewKind.AS_CARRIER, revealedAt: { not: null } },
        orderBy: { createdAt: "desc" },
        take: PREVIEW_REVIEWS_LIMIT,
        include: {
          authorUser: {
            select: {
              firstName: true,
              lastName: true,
              avatar: { select: { url: true } },
            },
          },
        },
      }),

      prisma.review.count({
        where: { subjectUserId: user.id, kind: ReviewKind.AS_CARRIER, revealedAt: { not: null } },
      }),

      prisma.review.findMany({
        where: { subjectUserId: user.id, kind: ReviewKind.AS_SHIPPER, revealedAt: { not: null } },
        orderBy: { createdAt: "desc" },
        take: PREVIEW_REVIEWS_LIMIT,
        include: {
          authorUser: {
            select: {
              firstName: true,
              lastName: true,
              avatar: { select: { url: true } },
            },
          },
        },
      }),

      prisma.review.count({
        where: { subjectUserId: user.id, kind: ReviewKind.AS_SHIPPER, revealedAt: { not: null } },
      }),

      prisma.userFollow.count({ where: { followedId: user.id } }),
      prisma.userFollow.count({ where: { followerId: user.id } }),

      currentUserId && currentUserId !== user.id
        ? prisma.userFollow.findUnique({
          where: {
            followerId_followedId: {
              followerId: currentUserId,
              followedId: user.id,
            },
          },
          select: { notifyNextTrip: true },
        })
        : Promise.resolve(null),

      /**
       * D245 — « ai-JE bloqué ce membre ? », et jamais l'inverse.
       *
       * La lecture passe par `blocagePose`, l'UNIQUE lecture orientée du dépôt
       * (`@packages/libs/blocage/load`) : servir le sens inverse apprendrait à
       * la cible qu'elle est bloquée, ce que BLO-02 interdit — doctrine SIG-04
       * (« la cible n'apprend jamais qui l'a signalée ») transposée au blocage.
       *
       * On ne refait donc pas la requête ici. *Une source de vérité que l'on
       * n'importe pas est un commentaire* (D110) : les deux lectures
       * bidirectionnelles de la recherche vivent déjà dans ce paquet, celle-ci
       * les rejoint.
       *
       * Place dans le `Promise.all` : jumelle de `myFollow` juste au-dessus,
       * même condition d'entrée et même repli pour un visiteur.
       */
      blocagePose(prisma as unknown as BlocageDb, currentUserId, user.id),
    ]);

    console.log(`[${ts()}] [getUserPublic] 📊 myFollow=${myFollow ? "EXISTS" : "null"} followersCount=${followersCount}`);

    const carrierPage = user.carrierPage;

    const dto = {
      /**
       * R56.3 — **L'IDENTIFIANT DU MEMBRE, ET CE N'EST PAS UNE OUVERTURE.**
       *
       * Le bouton « Discuter avec X » de cette page ouvre un fil direct, et
       * `POST /messages/direct` prend un `memberId`. Le `publicSlug` est
       * l'adresse PUBLIQUE, pas l'identité : faire résoudre le slug par le
       * message-service lui donnerait une seconde façon de nommer un membre —
       * *deux façons de nommer la même chose divergent* (D185).
       *
       * ⚠️ **Et ce champ n'est pas un secret qu'on lâcherait ici** : la fiche
       * publique d'un trajet sert DÉJÀ `tripper.id` au visiteur anonyme
       * (`trip.controller.ts`, DTO `PublicTripper`). L'omettre ici était une
       * incohérence, pas une protection — *une protection qu'une route accorde
       * et qu'une autre refuse ne protège rien.*
       */
      id: user.id,
      publicSlug: user.publicSlug ?? "",
      firstName: user.firstName,
      lastInitial: getLastInitial(user.lastName),
      avatarUrl: user.avatar?.url ?? null,
      memberSince: user.createdAt,

      isMe: currentUserId === user.id,
      hidden: user.profilePublic === false, // D67 — seul le propriétaire arrive ici avec hidden=true
      /**
       * D178 — **UNE SEULE SOURCE, ET CE N'EST PLUS L'ADRESSE DE LA BOUTIQUE.**
       *
       * Ces trois lignes lisaient `carrierPage.primaryAddress` : l'adresse
       * créée par l'onboarding Voyageur (A42). Conséquence mesurée le
       * 04/12/2026 : **12 comptes sur 227** pouvaient afficher une ville, alors
       * que `showCity` est posé sur `User` pour tout le monde — un interrupteur
       * qui promet une capacité absente.
       *
       * Le lieu déclaré vit maintenant sur `User`, à côté du drapeau qui le
       * gouverne. *Un fait a une seule source* (D140) : on ne lit PAS « l'un
       * sinon l'autre », parce que les deux divergeraient au premier
       * changement — le rattrapage (`backfill-lieu-du-membre.ts`) a recopié les
       * 12 adresses existantes AVANT que cette lecture ne change.
       */
      location: {
        city: user.showCity === false ? null : user.city ?? null,
        country: user.showCity === false ? null : user.country ?? null,
        countryCode: user.showCity === false ? null : user.countryCode ?? null,
      },

      stats: {
        tripsPublishedCount: carrierPage?.totalTripsPublished ?? 0,
        parcelsCarriedCount: carrierPage?.totalParcelsCarried ?? 0,
        parcelsSentCount: user.parcelsSentCount,
      },

      tripperRating:
        isCarrier && carrierPage
          ? { average: carrierPage.ratingsAvg, count: carrierPage.ratingsCount }
          : null,

      shipperRating: {
        average: user.shipperRatingsAvg,
        count: user.shipperRatingsCount,
      },

      // B5 / D29① — réputation visible : niveau + faits (calculés par le deal-service, dénormalisés)
      // D327 — la projection vient du contrat, elle n'est plus recopiée ici : la
      // contrepartie d'un deal sert exactement la même (deal-service). *Deux
      // copies d'une même projection sont deux projections.*
      reputation: {
        carrier:
          isCarrier && carrierPage
            ? reputationPublique({
                level: carrierPage.reputationLevel,
                ratingsAvg: carrierPage.ratingsAvg,
                ratingsCount: carrierPage.ratingsCount,
                completedDealsCount: carrierPage.completedDealsCount,
                lateCancellationsCount: carrierPage.lateCancellationsCount,
              })
            : null,
        shipper: reputationPublique({
          level: user.shipperReputationLevel,
          ratingsAvg: user.shipperRatingsAvg,
          ratingsCount: user.shipperRatingsCount,
          completedDealsCount: user.shipperCompletedDealsCount,
          lateCancellationsCount: user.shipperLateCancellationsCount,
        }),
      },

      tripper:
        isCarrier && carrierPage
          ? {
            bio: carrierPage.bio,
            badges: {
              isVerified: carrierPage.isVerified,
              isSuperCarrier: carrierPage.isSuperCarrier,
            },
            topRoutes: calculateTopRoutes(tripsForRoutes),
            availableTripsPreview: availableTripsPreview.map(toTripPreview),
            availableTripsCount,
            reviewsPreview: carrierReviewsPreview.map(toReviewPreview),
            reviewsCount: carrierReviewsCount,
          }
          : null,

      shipper: {
        reviewsPreview: shipperReviewsPreview.map(toReviewPreview),
        reviewsCount: shipperReviewsCount,
      },

      follow: {
        followersCount,
        followingCount,
        isFollowedByMe: currentUserId ? myFollow !== null : null,
        notifyNextTrip: myFollow?.notifyNextTrip ?? null,
      },

      isOwnProfile,

      /**
       * D245 / BLO-02 — `null` pour un visiteur (pas de « moi » à comparer),
       * booléen pour un membre connecté. Il n'existe AUCUN champ pour le sens
       * inverse, et c'est la règle : l'interface ne peut pas dire ce que le
       * serveur ne sert pas.
       */
      blockedByMe: currentUserId && !isOwnProfile ? myBlock : null,
    };

    res.status(200).json({ success: true, user: dto });
  } catch (error) {
    next(error);
  }
};

// ───────────────────────────────────────────────────────
// GET /users/:slug/public/reviews
// ───────────────────────────────────────────────────────

export const listUserPublicReviews: RequestHandler = async (req, res, next) => {
  try {
    const { slug } = req.params;

    if (!slug || typeof slug !== "string") {
      next(new ValidationError("Invalid slug.", { code: "INVALID_SLUG" }));
      return;
    }

    const kindParam = String(req.query.kind ?? "").toUpperCase();
    const kind: ReviewKind =
      kindParam === "AS_SHIPPER" ? ReviewKind.AS_SHIPPER : ReviewKind.AS_CARRIER;

    const limit = parseLimit(req.query.limit);
    const cursor =
      typeof req.query.cursor === "string" && req.query.cursor.length > 0
        ? req.query.cursor
        : undefined;

    const user = await prisma.user.findUnique({
      where: { publicSlug: slug },
      select: { id: true, isDeleted: true, profilePublic: true },
    });

    if (!user || user.isDeleted || (user.profilePublic === false && (req as { user?: { id?: string } }).user?.id !== user.id)) { // D67 1A
      // D-5 : un seul corps d'erreur — et les deux branches restent indiscernables en temps.
      return next(new NotFoundError("User not found.", { code: "USER_NOT_FOUND" }));
    }

    const items = await prisma.review.findMany({
      where: { subjectUserId: user.id, kind },
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      include: {
        authorUser: {
          select: {
            firstName: true,
            lastName: true,
            avatar: { select: { url: true } },
          },
        },
      },
    });

    const hasNext = items.length > limit;
    const reviews = hasNext ? items.slice(0, limit) : items;
    const nextCursor = hasNext ? reviews[reviews.length - 1].id : null;

    res.status(200).json({
      success: true,
      reviews: reviews.map(toReviewPreview),
      nextCursor,
    });
  } catch (error) {
    next(error);
  }
};

// ───────────────────────────────────────────────────────
// GET /users/:slug/public/trips
// ───────────────────────────────────────────────────────

export const listUserPublicTrips: RequestHandler = async (req, res, next) => {
  try {
    const { slug } = req.params;

    if (!slug || typeof slug !== "string") {
      next(new ValidationError("Invalid slug.", { code: "INVALID_SLUG" }));
      return;
    }

    const limit = parseLimit(req.query.limit);
    const cursor =
      typeof req.query.cursor === "string" && req.query.cursor.length > 0
        ? req.query.cursor
        : undefined;

    const user = await prisma.user.findUnique({
      where: { publicSlug: slug },
      select: { id: true, isDeleted: true, carrierStatus: true, profilePublic: true },
    });

    if (!user || user.isDeleted || (user.profilePublic === false && (req as { user?: { id?: string } }).user?.id !== user.id)) { // D67 1A
      // D-5 : un seul corps d'erreur — et les deux branches restent indiscernables en temps.
      return next(new NotFoundError("User not found.", { code: "USER_NOT_FOUND" }));
    }

    if (user.carrierStatus !== "ACTIVE") {
      res.status(200).json({ success: true, trips: [], nextCursor: null });
      return;
    }

    const items = await prisma.trip.findMany({
      where: {
        userId: user.id,
        status: "PUBLISHED",
        departureAt: { gt: new Date() },
      },
      orderBy: { departureAt: "asc" },
      take: limit + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      select: {
        id: true,
        transportMode: true,
        originCity: true,
        destinationCity: true,
        departureAt: true,
        flightType: true,
        trainTripType: true,
        carTripFlexibility: true,
        minPriceCents: true,
        currencyCode: true,
      },
    });

    const hasNext = items.length > limit;
    const trips = hasNext ? items.slice(0, limit) : items;
    const nextCursor = hasNext ? trips[trips.length - 1].id : null;

    res.status(200).json({
      success: true,
      trips: trips.map(toTripPreview),
      nextCursor,
    });
  } catch (error) {
    next(error);
  }
};

// ───────────────────────────────────────────────────────
// POST /users/:slug/follow
// ───────────────────────────────────────────────────────

export const followUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log(`\n[${ts()}] [followUser] 🎬 START - slug=${req.params.slug} userId=${req.user?.id}`);
    console.log(`[${ts()}] [followUser] 📍 Referer:`, req.headers.referer);
    console.log(`[${ts()}] [followUser] 📍 User-Agent:`, req.headers["user-agent"]?.slice(0, 60));

    if (!req.user) {
      console.log(`[${ts()}] [followUser] ❌ No req.user`);
      return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    }

    const { slug } = req.params;
    const followerId = req.user.id;

    const { notifyNextTrip = true } = req.body as { notifyNextTrip?: boolean };
    console.log(`[${ts()}] [followUser] 📦 body:`, req.body);

    const followed = await prisma.user.findUnique({
      where: { publicSlug: slug },
      select: { id: true, isDeleted: true, profilePublic: true },
    });
    console.log(`[${ts()}] [followUser] 👤 followed user:`, followed);

    if (!followed || followed.isDeleted) {
      console.log(`[${ts()}] [followUser] ❌ Followed user not found or deleted`);
      return next(new ValidationError("User not found.", { code: "USER_NOT_FOUND" }));
    }

    if (followed.id === followerId) {
      console.log(`[${ts()}] [followUser] ❌ Cannot follow yourself`);
      return next(new ValidationError("You cannot follow yourself.", { code: "CANNOT_FOLLOW_SELF" }));
    }

    // Count BEFORE upsert
    const countBefore = await prisma.userFollow.count();
    console.log(`[${ts()}] [followUser] 🔢 BEFORE upsert: count=${countBefore}`);

    console.log(`[${ts()}] [followUser] 🔄 calling upsert followerId=${followerId} followedId=${followed.id}`);

    const follow = await prisma.userFollow.upsert({
      where: {
        followerId_followedId: {
          followerId,
          followedId: followed.id,
        },
      },
      update: { notifyNextTrip: Boolean(notifyNextTrip) },
      create: {
        followerId,
        followedId: followed.id,
        notifyNextTrip: Boolean(notifyNextTrip),
      },
    });

    console.log(`[${ts()}] [followUser] ✅ upsert result:`, JSON.stringify(follow));

    // Count AFTER upsert
    const countAfter = await prisma.userFollow.count();
    console.log(`[${ts()}] [followUser] 🔢 AFTER upsert: count=${countAfter}`);

    return res.status(200).json({
      success: true,
      message: "User followed.",
      follow: {
        notifyNextTrip: follow.notifyNextTrip,
      },
    });
  } catch (error) {
    console.error(`[${ts()}] [followUser] 💥 ERROR:`, error);
    return next(error);
  }
};

// ───────────────────────────────────────────────────────
// DELETE /users/:slug/follow
// ───────────────────────────────────────────────────────

export const unfollowUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log(`\n[${ts()}] [unfollowUser] 🎬 START - slug=${req.params.slug} userId=${req.user?.id}`);
    console.log(`[${ts()}] [unfollowUser] 📍 Referer:`, req.headers.referer);
    console.log(`[${ts()}] [unfollowUser] 📍 User-Agent:`, req.headers["user-agent"]?.slice(0, 60));

    if (!req.user) {
      console.log(`[${ts()}] [unfollowUser] ❌ No req.user`);
      return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
    }

    const { slug } = req.params;
    const followerId = req.user.id;

    const followed = await prisma.user.findUnique({
      where: { publicSlug: slug },
      select: { id: true },
    });

    if (!followed) {
      console.log(`[${ts()}] [unfollowUser] ❌ Followed user not found`);
      return next(new ValidationError("User not found.", { code: "USER_NOT_FOUND" }));
    }

    // Count BEFORE delete
    const countBefore = await prisma.userFollow.count();
    console.log(`[${ts()}] [unfollowUser] 🔢 BEFORE delete: count=${countBefore}`);

    console.log(`[${ts()}] [unfollowUser] 🔄 calling deleteMany followerId=${followerId} followedId=${followed.id}`);

    const result = await prisma.userFollow.deleteMany({
      where: {
        followerId,
        followedId: followed.id,
      },
    });

    console.log(`[${ts()}] [unfollowUser] 🗑️ deleteMany result:`, JSON.stringify(result));

    // Count AFTER delete
    const countAfter = await prisma.userFollow.count();
    console.log(`[${ts()}] [unfollowUser] 🔢 AFTER delete: count=${countAfter}`);

    return res.status(200).json({
      success: true,
      message: "User unfollowed.",
    });
  } catch (error) {
    console.error(`[${ts()}] [unfollowUser] 💥 ERROR:`, error);
    return next(error);
  }
};

// ───────────────────────────────────────────────────────
// PATCH /users/:slug/follow
// ───────────────────────────────────────────────────────

export const updateFollowPreferences = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log(`\n[${ts()}] [updateFollowPreferences] 🎬 START - slug=${req.params.slug} userId=${req.user?.id}`);

    if (!req.user) return next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));

    const { slug } = req.params;
    const followerId = req.user.id;

    const { notifyNextTrip } = req.body as { notifyNextTrip?: boolean };

    if (typeof notifyNextTrip !== "boolean") {
      return next(new ValidationError("notifyNextTrip (boolean) is required.", { code: "MISSING_FIELDS" }));
    }

    const followed = await prisma.user.findUnique({
      where: { publicSlug: slug },
      select: { id: true },
    });

    if (!followed) {
      return next(new ValidationError("User not found.", { code: "USER_NOT_FOUND" }));
    }

    const existing = await prisma.userFollow.findUnique({
      where: {
        followerId_followedId: {
          followerId,
          followedId: followed.id,
        },
      },
    });

    if (!existing) {
      return next(new ValidationError("You must follow this user first.", { code: "NOT_FOLLOWING" }));
    }

    const updated = await prisma.userFollow.update({
      where: {
        followerId_followedId: {
          followerId,
          followedId: followed.id,
        },
      },
      data: { notifyNextTrip },
    });

    console.log(`[${ts()}] [updateFollowPreferences] ✅ updated:`, JSON.stringify(updated));

    return res.status(200).json({
      success: true,
      follow: {
        notifyNextTrip: updated.notifyNextTrip,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// ───────────────────────────────────────────────────────
// GET /me/following
// ───────────────────────────────────────────────────────

type FollowingUserDto = {
  id: string;
  publicSlug: string | null;
  firstName: string;
  lastInitial: string;
  avatarUrl: string | null;
  isCarrier: boolean;
  carrierRatingAvg: number | null;
  carrierRatingCount: number;
  totalTripsPublished: number;
  nextUpcomingTrip: {
    id: string;
    originCity: string;
    destinationCity: string;
    originCountryCode: string | null;
    originCountry: string | null;
    destinationCountryCode: string | null;
    destinationCountry: string | null;
    departureAt: Date;
  } | null;
};

type FollowingItemDto = {
  user: FollowingUserDto;
  followedAt: Date;
  notifyNextTrip: boolean;
};

export const listMyFollowing: RequestHandler = async (
  req: AuthenticatedRequest,
  res,
  next
) => {
  try {
    if (!req.user) {
      next(new AuthError("Unauthorized", { code: "UNAUTHENTICATED" }));
      return;
    }

    const followerId = req.user.id;

    const follows = await prisma.userFollow.findMany({
      where: { followerId },
      include: {
        followed: {
          include: {
            avatar: { select: { url: true } },
            carrierPage: {
              select: {
                ratingsAvg: true,
                ratingsCount: true,
                totalTripsPublished: true,
              },
            },
            trips: {
              where: {
                status: "PUBLISHED",
                departureAt: { gt: new Date() },
              },
              orderBy: { departureAt: "asc" },
              take: 1,
              select: {
                id: true,
                originCity: true,
                destinationCity: true,
                // D131 — le PAYS voyage avec la ville. Le code ISO est la source
                // de vérité (le texte stocké est figé dans la langue du créateur
                // du trajet) ; le texte ne sert qu'en dernier recours.
                originCountryCode: true,
                originCountry: true,
                destinationCountryCode: true,
                destinationCountry: true,
                departureAt: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const validFollows = follows.filter((f) => !f.followed.isDeleted);

    const items: FollowingItemDto[] = validFollows.map((f) => {
      const u = f.followed;
      const isCarrier = isCarrierActive(u);
      const tripCandidate = u.trips[0];

      const nextUpcomingTrip =
        tripCandidate &&
        tripCandidate.originCity &&
        tripCandidate.destinationCity &&
        tripCandidate.departureAt
          ? {
            id: tripCandidate.id,
            originCity: tripCandidate.originCity,
            destinationCity: tripCandidate.destinationCity,
            originCountryCode: tripCandidate.originCountryCode,
            originCountry: tripCandidate.originCountry,
            destinationCountryCode: tripCandidate.destinationCountryCode,
            destinationCountry: tripCandidate.destinationCountry,
            departureAt: tripCandidate.departureAt,
          }
          : null;

      return {
        user: {
          id: u.id,
          publicSlug: u.publicSlug,
          firstName: u.firstName,
          lastInitial: getLastInitial(u.lastName),
          avatarUrl: u.avatar?.url ?? null,
          isCarrier,
          carrierRatingAvg: u.carrierPage?.ratingsAvg ?? null,
          carrierRatingCount: u.carrierPage?.ratingsCount ?? 0,
          totalTripsPublished: u.carrierPage?.totalTripsPublished ?? 0,
          nextUpcomingTrip,
        },
        followedAt: f.createdAt,
        notifyNextTrip: f.notifyNextTrip,
      };
    });

    items.sort((a, b) => {
      const aHasTrip = a.user.nextUpcomingTrip !== null;
      const bHasTrip = b.user.nextUpcomingTrip !== null;
      if (aHasTrip !== bHasTrip) return aHasTrip ? -1 : 1;
      if (aHasTrip && bHasTrip) {
        return (
          new Date(a.user.nextUpcomingTrip!.departureAt).getTime() -
          new Date(b.user.nextUpcomingTrip!.departureAt).getTime()
        );
      }
      return new Date(b.followedAt).getTime() - new Date(a.followedAt).getTime();
    });

    res.status(200).json({
      success: true,
      count: items.length,
      following: items,
    });
  } catch (error) {
    next(error);
  }
};
