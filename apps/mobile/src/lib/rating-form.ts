/**
 * rating-form.ts — les règles de la notation, en fonctions PURES.
 * ================================================================
 * La notation est double-aveugle (D53) : ma note part, elle n'est révélée
 * que quand l'autre a noté aussi — ou à la fin des quatorze jours. L'écran
 * a donc QUATRE visages pour un seul endroit, et c'est ce choix-là qui vit
 * ici : il se lit (et s'exécutera) sans React ni réseau.
 *
 * Les constantes miroitent `booking-rating.schema.ts` sans l'importer (zod
 * resterait dans le bundle Metro). Le serveur reste seul juge : `canRate`
 * est SON verdict, jamais une déduction de l'app (RG-MOB-1).
 */

/* ── Le contrat, en miroir ──────────────────────────────────────────────── */

export const RATING_COMMENT_MAX_LENGTH = 280;
export const RATING_MIN = 1;
export const RATING_MAX = 5;

/**
 * Les critères, PAR RÔLE NOTÉ, dans l'ordre d'affichage du site.
 *
 * D136 — les trois critères de l'Expéditeur manquaient, et leur absence était
 * motivée : « ils arriveront avec le mode Voyageur de l'app ». Ce mode existe
 * depuis D111→D116, donc la raison a expiré — **un garde-fou qui survit à sa
 * raison devient le défaut qu'il protégeait**.
 *
 * Les deux listes sont RECOPIÉES du contrat (`CARRIER_RATING_CRITERIA`,
 * `SHIPPER_RATING_CRITERIA`) : un écran ne peut pas importer le contrat, zod
 * est hors du bundle Metro (A223). Une fiche confronte la copie à la source.
 */
export const CARRIER_CRITERIA = ['PUNCTUALITY', 'COMMUNICATION', 'PARCEL_CARE'] as const;
export const SHIPPER_CRITERIA = ['DECLARATION_CLARITY', 'RESPONSIVENESS', 'PUNCTUALITY'] as const;
export type RatingCriterion =
  | (typeof CARRIER_CRITERIA)[number]
  | (typeof SHIPPER_CRITERIA)[number];
export type CriterionVote = 'UP' | 'DOWN';

/** Le rôle que l'on NOTE — c'est lui qui commande la liste des critères. */
export type RoleNote = 'CARRIER' | 'SHIPPER';

/**
 * Les critères à afficher. Le serveur ne garde de toute façon que ceux du rôle
 * noté : envoyer les autres serait sans effet, les afficher serait un mensonge.
 */
export function criteresPour(roleNote: RoleNote): readonly RatingCriterion[] {
  return roleNote === 'CARRIER' ? CARRIER_CRITERIA : SHIPPER_CRITERIA;
}

/**
 * LES CRITÈRES PARTAGÉS PAR LES DEUX RÔLES (D243).
 *
 * `PUNCTUALITY` est le seul code présent dans les DEUX listes — et il ne pose
 * pas la même question selon qui est noté :
 *
 *   · le Voyageur noté : était-il à l'heure **au rendez-vous ET à la remise** ?
 *   · l'Expéditeur noté : était-il à l'heure **au rendez-vous** ?
 *
 * **Et la nuance n'est pas cosmétique : l'Expéditeur n'assiste PAS à la
 * remise.** Le colis est remis au DESTINATAIRE, qui dicte le code (D43). Une
 * question unique demandait donc au Voyageur si l'Expéditeur était ponctuel à
 * un rendez-vous où il n'était pas.
 *
 * *Un critère partagé par deux rôles n'est pas une question partagée* — et le
 * site l'avait déjà compris : il porte `descCARRIER` et `descSHIPPER` depuis le
 * premier jour, là où le téléphone n'avait qu'un `desc`.
 */
export const CRITERES_PARTAGES: readonly RatingCriterion[] = CARRIER_CRITERIA.filter(
  (critere) => (SHIPPER_CRITERIA as readonly RatingCriterion[]).includes(critere)
);

/**
 * La clé i18n de la QUESTION d'un critère, pour le rôle noté.
 *
 * Un critère propre à un rôle n'a qu'une question (`…desc`) ; un critère
 * partagé en a une par rôle (`…descCARRIER`, `…descSHIPPER`). *Une clé
 * calculée ne se devine pas : une fiche vérifie que chacune existe dans les
 * deux langues* — c'est le défaut de D83, où une clé absente faisait lire le
 * CHEMIN de la clé à l'utilisateur.
 */
