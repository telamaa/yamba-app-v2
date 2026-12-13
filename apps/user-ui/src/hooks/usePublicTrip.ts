/**
 * usePublicTrip — Hook React Query pour récupérer un trip public
 *
 * Appel non-authentifié à GET /trips/:id/public.
 * Pas de { requireAuth: true } parce que la route est publique.
 */

import { useQuery } from "@tanstack/react-query";
import apiClient from "@/lib/api-client";
import type { PublicTrip, PublicTripResponse } from "@/lib/public-trip.types";

const BASE = "/trips";

/**
 * **R41.3 — POURQUOI UNE OPTION, ET PAS UN NOUVEAU DÉFAUT.**
 *
 * Trois écrans consomment ce hook, et **un seul** a besoin d'une capacité
 * fraîche : le tunnel de réservation, où `remainingKg` décide de ce qu'on peut
 * encore envoyer. Abaisser `staleTime` pour tout le monde ferait re-demander le
 * trajet à chaque retour d'onglet sur une fiche publique, pour rien.
 *
 * *Une justification de fraîcheur vaut pour le contexte qui l'a motivée*
 * (D104) : l'appelant dit donc POURQUOI il la veut, et le nom le dit aussi —
 * `surveillerLaCapacite`, pas `staleTime: 0`. *Les rôles se lisent dans les
 * usages ; un nombre nu invite à inventer le nombre voisin* (D185).
 *
 * Les trois observateurs partagent la MÊME clé de cache, donc une seule entrée :
 * le rafraîchissement demandé par le tunnel profite aussi aux autres, sans
 * qu'aucun n'ait à le réclamer.
 */
export type OptionsDeTrajetPublic = {
  /** Le tunnel de réservation : `remainingKg` décide, il doit être frais. */
  surveillerLaCapacite?: boolean;
};

export function usePublicTrip(tripId: string | null, options: OptionsDeTrajetPublic = {}) {
  const surveille = options.surveillerLaCapacite === true;
  return useQuery<PublicTrip, Error>({
    queryKey: ["public-trip", tripId],
    queryFn: async () => {
      if (!tripId) throw new Error("Trip id is required");
      const res = await apiClient.get<PublicTripResponse>(
        `${BASE}/${tripId}/public`
      );
      return res.data.trip;
    },
    enabled: !!tripId,
    // **PAS DE MINUTEUR.** La demande proposait « rafraîchie régulièrement » ;
    // l'instant qui compte est l'ENVOI, où le serveur revérifie atomiquement
    // (CAP-01). Un sondage ajoute du trafic sans rien garantir de plus. On
    // rafraîchit donc au RETOUR sur l'écran, et rien d'autre.
    refetchOnWindowFocus: surveille,
    refetchOnMount: surveille ? "always" : true,
    staleTime: surveille ? 0 : 5 * 60 * 1000,
    retry: (failureCount, error) => {
      const status = (error as any)?.response?.status;
      if (status === 404) return false;
      return failureCount < 2;
    },
  });
}
