/**
 * block.service.ts — « ne plus faire affaire avec cette personne » (D244, BLO-01…05)
 * ===================================================================================
 * Trois gestes membres, **aucune** surface admin : un blocage n'est pas un
 * dossier de modération (BLO-05). Il n'envoie aucun e-mail, n'écrit aucun
 * événement sortant et ne notifie jamais la personne bloquée (BLO-04) — *dire à
 * quelqu'un qu'il a été bloqué transforme une mise à distance en motif de
 * représailles*, qui est la doctrine de SIG-04 appliquée au blocage.
 *
 * La cible est désignée par son **slug** public, comme pour un signalement : le
 * DTO public d'un membre ne porte pas son id.
 *
 * Et le blocage ne touche **jamais** un deal vivant (BLO-01) : ce service
 * n'écrit rien d'autre que sa propre collection, ne lit aucun `Booking` et
 * n'appelle aucun autre service.
 */
import prisma from "@packages/libs/prisma";
import { NotFoundError, ValidationError } from "@packages/error-handler";
import { nomPublicMisEnForme } from "@packages/noms";
import type { BlockItem, BlocksResponse, CreateBlockResponse } from "@packages/api-contracts";
import { peutBloquer } from "@packages/libs/blocage";

type Row = Record<string, unknown>;
export type BlockDb = {
  user: { findFirst(args: Row): Promise<Row | null>; findMany(args: Row): Promise<Row[]> };
  userBlock: {
    findFirst(args: Row): Promise<Row | null>;
    findMany(args: Row): Promise<Row[]>;
    create(args: Row): Promise<Row>;
    deleteMany(args: Row): Promise<{ count: number }>;
  };
};

/** Le membre servi dans une liste de blocages : son nom PUBLIC, jamais son nom complet. */
const CHAMPS_DU_MEMBRE = {
  id: true,
  publicSlug: true,
  firstName: true,
  lastName: true,
  avatar: { select: { url: true } },
} as const;

function enItem(membre: Row, createdAt: Date): BlockItem {
  const avatar = membre.avatar as { url?: string } | null;
  return {
    userSlug: String(membre.publicSlug ?? ""),
    displayName: nomPublicMisEnForme(membre.firstName as string | null, membre.lastName as string | null),
    avatarUrl: avatar?.url ?? null,
    createdAt: createdAt.toISOString(),
  };
}

export function makeBlockService(deps: { db?: BlockDb } = {}) {
  const db = deps.db ?? (prisma as unknown as BlockDb);

  /**
   * Résout un slug en membre visible, ou 404.
   *
   * Même garde que `resolveTarget` d'un signalement : un profil non public ou
   * supprimé n'existe pas pour ce geste — répondre 201 révélerait son existence.
   */
  async function resoudre(slug: string): Promise<Row> {
    const membre = await db.user.findFirst({
      where: { publicSlug: slug, isDeleted: false, profilePublic: true },
      select: CHAMPS_DU_MEMBRE,
    });
    if (!membre) throw new NotFoundError("Member not found.", { code: "USER_NOT_FOUND" });
    return membre;
  }

  return {
    /**
     * POST /me/blocks — **idempotent** (BLO-03 : un blocage est un ÉTAT).
     *
     * Bloquer deux fois rend le même état avec `alreadyBlocked: true`, sans
     * échouer : *un geste que l'interface peut rejouer après une coupure réseau
     * ne doit pas rendre 409.* C'est la différence avec un signalement, qui est
     * un ÉVÉNEMENT et dont le doublon est refusé — deux signalements seraient
     * deux voix dans une file, deux blocages sont un seul état.
     */
    async createBlock(blockerUserId: string, targetRef: string): Promise<CreateBlockResponse> {
      const cible = await resoudre(targetRef);
      const blockedUserId = String(cible.id);
      const verdict = peutBloquer({ blockerUserId, blockedUserId });
      if (!verdict.allowed) {
        throw new ValidationError("You cannot block yourself.", { code: verdict.reason });
      }
      const existant = await db.userBlock.findFirst({
        where: { blockerUserId, blockedUserId },
        select: { createdAt: true },
      });
      if (existant) {
        return { block: enItem(cible, existant.createdAt as Date), alreadyBlocked: true };
      }
      const cree = await db.userBlock.create({
        data: { blockerUserId, blockedUserId },
        select: { createdAt: true },
      });
      return { block: enItem(cible, cree.createdAt as Date), alreadyBlocked: false };
    },

    /**
     * DELETE /me/blocks/:slug — idempotent lui aussi, et pour la même raison.
     *
     * Débloquer ce qui n'est pas bloqué est l'état demandé : on ne distingue
     * pas, plutôt que d'apprendre au demandeur l'état exact de sa propre liste
     * par un code d'erreur.
     *
     * Et il rend **la liste rafraîchie**, pas un corps vide : le seul écran qui
     * débloque EST une liste, et il la redemanderait dans la milliseconde.
     * *Une réponse vide qui provoque immédiatement une seconde requête n'est
     * pas plus économe, elle est seulement plus bavarde.*
     */
    async removeBlock(blockerUserId: string, targetRef: string): Promise<BlocksResponse> {
      const cible = await resoudre(targetRef);
      await db.userBlock.deleteMany({ where: { blockerUserId, blockedUserId: String(cible.id) } });
      return this.listBlocks(blockerUserId);
    },

    /**
     * GET /me/blocks — la liste que le membre a POSÉE, jamais celle qu'il subit.
     *
     * Servir les blocages reçus apprendrait au membre qu'il a été bloqué, ce
     * que BLO-02 interdit. La lecture est donc orientée, là où la GARDE d'une
     * nouvelle affaire lit les deux sens.
     */
    async listBlocks(blockerUserId: string): Promise<BlocksResponse> {
      const lignes = await db.userBlock.findMany({
        where: { blockerUserId },
        orderBy: { createdAt: "desc" },
        take: 200,
        select: { blockedUserId: true, createdAt: true },
      });
      if (lignes.length === 0) return { items: [], total: 0 };
      const membres = await db.user.findMany({
        where: { id: { in: lignes.map((l) => String(l.blockedUserId)) } },
        select: CHAMPS_DU_MEMBRE,
      });
      const parId = new Map(membres.map((m) => [String(m.id), m]));
      const items = lignes
        .map((l) => {
          const membre = parId.get(String(l.blockedUserId));
          // Un membre supprimé depuis (D63) n'a plus de page : le blocage perd
          // son objet et sort de la liste. Il reste en base, parce que le
          // compte anonymisé garde son id et qu'une suppression de blocage
          // serait une écriture sur un geste que personne n'a demandé.
          return membre ? enItem(membre, l.createdAt as Date) : null;
        })
        .filter((x): x is BlockItem => x !== null);
      return { items, total: items.length };
    },
  };
}

export type BlockService = ReturnType<typeof makeBlockService>;
