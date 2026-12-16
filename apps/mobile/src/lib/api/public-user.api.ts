/**
 * public-user.api.ts — le profil public d'un membre (D141).
 * ==========================================================
 * `GET /users/:slug/public` sert **exactement** les faits de D29 ① : un
 * niveau, et ce qui le compose. L'app ne les avait jamais lus — `grep -rn
 * "reputation" apps/mobile/src` rendait zéro.
 *
 * LE NIVEAU EST SERVI, JAMAIS DÉDUIT. La fiche d'un trajet écrivait « Nouveau
 * Voyageur » dès que le nombre d'avis valait 0 ; c'est faux pour un Voyageur
 * qui a terminé douze courses dont aucune note n'est encore révélée — et le
 * double-aveugle de D53 produit exactement cette situation.
 */
import { niveauDeReputation, type ReputationPublique } from '@/lib/reputation';

import { apiFetch } from './client';

export type { ReputationPublique };

export type AvisPublic = {
  id: string;
  note: number;
  commentaire: string | null;
  auteur: string;
  publieLe: string;
};

export type ProfilPublic = {
  /**
   * ⚠️ **AJOUTÉ EN R56.4 — ET SON ABSENCE ÉTAIT UN DÉFAUT D102.**
   *
   * `POST /messages/direct` prend un `memberId`, pas un slug : sans ce champ,
   * l'app ne POUVAIT pas ouvrir un fil depuis un profil public. Le serveur le
   * sert depuis R56.3 (`PublicUser.id`), et cette projection le jetait — *un
   * champ servi que la projection du client ne déclare pas meurt au
   * `JSON.parse`.* Second cas du même défaut dans le même lot, après
   * `ConversationDeLaListe.interlocuteur.id`.
   *
   * Chaîne vide quand un serveur plus ancien ne le sert pas : le bouton de
   * discussion lit alors l'état `chargement` et ne propose aucun geste, ce qui
   * est exactement ce qu'il doit faire (`etatDuBoutonDeDiscussion`).
   */
  id: string;
  slug: string;
  prenom: string;
  initiale: string;
  avatarUrl: string | null;
  membreDepuis: string | null;
  ville: string | null;
  pays: string | null;
  /** Non nul seulement si la personne est Voyageur. */
  voyageur: ReputationPublique | null;
  expediteur: ReputationPublique | null;
  avis: AvisPublic[];
  verifie: boolean;
  superVoyageur: boolean;
  /** `null` pour un visiteur non connecté : on ne propose pas un geste qu'il ne peut pas faire. */
  suiviParMoi: boolean | null;
  /**
   * D245 / BLO-02 — AI-JE bloqué cette personne. `null` pour un visiteur.
   *
   * Il n'existe aucun champ pour le sens inverse, et c'est la règle : le
   * serveur ne le sert pas, donc l'app ne peut pas l'afficher.
   */
  bloqueParMoi: boolean | null;
  /** Mon propre profil : aucun geste de suivi, aucune invitation à se suivre soi-même. */
  cestMoi: boolean;
};

type ReputationDto = {
  level?: string | null;
  ratingsAvg?: number | null;
  ratingsCount?: number | null;
  completedDealsCount?: number | null;
  lateCancellationsCount?: number | null;
};

type ProfilDto = {
  id?: string | null;
  publicSlug?: string | null;
  firstName?: string | null;
  lastInitial?: string | null;
  avatarUrl?: string | null;
  memberSince?: string | null;
  isMe?: boolean;
  location?: { city?: string | null; country?: string | null } | null;
  reputation?: { carrier?: ReputationDto | null; shipper?: ReputationDto | null } | null;
  tripper?: { isVerified?: boolean; isSuperCarrier?: boolean; reviewsPreview?: unknown[] } | null;
  shipper?: { reviewsPreview?: unknown[] } | null;
  follow?: { isFollowedByMe?: boolean | null } | null;
  /** D245 / BLO-02 — mon blocage SUR lui, jamais le sien sur moi. */
  blockedByMe?: boolean | null;
};

const nombre = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function reputation(dto: ReputationDto | null | undefined): ReputationPublique | null {
  if (!dto) return null;
  return {
    niveau: niveauDeReputation(dto.level),
    noteMoyenne: nombre(dto.ratingsAvg),
    nombreDAvis: nombre(dto.ratingsCount),
    dealsTermines: nombre(dto.completedDealsCount),
    annulationsTardives: nombre(dto.lateCancellationsCount),
  };
}

function avis(brut: unknown[] | undefined): AvisPublic[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((ligne) => {
    const a = ligne as Record<string, unknown>;
    const note = typeof a.rating === 'number' ? a.rating : null;
    if (note === null) return [];
    return [
      {
        id: String(a.id ?? `${a.createdAt}`),
        note,
        commentaire: typeof a.comment === 'string' && a.comment.trim() ? a.comment : null,
        auteur: [a.authorFirstName, a.authorLastInitial].filter(Boolean).join(' ') || '',
        publieLe: String(a.createdAt ?? ''),
      },
    ];
  });
}

export async function getProfilPublic(slug: string): Promise<ProfilPublic> {
  const body = await apiFetch<{ user: ProfilDto }>(`/users/${encodeURIComponent(slug)}/public`);
  const u = body.user ?? {};
  const avisDesDeuxRoles = [...avis(u.tripper?.reviewsPreview), ...avis(u.shipper?.reviewsPreview)];
  return {
    id: u.id ?? '',
    slug: u.publicSlug ?? slug,
    prenom: u.firstName ?? '',
    initiale: u.lastInitial ?? '',
    avatarUrl: u.avatarUrl ?? null,
    membreDepuis: u.memberSince ?? null,
    ville: u.location?.city ?? null,
    pays: u.location?.country ?? null,
    voyageur: reputation(u.reputation?.carrier),
    expediteur: reputation(u.reputation?.shipper),
    avis: avisDesDeuxRoles,
    verifie: u.tripper?.isVerified === true,
    superVoyageur: u.tripper?.isSuperCarrier === true,
    suiviParMoi: typeof u.follow?.isFollowedByMe === 'boolean' ? u.follow.isFollowedByMe : null,
    // D245 — un serveur plus ancien qui ne sert pas le champ vaut « on ne sait
    // pas », donc `null` : jamais `false`, qui affirmerait l'absence de blocage.
    bloqueParMoi: typeof u.blockedByMe === 'boolean' ? u.blockedByMe : null,
    cestMoi: u.isMe === true,
  };
}

/**
 * D141 1D — SUIVRE, DEPUIS L'ÉCRAN OÙ LE MEMBRE DÉCIDE.
 *
 * `listMyFollowing` existait depuis toujours et D131 a corrigé son affichage ;
 * **aucun écran ne savait appeler ce POST**. Un membre qui ne vit que dans
 * l'app voyait donc un onglet « Voyageurs suivis » condamné à rester vide —
 * une liste que l'on sait lire et pas remplir est une promesse à sens unique.
 */
export async function suivreLeVoyageur(slug: string, suivre: boolean): Promise<void> {
  await apiFetch<unknown>(`/users/${encodeURIComponent(slug)}/follow`, {
    method: suivre ? 'POST' : 'DELETE',
    requireAuth: true,
  });
}
