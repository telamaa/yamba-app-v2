/**
 * @packages/libs/blocage — « ne plus faire affaire avec cette personne » (D244, BLO-01…05)
 * =========================================================================================
 * Règles PURES, sans Prisma : la lecture vit dans `load.ts` (Prisma injecté),
 * sur la forme exacte de `@packages/libs/trust`. L'alias générique `@packages/*`
 * résout ce dossier, donc aucun `webpack.config.js` n'a été touché.
 *
 * Ce que le blocage EST, mesuré sur CE produit et non recopié d'un autre
 * (D244 0B) : bloquer, c'est **refuser toute nouvelle affaire**.
 *
 * ── CE PARAGRAPHE A ÉTÉ FAUX PENDANT UN LOT, ET C'EST LA LEÇON ──────────────
 * Il disait, jusqu'à R56.2 : *« il n'existe aucune messagerie libre ici — une
 * `Conversation` naît d'un deal accepté et de rien d'autre, et deux membres ne
 * se lient qu'en UN point (`POST /deals`) […] il n'y a aucun message à
 * empêcher »*. C'était **exact le jour où il a été écrit** (D244) et **faux le
 * jour où D338 a livré le fil direct** : il existe désormais un second point de
 * liaison (`POST /messages/direct`) et des messages à empêcher.
 *
 * *Un commentaire qui décrit un monde disparu ment avec l'autorité d'une
 * règle* — et celui-ci aurait fait conclure, à qui l'aurait lu de bonne foi,
 * que le blocage n'a rien à faire du côté de la messagerie. Il est donc corrigé
 * **dans le lot même qui l'invalide**, et non « plus tard ».
 *
 * ── LES DEUX POINTS DE LIAISON, AUJOURD'HUI ─────────────────────────────────
 *  · `POST /deals` — deal-service, `affaireBloquee` (D244) ;
 *  · `POST /messages/direct` **et** l'écriture dans un fil direct —
 *    message-service, `fil-direct.service.ts` (D338 1E ①). Le fil déjà ouvert
 *    reste LISIBLE : un blocage vaut pour la suite (BLO-01), il ne reprend rien.
 *
 * Les cinq règles :
 *  - **BLO-01** un blocage ne touche JAMAIS un deal vivant (ni sa conversation,
 *    ni son code, ni son escrow, ni l'avis qui suivra) — il vaut pour la SUITE ;
 *  - **BLO-02** il mord dans les DEUX sens, avec le même refus NEUTRE
 *    (`BLOCKED`, jamais `YOU_ARE_BLOCKED` : dire à quelqu'un qu'il est bloqué
 *    transforme une mise à distance en motif de représailles — doctrine SIG-04) ;
 *  - **BLO-03** c'est un ÉTAT, pas un événement : l'opération est idempotente ;
 *  - **BLO-04** aucune notification, aucun e-mail, aucun événement sortant ;
 *  - **BLO-05** ce n'est PAS un signal de modération : ni seuil de revue, ni
 *    TrustScore, ni file admin. Le signalement reste le canal de la modération.
 */

/** Un couple orienté, tel qu'il est stocké. */
export type Blocage = { blockerUserId: string; blockedUserId: string };

export type BlocageVerdict =
  | { allowed: true; reason: null }
  | { allowed: false; reason: "OWN_TARGET" };

/**
 * BLO-01 — qui peut bloquer qui.
 *
 * Une seule chose est refusée : se bloquer soi-même. On ne refuse PAS un
 * blocage parce qu'un deal est en cours : ce serait le refuser exactement quand
 * il compte, puisqu'on bloque après une mauvaise expérience et non avant.
 */
export function peutBloquer(input: { blockerUserId: string; blockedUserId: string }): BlocageVerdict {
  if (!input.blockerUserId || !input.blockedUserId) return { allowed: false, reason: "OWN_TARGET" };
  if (input.blockerUserId === input.blockedUserId) return { allowed: false, reason: "OWN_TARGET" };
  return { allowed: true, reason: null };
}

/**
 * BLO-02 — le prédicat qui tranche une nouvelle affaire, dans les DEUX sens.
 *
 * `blocages` est l'ensemble des couples lus pour la paire ; l'appelant n'a pas
 * à savoir lequel des deux sens a été trouvé, et c'est délibéré : le refus doit
 * être le même des deux côtés.
 */
export function affaireRefusee(a: string, b: string, blocages: readonly Blocage[]): boolean {
  return blocages.some(
    (x) =>
      (x.blockerUserId === a && x.blockedUserId === b) ||
      (x.blockerUserId === b && x.blockedUserId === a)
  );
}

/**
 * Les identifiants à ÉCARTER d'une liste servie à `viewerId`, dans les deux sens.
 *
 * Sert le filtre de recherche (D244 2A) : *un contrôle qui affiche une valeur
 * qu'il n'applique pas est pire qu'un contrôle vide* (D99 3C) — proposer un
 * trajet dont la réservation répondra 409 est ce défaut exact.
 */
export function aEcarterPour(viewerId: string, blocages: readonly Blocage[]): string[] {
  const hors = new Set<string>();
  for (const x of blocages) {
    if (x.blockerUserId === viewerId) hors.add(x.blockedUserId);
    if (x.blockedUserId === viewerId) hors.add(x.blockerUserId);
  }
  hors.delete(viewerId); // un blocage de soi-même n'existe pas (BLO-01), mais une donnée abîmée ne doit pas vider une recherche
  return [...hors];
}

/** Le `where` d'une lecture de paire, écrit une seule fois pour les trois services. */
export function ouPourLaPaire(a: string, b: string) {
  return {
    OR: [
      { blockerUserId: a, blockedUserId: b },
      { blockerUserId: b, blockedUserId: a },
    ],
  };
}

/** Le `where` de tous les blocages touchant un membre, dans un sens ou l'autre. */
export function ouPourLeMembre(userId: string) {
  return { OR: [{ blockerUserId: userId }, { blockedUserId: userId }] };
}

/**
 * Le `where` d'un blocage ORIENTÉ : « est-ce MOI qui ai posé celui-ci ? »
 *
 * D245 — c'est le seul sens qu'une interface a le droit de montrer. Les deux
 * `where` ci-dessus sont bidirectionnels parce qu'ils servent à REFUSER, où le
 * refus doit être identique des deux côtés (BLO-02). Celui-ci sert à
 * AFFICHER : servir l'autre sens apprendrait à la cible qu'elle est bloquée,
 * ce qui transforme une mise à distance en motif de représailles (SIG-04).
 *
 * *Une lecture qui refuse et une lecture qui affiche n'ont pas le même droit
 * de savoir, et c'est pour cela qu'elles ont deux fonctions.*
 */
export function ouPourLeBlocagePose(blockerUserId: string, blockedUserId: string) {
  return { blockerUserId, blockedUserId };
}
