/**
 * useFilDirect.ts — le fil DIRECT côté client (R56.3, D338)
 * =========================================================
 * Mêmes cadences que le fil de deal (`useMessaging.ts`) : sondage lent sur la
 * liste (20 s), sondage court sur un fil ouvert (3 s), rien en arrière-plan.
 * *Deux messageries qui sondent à deux rythmes différents sont deux messageries.*
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useToast } from "@/components/ui/Toast";
import {
  getDirectThread,
  getDirectThreads,
  markDirectThreadRead,
  openDirectThread,
  postDirectMessage,
} from "@/components/dashboard/messages/direct.api";
import { lireLeCodeDErreur } from "@/lib/api/refus-de-l-api";
import { lienVersLeFilDirect } from "@/lib/messagerie/fil-avec-un-membre";
import { refusDOuvertureDuFil } from "@/lib/messagerie/refus-du-fil-direct";

export const DIRECT_THREADS_QUERY_KEY = ["me", "direct-threads"] as const;
export const directThreadQueryKey = (id: string) => ["me", "direct-threads", id] as const;

/** Mes fils directs : sondage lent, suffisant pour une liste et une pastille. */
export function useDirectThreads(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: DIRECT_THREADS_QUERY_KEY,
    queryFn: getDirectThreads,
    enabled: options?.enabled ?? true,
    staleTime: 10_000,
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

/** Un fil ouvert : sondage court. `active` coupe le sondage quand la vue est cachée. */
export function useDirectThread(threadId: string | null, options?: { active?: boolean }) {
  return useQuery({
    queryKey: directThreadQueryKey(threadId ?? "none"),
    queryFn: () => getDirectThread(threadId as string),
    enabled: !!threadId,
    staleTime: 1_000,
    refetchInterval: options?.active === false ? false : 3_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

/** Invalide le fil ET la liste : le dernier message et les non-lus vivent aux deux endroits. */
function useRefreshBoth(threadId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: directThreadQueryKey(threadId) });
    void queryClient.invalidateQueries({ queryKey: DIRECT_THREADS_QUERY_KEY });
  };
}

export function usePostDirectMessage(threadId: string) {
  const refresh = useRefreshBoth(threadId);
  return useMutation({ mutationFn: (body: string) => postDirectMessage(threadId, body), onSuccess: refresh });
}

export function useMarkDirectThreadRead(threadId: string) {
  const refresh = useRefreshBoth(threadId);
  return useMutation({ mutationFn: () => markDirectThreadRead(threadId), onSuccess: refresh });
}

/**
 * LE QUATRIÈME ÉTAT DU BOUTON « Discuter avec X » — **une action, pas un lien.**
 *
 * Elle poste sur `/messages/direct`, geste **idempotent** : le serveur rend le
 * fil existant ou en crée un, et l'appelant n'a pas à savoir lequel des deux.
 * Le fil reçu est déposé dans le cache pour que l'écran s'affiche **sans second
 * aller-retour** — exactement ce que fait `useOpenDealThread` depuis A137.
 *
 * ⚠️ **Le refus reste NEUTRE à l'écran.** Le serveur ne dit jamais qui a bloqué
 * qui (SIG-04 / BLO-02) ; une interface qui écrirait « cette personne vous a
 * bloqué » **annulerait la mesure du serveur depuis le front**. La table de
 * correspondance vit dans un module pur et sous fiche, pas dans ce crochet.
 */
export function useOpenDirectThread() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const t = useTranslations("messaging");
  const mutation = useMutation({
    mutationFn: (memberId: string) => openDirectThread(memberId),
    onSuccess: (reponse) => {
      queryClient.setQueryData(directThreadQueryKey(reponse.thread.id), reponse);
      void queryClient.invalidateQueries({ queryKey: DIRECT_THREADS_QUERY_KEY });
      // Le lien vient du module partagé, jamais recomposé ici : *une source de
      // vérité que l'on n'importe pas est un commentaire* (D110).
      router.push(lienVersLeFilDirect(reponse.thread.id));
    },
    onError: (err) => {
      // R30.6 / D297 — **le lecteur PARTAGÉ**, jamais un déballage à la main de
      // `response.data.details.code`. Le premier jet en écrivait un : le
      // balayage `plafond-de-l-export.spec.ts` l'a compté comme un DIXIÈME
      // lecteur et a rougi. *Un recensement n'est utile que s'il refuse le
      // suivant* — et ici le remède n'était pas de l'inscrire à la dette, mais
      // d'employer ce qui existait.
      toast({ type: "error", message: t(`direct.refus.${refusDOuvertureDuFil(lireLeCodeDErreur(err))}`) });
    },
  });
  return { open: (memberId: string) => mutation.mutate(memberId), isPending: mutation.isPending };
}
