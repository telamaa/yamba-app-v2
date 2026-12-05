import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type {
  SavedRoute,
  CreateSavedRoutePayload,
  UpdateSavedRoutePayload,
} from "@/lib/saved-route.types";

type CreateResponse = {
  success: boolean;
  message: string;
  savedRoute: SavedRoute;
};

type UpdateResponse = {
  success: boolean;
  message: string;
  savedRoute: SavedRoute;
};

/**
 * Hook : créer une nouvelle alerte route.
 */
export function useCreateSavedRoute() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateSavedRoutePayload) => {
      return apiFetch<CreateResponse>("/saved-routes", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-routes"] });
    },
  });
}

/**
 * Hook : mettre à jour une alerte existante (dates, prefs).
 */
export function useUpdateSavedRoute() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
                         id,
                         payload,
                       }: {
      id: string;
      payload: UpdateSavedRoutePayload;
    }) => {
      return apiFetch<UpdateResponse>(`/saved-routes/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-routes"] });
    },
  });
}

/**
 * **`useDeleteSavedRoute` A ÉTÉ SUPPRIMÉ (D175), et non laissé en place.**
 *
 * Il couplait dans le temps deux gestes que la fenêtre d'annulation doit
 * séparer : retirer la ligne du cache (`onMutate`) et envoyer le `DELETE`
 * (`mutationFn`). Le retrait est désormais local d'abord, et l'écriture part à
 * la fermeture de la fenêtre — voir `hooks/useRetraitDeSouhait.ts`, qui porte
 * aussi la leçon ANO-WEB-29 (le toast est levé dans le hook, la carte étant
 * démontée avant la réponse).
 *
 * *Supprimer plutôt que vider* : un hook mort vers le même endpoint est un
 * second chemin que quelqu'un rebranchera dans six mois.
 */

/**
 * Hook : prolonger une alerte.
 *
 * **D216 — LA DURÉE N'EST PLUS ÉCRITE ICI.** Elle est réglable
 * (`savedRoutes.extensionMonths`) : le serveur l'applique et la DIT dans sa
 * réponse (`extendedByMonths`). *Un front ne décide jamais, il reflète ce que
 * l'API répond* — et un commentaire qui annonce « 6 mois » deviendrait faux au
 * premier réglage.
 */
export type ProlongationFaite = UpdateResponse & { extendedByMonths?: number };

export function useExtendSavedRoute() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return apiFetch<ProlongationFaite>(`/saved-routes/${id}/extend`, {
        method: "POST",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-routes"] });
    },
  });
}
