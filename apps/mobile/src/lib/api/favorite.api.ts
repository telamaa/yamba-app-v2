/**
 * favorite.api.ts — la couche API de l'onglet « Favoris » (A210)
 * ==============================================================
 * L'onglet regroupe TROIS objets de la même famille, servis par trois
 * endpoints qui existaient DÉJÀ (aucun endpoint mobile — A204/A205) :
 *   • Trajets   → `GET /trips/favorites`  (trip-service, D46)
 *   • Souhaits  → `GET /saved-routes`     (auth-service, alertes de route)
 *   • Voyageurs → `GET /me/following`     (auth-service, abonnements)
 *
 * `GET /trips/favorites` rend le MÊME DTO que la recherche
 * (`YambaTripResultDto`) : la carte de résultat se réutilise telle quelle,
 * aucun composant d'affichage en double.
 *
 * Membre uniquement — le Bearer part par défaut (`requireAuth` d'apiFetch) ;
 * le serveur reste seul juge des refus via `details.code`.
 */
import { apiFetch } from './client';
import type { TripSearchResult } from './search.api';

export type TripFavoriteState = { tripId: string; isFavorite: boolean };

export function addTripFavorite(tripId: string): Promise<TripFavoriteState> {
  return apiFetch<TripFavoriteState>(`/trips/${tripId}/favorite`, { method: 'POST' });
}

export function removeTripFavorite(tripId: string): Promise<TripFavoriteState> {
  return apiFetch<TripFavoriteState>(`/trips/${tripId}/favorite`, { method: 'DELETE' });
}

// ─── Segment « Trajets » ────────────────────────────────────────────────
/** Les trajets mis de côté. Un favori SURVIT à la fin du trajet (D46) : le
 *  tri serveur est le plus récent d'abord, l'écran sépare actifs et passés. */
export function listFavoriteTrips(): Promise<{ trips: TripSearchResult[]; totalCount: number }> {
  return apiFetch<{ trips: TripSearchResult[]; totalCount: number }>('/trips/favorites');
}

// ─── Segment « Souhaits » ───────────────────────────────────────────────
/** Une alerte de route : « préviens-moi quand quelqu'un part d'ici vers là ». */
export type SavedRoute = {
  id: string;
  originCity: string;
  originCountryCode: string;
  destinationCity: string;
  destinationCountryCode: string;
  earliestDate: string | null;
  latestDate: string | null;
  includeNearby: boolean;
  emailEnabled: boolean;
  inAppEnabled: boolean;
  isActive: boolean;
  expiresAt: string;
  createdAt: string;
};

/**
 * Un lieu, tel que le sélecteur de ville natif le rend — et tel que le serveur
 * l'attend pour apparier.
 *
 * **Six champs, et c'est assez** : l'appariement se joue en trois paliers —
 * `placeId` exact, codes ISO + ville normalisée, puis pays + distance de moins
 * de 50 km. Le serveur accepte aussi `cityCode`, `region` et `regionCode` ;
 * **aucun palier ne les consulte**, et le site lui-même envoie `cityCode: null`.
 * *Une capacité ne se mesure pas au nombre de champs, mais à ceux que la règle
 * consulte.*
 */
export type LieuDAlerte = {
  ville: string;
  pays: string | null;
  codePays: string | null;
  placeId: string | null;
  lat: number | null;
  lng: number | null;
};

export type NouvelleAlerte = {
  depart: LieuDAlerte;
  arrivee: LieuDAlerte;
  debut: string | null;
  fin: string | null;
  villesProches: boolean;
  parEmail: boolean;
};

/**
 * Créer une alerte de trajet (D197).
 *
 * L'écran vide des alertes disait au membre « Crée une alerte… » sans qu'aucun
 * bouton ni aucun appel ne le permette : le serveur exposait `POST
 * /saved-routes` depuis toujours, le téléphone ne savait que lister, supprimer
 * et basculer l'e-mail.
 *
 * Elle JETTE comme ses voisines : le refus qui compte est **409
 * `SAVED_ROUTE_LIMIT`** (vingt alertes), et l'avaler ferait croire à une
 * création réussie.
 */
export function creerUneAlerte(alerte: NouvelleAlerte): Promise<unknown> {
  return apiFetch<unknown>('/saved-routes', {
    method: 'POST',
    body: {
      originCity: alerte.depart.ville,
      originCityCode: null,
      originCountry: alerte.depart.pays,
      originCountryCode: alerte.depart.codePays,
      originRegion: null,
      originRegionCode: null,
      originPlaceId: alerte.depart.placeId,
      originLat: alerte.depart.lat,
      originLng: alerte.depart.lng,
      destinationCity: alerte.arrivee.ville,
      destinationCityCode: null,
      destinationCountry: alerte.arrivee.pays,
      destinationCountryCode: alerte.arrivee.codePays,
      destinationRegion: null,
      destinationRegionCode: null,
      destinationPlaceId: alerte.arrivee.placeId,
      destinationLat: alerte.arrivee.lat,
      destinationLng: alerte.arrivee.lng,
      earliestDate: alerte.debut,
      latestDate: alerte.fin,
      includeNearby: alerte.villesProches,
      emailEnabled: alerte.parEmail,
    },
  });
}

