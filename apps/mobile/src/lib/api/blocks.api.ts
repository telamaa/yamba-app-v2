/**
 * blocks.api.ts — les trois gestes de « ne plus faire affaire » (D245).
 * ======================================================================
 * Le socle serveur est celui de D244 : `POST /auth/me/blocks`,
 * `GET /auth/me/blocks`, `DELETE /auth/me/blocks/:slug`. Aucune route admin —
 * un blocage n'est pas un dossier (BLO-05).
 *
 * La cible est désignée par son **slug** public, comme pour un signalement :
 * le DTO public d'un membre ne porte pas son identifiant, et le serveur
 * résout. *Une API qui demande un identifiant que son propre DTO public ne
 * sert pas oblige l'appelant à le deviner.*
 *
 * `bloquer` est IDEMPOTENT côté serveur (BLO-03 : 201 à la création, 200 si
 * l'état existait déjà) et le reste ici : on ne transforme pas un 200 en
 * erreur, sinon un double appui après une coupure réseau afficherait un échec
 * là où tout va bien.
 */
import { apiFetch } from './client';

/** Une ligne de la liste, telle que le serveur la sert (`BlockItem`). */
export type MembreBloque = {
  slug: string;
  nom: string;
  avatarUrl: string | null;
  bloqueLe: string;
};

type BlockItemDto = {
  userSlug?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  createdAt?: string | null;
};

function enMembre(dto: BlockItemDto, repli: string): MembreBloque {
  return {
    slug: dto.userSlug ?? repli,
    nom: dto.displayName ?? '',
    avatarUrl: dto.avatarUrl ?? null,
    bloqueLe: dto.createdAt ?? '',
  };
}

/**
 * BLO-03 — poser l'état. Rend `dejaBloque` pour que l'écran sache distinguer
 * « c'est fait » de « c'était déjà fait », sans que la seconde soit un échec.
 */
export async function bloquerLeMembre(slug: string): Promise<{ membre: MembreBloque; dejaBloque: boolean }> {
  const body = await apiFetch<{ block?: BlockItemDto; alreadyBlocked?: boolean }>('/auth/me/blocks', {
    method: 'POST',
    body: { targetRef: slug },
  });
  return {
    membre: enMembre(body.block ?? {}, slug),
    dejaBloque: body.alreadyBlocked === true,
  };
}

/** Défaire l'état. Le serveur répond 200 même s'il n'y avait rien (BLO-03). */
export async function debloquerLeMembre(slug: string): Promise<void> {
  await apiFetch(`/auth/me/blocks/${encodeURIComponent(slug)}`, { method: 'DELETE' });
}

/** La liste que J'AI posée — jamais celle que je subis (BLO-02). */
export async function listerLesMembresBloques(): Promise<MembreBloque[]> {
  const body = await apiFetch<{ items?: BlockItemDto[] }>('/auth/me/blocks');
  const items = Array.isArray(body.items) ? body.items : [];
  return items.map((i) => enMembre(i, ''));
}
