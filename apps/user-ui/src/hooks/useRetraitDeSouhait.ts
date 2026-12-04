"use client";

/**
 * useRetraitDeSouhait — la fenêtre d'annulation, côté site (D175)
 * ================================================================
 * **CE QUE LA PAGE FAISAIT, ET POURQUOI CE N'ÉTAIT PAS TENABLE.** Supprimer une
 * alerte demandait **deux clics** : le premier changeait le bouton en
 * « Confirmer », avec auto-annulation au bout de trois secondes. Le geste était
 * donc protégé, mais par le moyen inverse de celui du téléphone — et D174 avait
 * déjà tranché pour les Voyageurs : *la confirmation cède à l'annulation.*
 *
 * **POURQUOI LE LOCAL D'ABORD, ALORS QUE LA SUPPRESSION ÉTAIT DÉJÀ OPTIMISTE.**
 * L'ancienne suppression retirait la ligne du cache tout de suite **et** envoyait
 * le `DELETE` aussitôt. Offrir une annulation là-dessus exigerait de RECRÉER
 * l'alerte — nouvel identifiant, nouvelle date de création, nouvelle fenêtre
 * d'expiration, et une prolongation perdue. Ce n'est pas une annulation, c'est
 * une autre alerte qui ressemble à la première.
 *
 * On ne détruit donc rien pendant la fenêtre : le `DELETE` part à sa fermeture.
 *
 * ── LE VIDAGE, ET LE SENS DE SON ÉCHEC ──────────────────────────────────────
 * Une fenêtre ouverte dans un composant meurt avec lui. Sur le site, deux morts
 * sont fréquentes et aucune n'est un `clearTimeout` acceptable : **quitter la
 * page** (démontage) et **fermer l'onglet** (`beforeunload`). Les deux VIDENT la
 * file — le `DELETE` part tout de suite — plutôt que de l'abandonner. *Le membre
 * a demandé un retrait, pas une intention de retrait.*
 *
 * `keepalive: true` est posé sur chaque envoi, et pas seulement sur celui de la
 * fermeture : c'est ce qui autorise une requête à survivre au document qui l'a
 * émise. Un seul chemin d'écriture, donc un seul comportement à comprendre.
 *
 * **Si le vidage échoue malgré tout, l'alerte SURVIT** et le membre la retire à
 * nouveau. C'est le bon sens d'échec : la conception inverse — détruire puis
 * proposer de recréer — perd ce que le membre voulait garder quand c'est
 * l'annulation qui échoue. *Comparer la gravité des échecs plutôt que leur
 * fréquence* (D174).
 *
 * ── LES LIBELLÉS SONT PASSÉS, JAMAIS LUS ICI ────────────────────────────────
 * Un hook qui appellerait `useTranslations` imposerait son espace de noms à tous
 * ses appelants (D174, côté site). *L'appelant connaît sa langue ; le hook
 * connaît son mécanisme.*
 *
 * ── ET LE TOAST EST LEVÉ ICI, PAS DANS LA CARTE ─────────────────────────────
 * ANO-WEB-29, conservé mot pour mot : la carte est DÉMONTÉE par le retrait
 * optimiste avant la réponse, donc un rappel passé depuis la carte ne serait
 * jamais appelé. *Un accusé manqué est un détail ; un moyen de se corriger
 * manqué est une perte.*
 */
import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { apiFetch } from "@/lib/api";
import { FENETRE_DANNULATION_MS } from "@/lib/retrait-annulable";
import type { SavedRoute } from "@/lib/saved-route.types";

/** La clé exacte de la liste affichée — la même que `useSavedRoutes`. */
const CLE = ["saved-routes", { includeInactive: false }] as const;

type Libelles = {
  /** « Alerte retirée » */
  readonly retire: string;
  /** « Annuler » */
  readonly annuler: string;
  /** « Erreur lors de la suppression » */
  readonly echec: string;
};

type Attente = {
  readonly minuteur: ReturnType<typeof setTimeout>;
  readonly toastId: string | number;
  /** La ligne et sa place, pour que l'annulation la remette OÙ ELLE ÉTAIT. */
  readonly ligne: SavedRoute;
  readonly rang: number;
};

export function useRetraitDeSouhait(libelles: Libelles) {
  const queryClient = useQueryClient();
  /**
   * Une `ref` et non un `useState` : cette file ne se rend pas. Ce qui se rend,
   * c'est le cache de TanStack Query — déjà abonné, déjà partagé par les trois
   * endroits qui lisent la liste.
   */
  const attentes = useRef(new Map<string, Attente>());

  /**
   * Confirme un retrait auprès du serveur. **Un refus ne remet pas la ligne à la
   * main : il invalide la requête.** Le serveur reste seul juge de ce qui existe,
   * et une ligne remise par le client pourrait tout aussi bien être fausse.
   */
  const confirmer = useCallback(
    async (id: string) => {
      const attente = attentes.current.get(id);
      if (attente === undefined) return;
      clearTimeout(attente.minuteur);
      attentes.current.delete(id);
      // Le bandeau part AVEC l'écriture : on ne laisse pas une annulation
      // proposée pour un geste qu'on vient de rendre définitif.
      toast.dismiss(attente.toastId);
      try {
        await apiFetch(`/saved-routes/${id}`, { method: "DELETE", keepalive: true });
      } catch {
        toast.error(libelles.echec);
      } finally {
        void queryClient.invalidateQueries({ queryKey: ["saved-routes"] });
      }
    },
    [libelles.echec, queryClient]
  );

  /** Tout ce qui attend part maintenant. Appelé aux deux morts du contexte. */
  const vider = useCallback(() => {
    for (const id of [...attentes.current.keys()]) void confirmer(id);
  }, [confirmer]);

  const retirer = useCallback(
    (route: SavedRoute) => {
      if (attentes.current.has(route.id)) return; // idempotent : un double clic
      const liste = queryClient.getQueryData<SavedRoute[]>(CLE) ?? [];
      const rang = liste.findIndex((r) => r.id === route.id);
      queryClient.setQueryData<SavedRoute[]>(
        CLE,
        liste.filter((r) => r.id !== route.id)
      );

      const toastId = toast(libelles.retire, {
        duration: FENETRE_DANNULATION_MS,
        action: {
          label: libelles.annuler,
          onClick: () => {
            const attente = attentes.current.get(route.id);
            if (attente === undefined) return;
            clearTimeout(attente.minuteur);
            attentes.current.delete(route.id);
            // **La ligne revient OÙ ELLE ÉTAIT.** Remettre la liste entière
            // d'avant ressusciterait aussi un retrait plus ancien encore ouvert.
            const courante = queryClient.getQueryData<SavedRoute[]>(CLE) ?? [];
            const remise = [...courante];
            remise.splice(attente.rang < 0 ? courante.length : attente.rang, 0, attente.ligne);
            queryClient.setQueryData<SavedRoute[]>(CLE, remise);
          },
        },
      });

      attentes.current.set(route.id, {
        minuteur: setTimeout(() => void confirmer(route.id), FENETRE_DANNULATION_MS),
        toastId,
        ligne: route,
        rang,
      });
    },
    [confirmer, libelles.annuler, libelles.retire, queryClient]
  );

  /** Quitter la page CONFIRME ce qui attend. */
  useEffect(() => vider, [vider]);

  /** Fermer l'onglet aussi — et c'est `keepalive` qui rend l'envoi possible. */
  useEffect(() => {
    window.addEventListener("beforeunload", vider);
    return () => window.removeEventListener("beforeunload", vider);
  }, [vider]);

  return { retirer };
}
