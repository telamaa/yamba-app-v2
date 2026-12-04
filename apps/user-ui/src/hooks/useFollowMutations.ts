import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner"; // D174
import { FENETRE_DANNULATION_MS } from "@/lib/retrait-annulable"; // D174
import { apiFetch } from "@/lib/api";
import type { PublicUser } from "@/lib/public-user.types";
import type { FollowingItem } from "@/lib/following.types";

export function useFollowUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
                         slug,
                         notifyNextTrip = true,
                       }: {
      slug: string;
      notifyNextTrip?: boolean;
    }) => {
      return apiFetch(`/users/${slug}/follow`, {
        method: "POST",
        body: JSON.stringify({ notifyNextTrip }),
      });
    },
    onMutate: async ({ slug, notifyNextTrip = true }) => {
      await queryClient.cancelQueries({ queryKey: ["public-user", slug] });

      const previous = queryClient.getQueryData<PublicUser>([
        "public-user",
        slug,
      ]);

      if (previous) {
        queryClient.setQueryData<PublicUser>(["public-user", slug], {
          ...previous,
          follow: {
            ...previous.follow,
            isFollowedByMe: true,
            notifyNextTrip,
            followersCount: previous.follow.isFollowedByMe
              ? previous.follow.followersCount
              : previous.follow.followersCount + 1,
          },
        });
      }

      return { previous };
    },
    onError: (_err, { slug }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["public-user", slug], context.previous);
      }
    },
    onSettled: (_data, _err, { slug }) => {
      queryClient.invalidateQueries({ queryKey: ["public-user", slug] });
      // ✨ NEW : refetch la liste following pour faire apparaître le nouveau follow
      queryClient.invalidateQueries({ queryKey: ["following"] });
    },
  });
}

/**
 * ANO-WEB-31 (recette 5.11, même classe qu'ANO-WEB-29) — les retours (toast) se déclarent ICI :
 * le désabonnement est OPTIMISTE (la carte « Voyageurs suivis » est retirée avant la réponse),
 * le composant est démonté, et TanStack Query n'appelle jamais les callbacks passés à `mutate`
 * d'un composant démonté. Ceux du hook survivent.
 */
