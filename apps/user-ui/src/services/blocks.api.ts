/**
 * blocks.api.ts — les trois gestes de « ne plus faire affaire » (D245)
 * =====================================================================
 * Socle serveur de D244 : `POST /auth/me/blocks`, `GET /auth/me/blocks`,
 * `DELETE /auth/me/blocks/:slug`. Aucune surface admin — un blocage n'est pas
 * un dossier de modération (BLO-05).
 *
 * La cible est le **slug** public, comme pour un signalement : le DTO public
 * d'un membre ne porte pas son identifiant, et le serveur résout.
 *
 * Et `blockMember` est IDEMPOTENT (BLO-03) : 201 à la création, 200 si l'état
 * existait déjà. On ne transforme pas le second en erreur — un double clic
 * après une coupure réseau afficherait un échec là où tout va bien.
 */
import apiClient from "@/lib/api-client";

export type BlockedMember = {
  userSlug: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
};

export const blockMember = async (slug: string): Promise<{ block: BlockedMember; alreadyBlocked: boolean }> =>
  (
    await apiClient.post<{ block: BlockedMember; alreadyBlocked: boolean }>(
      "/auth/me/blocks",
      { targetRef: slug },
      { requireAuth: true },
    )
  ).data;

export const unblockMember = async (slug: string): Promise<void> => {
  await apiClient.delete(`/auth/me/blocks/${encodeURIComponent(slug)}`, { requireAuth: true });
};

/** La liste que J'AI posée — jamais celle que je subis (BLO-02). */
export const fetchMyBlocks = async (): Promise<BlockedMember[]> =>
  (await apiClient.get<{ items: BlockedMember[]; total: number }>("/auth/me/blocks", { requireAuth: true })).data.items;