export function cleDeLaQuestion(critere: RatingCriterion, roleNote: RoleNote): string {
  return CRITERES_PARTAGES.includes(critere)
    ? `rating.criteria.${critere}.desc${roleNote}`
    : `rating.criteria.${critere}.desc`;
}

/* ── Les quatre visages de l'écran ──────────────────────────────────────── */

/**
 * `form`        — je peux noter (verdict serveur) ;
 * `sent`        — j'ai noté, l'autre pas encore : rien n'est public ;
 * `revealed`    — les deux avis sont publics, on les montre ;
 * `closed`      — les quatorze jours sont passés sans que je note ;
 * `unavailable` — le serveur dit non pour une autre raison (deal clos par
 *                 médiation, pas encore terminé) : on le dit sans inventer
 *                 laquelle.
 */
export type RatingFace = 'form' | 'sent' | 'revealed' | 'closed' | 'unavailable';

export type RatingFaceInput = {
  canRate: boolean;
  ratedByMe: boolean;
  revealedAt: string | null;
  windowEndsAt: string | null;
};

export function ratingFace(input: RatingFaceInput, nowMs: number): RatingFace {
  if (input.canRate) return 'form';
  if (input.revealedAt !== null) return 'revealed';
  if (input.ratedByMe) return 'sent';
  // Jamais noté et plus le droit : la fenêtre est passée, ou le deal n'a
  // jamais été notable. La date SERVIE tranche — pas une supposition.
  if (input.windowEndsAt !== null && Date.parse(input.windowEndsAt) <= nowMs) return 'closed';
  return 'unavailable';
}

/* ── Le formulaire ──────────────────────────────────────────────────────── */

export type RatingForm = {
  /** 0 = pas encore choisi. Le seul champ REQUIS du contrat. */
  rating: number;
  criteria: Partial<Record<RatingCriterion, CriterionVote>>;
  comment: string;
};

export const EMPTY_RATING_FORM: RatingForm = { rating: 0, criteria: {}, comment: '' };

export function canSubmitRating(form: RatingForm): boolean {
  return form.rating >= RATING_MIN && form.rating <= RATING_MAX;
}

export type CommentState = { length: number; max: number; nearLimit: boolean };

export function describeComment(text: string): CommentState {
  const length = text.trim().length;
  return {
    length,
    max: RATING_COMMENT_MAX_LENGTH,
    // Les trente derniers caractères : assez tôt pour réécrire une phrase.
    nearLimit: length > RATING_COMMENT_MAX_LENGTH - 30,
  };
}

/**
 * Un pouce qu'on repose EFFACE le vote : sur un téléphone, il n'y a pas de
 * clic droit pour se dédire, et un critère facultatif doit pouvoir
 * redevenir vide (le serveur ne garde que ce qu'on envoie).
 */
export function toggleCriterion(
  criteria: Partial<Record<RatingCriterion, CriterionVote>>,
  criterion: RatingCriterion,
  vote: CriterionVote
): Partial<Record<RatingCriterion, CriterionVote>> {
  const next = { ...criteria };
  if (next[criterion] === vote) delete next[criterion];
  else next[criterion] = vote;
  return next;
}

/** Le corps de `POST /deals/:id/rating` : pas de clé vide, pas de commentaire blanc. */
export function toRatingPayload(form: RatingForm): {
  rating: number;
  criteria?: Partial<Record<RatingCriterion, CriterionVote>>;
  comment?: string;
} {
  const comment = form.comment.trim();
  return {
    rating: form.rating,
    ...(Object.keys(form.criteria).length > 0 ? { criteria: form.criteria } : {}),
    ...(comment ? { comment } : {}),
  };
}

/* ── Les refus du serveur ───────────────────────────────────────────────── */

/**
 * `TRANSITION_NOT_ALLOWED` couvre les trois « non » du service : déjà noté,
 * fenêtre fermée, deal pas terminé. Ils se racontent d'une seule façon —
 * « ce Deal ne peut plus être noté » — parce que l'app ne sait pas lequel
 * des trois c'est, et que le deviner serait mentir.
 */
export function ratingFailureKey(code: string | null, status: number): string {
  if (code === 'TRANSITION_NOT_ALLOWED') return 'conflict';
  if (code === 'NOT_A_PARTY' || code === 'DEAL_NOT_FOUND' || status === 404) return 'notFound';
  if (status === 400) return 'validation';
  return 'generic';
}