export function useUnfollowUser(
  retours: {
    onSuccess?: () => void;
    onError?: () => void;
    /**
     * Les deux libellés du toast d'annulation. **Passés en paramètre et non lus
     * ici** : un hook qui appellerait `useTranslations` imposerait son espace de
     * noms à tous ses appelants, et `next-intl` n'est pas disponible dans un
     * module de hooks partagé. *L'appelant connaît sa langue ; le hook connaît
     * son mécanisme.*
     */
    messages?: { retire: string; annuler: string };
  } = {}
) {
  const queryClient = useQueryClient();
  const { mutate: resuivre } = useFollowUser();
  const messages = retours.messages ?? { retire: "", annuler: "" };
  /**
   * Le réglage « me prévenir du prochain trajet » tel qu'il était AVANT le
   * retrait. Une variable de portée du hook et non un état : elle n'a pas à
   * provoquer de rendu, et elle ne vit que le temps d'un geste.
   */
  let notifyAvant = true;

  return useMutation({
    mutationFn: async (slug: string) => {
      return apiFetch(`/users/${slug}/follow`, {
        method: "DELETE",
      });
    },
    onMutate: async (slug) => {
      await queryClient.cancelQueries({ queryKey: ["public-user", slug] });
      await queryClient.cancelQueries({ queryKey: ["following"] }); // ✨ NEW

      const previous = queryClient.getQueryData<PublicUser>([
        "public-user",
        slug,
      ]);
      // ✨ NEW : snapshot du cache following
      const previousFollowing = queryClient.getQueryData<FollowingItem[]>([
        "following",
      ]);

      if (previous) {
        queryClient.setQueryData<PublicUser>(["public-user", slug], {
          ...previous,
          follow: {
            ...previous.follow,
            isFollowedByMe: false,
            notifyNextTrip: null,
            followersCount: previous.follow.isFollowedByMe
              ? Math.max(0, previous.follow.followersCount - 1)
              : previous.follow.followersCount,
          },
        });
      }

      // ✨ NEW : retire l'item de la liste following immédiatement
      if (previousFollowing) {
        queryClient.setQueryData<FollowingItem[]>(
          ["following"],
          previousFollowing.filter((item) => item.user.publicSlug !== slug)
        );
      }

      // D174 — on retient le réglage d'avant pour que l'annulation le rende tel
      // quel, au lieu de le réinitialiser à son défaut.
      notifyAvant =
        previousFollowing?.find((i) => i.user.publicSlug === slug)?.notifyNextTrip ?? true;

      return { previous, previousFollowing };
    },
    onSuccess: (_data, slug) => {
      /**
       * D174 — **LE TOAST PORTE UNE ANNULATION, et il est levé ICI et non dans
       * la carte.** ANO-WEB-31 l'avait déjà mesuré pour le toast de succès : *la
       * carte est démontée par le retrait optimiste avant la réponse*, donc un
       * rappel passé à `mutate` ne serait jamais appelé. L'annulation subit la
       * même contrainte — et elle est pire à manquer qu'un simple accusé.
       *
       * L'annulation **re-suit** par la même route : elle est donc optimiste
       * elle aussi, et se défait si le serveur refuse. *Une annulation qui
       * n'emprunte pas le chemin normal est un second chemin à maintenir.*
       */
      toast(messages.retire, {
        duration: FENETRE_DANNULATION_MS,
        /**
         * `useFollowUser` prend un objet et non une chaîne : on NE remet pas
         * `notifyNextTrip` à son défaut sans le dire. Il valait `true` par
         * défaut avant le retrait, et l'annulation rend l'état d'avant — pas un
         * état neuf. *Une annulation qui change un réglage au passage n'est pas
         * une annulation.*
         */
        action: {
          label: messages.annuler,
          onClick: () => resuivre({ slug, notifyNextTrip: notifyAvant }),
        },
      });
      retours.onSuccess?.();
    },
    onError: (_err, slug, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["public-user", slug], context.previous);
      }
      // ✨ NEW : rollback du cache following
      if (context?.previousFollowing) {
        queryClient.setQueryData(["following"], context.previousFollowing);
      }
      retours.onError?.();
    },
    onSettled: (_data, _err, slug) => {
      queryClient.invalidateQueries({ queryKey: ["public-user", slug] });
      // ✨ NEW
      queryClient.invalidateQueries({ queryKey: ["following"] });
    },
  });
}

export function useUpdateFollowPreferences() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
                         slug,
                         notifyNextTrip,
                       }: {
      slug: string;
      notifyNextTrip: boolean;
    }) => {
      return apiFetch(`/users/${slug}/follow`, {
        method: "PATCH",
        body: JSON.stringify({ notifyNextTrip }),
      });
    },
    onMutate: async ({ slug, notifyNextTrip }) => {
      await queryClient.cancelQueries({ queryKey: ["public-user", slug] });
      await queryClient.cancelQueries({ queryKey: ["following"] }); // ✨ NEW

      const previous = queryClient.getQueryData<PublicUser>([
        "public-user",
        slug,
      ]);
      // ✨ NEW
      const previousFollowing = queryClient.getQueryData<FollowingItem[]>([
        "following",
      ]);

      if (previous) {
        queryClient.setQueryData<PublicUser>(["public-user", slug], {
          ...previous,
          follow: { ...previous.follow, notifyNextTrip },
        });
      }

      // ✨ NEW : flip notifyNextTrip dans la liste following
      if (previousFollowing) {
        queryClient.setQueryData<FollowingItem[]>(
          ["following"],
          previousFollowing.map((item) =>
            item.user.publicSlug === slug
              ? { ...item, notifyNextTrip }
              : item
          )
        );
      }

      return { previous, previousFollowing };
    },
    onError: (_err, { slug }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["public-user", slug], context.previous);
      }
      // ✨ NEW
      if (context?.previousFollowing) {
        queryClient.setQueryData(["following"], context.previousFollowing);
      }
    },
    onSettled: (_data, _err, { slug }) => {
      queryClient.invalidateQueries({ queryKey: ["public-user", slug] });
      // ✨ NEW
      queryClient.invalidateQueries({ queryKey: ["following"] });
    },
  });
}
