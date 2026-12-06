/**
 * load.ts — la LECTURE des blocages (Prisma injecté), D244.
 * ==========================================================
 * Même forme que `@packages/libs/trust/load.ts` : la règle est pure, l'accès
 * aux données est ici, et le client est passé en argument pour que les fiches
 * n'aient besoin d'aucune base.
 *
 * Aucune écriture : les deux gestes d'écriture vivent dans auth-service, qui
 * possède le membre. *Jamais d'écriture inter-services* — règle du dépôt.
 */
import {
  affaireRefusee,
  aEcarterPour,
  ouPourLaPaire,
  ouPourLeBlocagePose,
  ouPourLeMembre,
  type Blocage,
} from "./index";

type Row = Record<string, unknown>;
export type BlocageDb = {
  userBlock: { findMany(args: Row): Promise<Row[]> };
};

const CHAMPS = { blockerUserId: true, blockedUserId: true } as const;

function enBlocages(lignes: Row[]): Blocage[] {
  return lignes.map((l) => ({
    blockerUserId: String(l.blockerUserId),
    blockedUserId: String(l.blockedUserId),
  }));
}

/**
 * BLO-02 — « ces deux membres peuvent-ils ouvrir une NOUVELLE affaire ? »
 *
 * Deux identifiants égaux rendent `false` sans toucher la base : un membre
 * n'est pas bloqué avec lui-même, et le cas se présente dans les fiches.
 */
export async function affaireBloquee(db: BlocageDb, a: string, b: string): Promise<boolean> {
  if (!a || !b || a === b) return false;
  const lignes = await db.userBlock.findMany({ where: ouPourLaPaire(a, b), select: CHAMPS });
  return affaireRefusee(a, b, enBlocages(lignes));
}

/**
 * Les identifiants à écarter d'une liste servie à `viewerId` (D244 2A).
 *
 * Rend un tableau VIDE pour un visiteur non connecté : il n'y a pas de « qui »
 * à comparer, et une recherche anonyme n'est donc pas filtrée.
 */
export async function membresEcartesPour(db: BlocageDb, viewerId: string | null | undefined): Promise<string[]> {
  if (!viewerId) return [];
  const lignes = await db.userBlock.findMany({ where: ouPourLeMembre(viewerId), select: CHAMPS });
  return aEcarterPour(viewerId, enBlocages(lignes));
}

/**
 * D245 / BLO-02 — « ce lecteur a-t-il posé un blocage SUR ce membre ? »
 *
 * Orientée, et c'est tout son objet : elle nourrit ce qu'une interface peut
 * DIRE (« tu as bloqué cette personne », et le geste de réservation qui
 * disparaît en le disant — BLO-07). Le sens inverse n'est servi à personne.
 *
 * Rend `false` sans toucher la base pour un visiteur, pour deux identifiants
 * égaux, ou pour une valeur vide : il n'y a alors pas de « moi » à comparer.
 */
export async function blocagePose(
  db: BlocageDb,
  blockerUserId: string | null | undefined,
  blockedUserId: string | null | undefined
): Promise<boolean> {
  if (!blockerUserId || !blockedUserId || blockerUserId === blockedUserId) return false;
  const lignes = await db.userBlock.findMany({
    where: ouPourLeBlocagePose(blockerUserId, blockedUserId),
    select: CHAMPS,
  });
  return lignes.length > 0;
}
