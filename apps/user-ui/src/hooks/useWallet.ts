/**
 * useWallet — GET /me/wallet (A83) : portefeuille Voyageur + paiements Expéditeur.
 * Totaux calculés SERVEUR (décision 2A) ; le front affiche, ne recalcule jamais.
 */
import { useQuery } from "@tanstack/react-query";
import apiClient from "@/lib/api-client";
import type { WalletResponse } from "@/components/dashboard/finances/wallet.types";

export const WALLET_QUERY_KEY = ["wallet"] as const;

/**
 * R42 / D328 — la période fait partie de la CLÉ de cache : deux périodes sont
 * deux réponses. Sans elle, TanStack rendrait la précédente pendant que la
 * nouvelle charge — un total pour un mois sous l'étiquette d'un autre, sur
 * l'écran de l'argent.
 */
export function useWallet(options?: { enabled?: boolean; period?: string }) {
  const period = options?.period && options.period.length > 0 ? options.period : null;
  return useQuery({
    queryKey: [...WALLET_QUERY_KEY, period] as const,
    queryFn: async () => {
      const res = await apiClient.get<WalletResponse>("/me/wallet", {
        requireAuth: true,
        ...(period ? { params: { period } } : {}),
      });
      return res.data;
    },
    staleTime: 30_000,
    enabled: options?.enabled ?? true,
  });
}