export async function listSavedRoutes(): Promise<SavedRoute[]> {
  const page = await apiFetch<{ savedRoutes: SavedRoute[] }>('/saved-routes');
  return page.savedRoutes ?? [];
}

/**
 * Supprimer une alerte — D125 1C.
 *
 * Une alerte ne se supprimait que depuis le site : un geste de deux secondes
 * qui obligeait à ouvrir un ordinateur. La route existe depuis la première
 * version des alertes.
 *
 * (D197 — la phrase disait « elle se créait depuis le téléphone » ; c'était
 * inexact, et la création n'est arrivée ici que ce jour-là.)
 */
export function deleteSavedRoute(id: string): Promise<unknown> {
  return apiFetch<unknown>(`/saved-routes/${id}`, { method: 'DELETE' });
}

/**
 * L'e-mail d'une alerte, allumé ou éteint — la même bascule que le site.
 *
 * C'est le seul interrupteur que le MEMBRE a : `PATCH /saved-routes/:id`
 * accepte `emailEnabled`, jamais `isActive`. Mettre une alerte « en pause » à
 * la main n'existe donc nulle part dans le produit (D125 1D).
 *
 * **D198 — `isActive` existe maintenant pour de bon, mais il n'est pas à
 * lui.** C'est le cron d'expiration qui l'éteint, et la prolongation qui le
 * rallume. *Un état que le produit PRODUIT n'est pas pour autant un réglage* :
 * le membre agit sur l'échéance, jamais sur l'interrupteur.
 */
export function setSavedRouteEmail(id: string, emailEnabled: boolean): Promise<unknown> {
  return apiFetch<unknown>(`/saved-routes/${id}`, {
    method: 'PATCH',
    body: { emailEnabled },
  });
}

/**
 * Prolonger une alerte de six mois (D198).
 *
 * **La route existe depuis la première version ; le téléphone ne l'appelait
 * pas, et le site si.** D197 l'avait notée « absente des deux fronts » : elle
 * ne l'était que d'ici. *Une dette se relit avant d'être payée.*
 *
 * Le serveur fait trois choses d'un coup (`extendSavedRoute`, auth-service) :
 * il repousse l'échéance de six mois, remet `expiryWarningSentAt` à `null` —
 * ce qui rouvre le droit à un avertissement pour la NOUVELLE échéance — et
 * repose `isActive: true`. **Une alerte éteinte revit donc**, ce qui est tout
 * l'intérêt : le membre retrouve son trajet au lieu de le ressaisir.
 *
 * Elle JETTE comme ses voisines : `ROUTE_ALERT_NOT_FOUND` et `NOT_OWNER` sont
 * les deux refus, et les avaler ferait croire à une prolongation réussie.
 */
export type ProlongationFaite = {
  /**
   * **D216 — LA DURÉE QUE LE SERVEUR A APPLIQUÉE.** Elle est réglable
   * (`savedRoutes.extensionMonths`), donc le client ne peut pas la deviner :
   * *un front ne décide jamais, il reflète ce que l'API répond.* Absente d'une
   * réponse ancienne, on retombe sur la constante partagée.
   */
  readonly extendedByMonths?: number;
};

export function prolongerUneAlerte(id: string): Promise<ProlongationFaite> {
  return apiFetch<ProlongationFaite>(`/saved-routes/${id}/extend`, { method: 'POST' });
}

// ─── Segment « Voyageurs » ──────────────────────────────────────────────
export type FollowedCarrier = {
  user: {
    id: string;
    publicSlug: string;
    firstName: string;
    lastInitial: string;
    avatarUrl: string | null;
    carrierRatingAvg: number | null;
    carrierRatingCount: number;
    totalTripsPublished: number;
    /**
     * D131 — LE PROCHAIN TRAJET ÉTAIT DÉCLARÉ AU MAUVAIS ENDROIT, SOUS LE
     * MAUVAIS NOM. Le serveur le sert dans `user.nextUpcomingTrip`
     * (`listMyFollowing`, auth-service) ; l'app déclarait `nextTrip` À LA
     * RACINE de l'élément. Conséquence : l'onglet « Voyageurs » affichait
     * « Pas de prochain trajet » **quoi qu'il arrive**.
     *
     * Troisième forme de D127 en trois jours : un champ qui traverse le
     * réseau et meurt à la déclaration — ici parce que le nom n'existe pas.
     */
    nextUpcomingTrip: {
      id: string;
      originCity: string;
      destinationCity: string;
      originCountryCode: string | null;
      originCountry: string | null;
      destinationCountryCode: string | null;
      destinationCountry: string | null;
      departureAt: string;
    } | null;
  };
  followedAt: string;
  notifyNextTrip: boolean;
};

export async function listMyFollowing(): Promise<FollowedCarrier[]> {
  const page = await apiFetch<{ following: FollowedCarrier[] }>('/me/following');
  return page.following ?? [];
}
