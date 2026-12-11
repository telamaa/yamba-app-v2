/**
 * report-form.ts — les règles du signalement, en fonctions PURES.
 * ================================================================
 * Le formulaire de litige a cinq règles, et aucune n'a besoin de React :
 * quels motifs ont un sens maintenant, quand la description est assez
 * longue, combien de photos il reste, ce qui bloque l'envoi, et comment
 * nommer un refus du serveur. Les sortir de l'écran les rend lisibles — et
 * exécutables le jour où le mobile aura son harnais de tests (axe consigné).
 *
 * Les constantes MIROITENT le contrat (`booking-settlement.schema.ts`,
 * `booking.enums.ts`) sans l'importer : ce module est tiré par Metro, et
 * `@packages/api-contracts` embarque zod. Toute divergence serait un bug ici
 * — le serveur reste seul juge et refuse ce qui sort de ses listes.
 */
import { photosPretes, type PhotoLocale } from './photos';


/* ── Les listes FERMÉES du contrat ───────────────────────────────────────── */

/** Les six motifs de la spec §3.6, dans l'ordre d'affichage du site. */
export const DISPUTE_CATEGORIES = [
  'NOT_DELIVERED',
  'CONTENT_MISSING',
  'DAMAGED',
  'SIGNIFICANT_DELAY',
  'RECIPIENT_ISSUE',
  'OTHER',
] as const;
export type DisputeCategory = (typeof DISPUTE_CATEGORIES)[number];

/** Ce que l'Expéditeur demande — facultatif, il informe la médiation. */
export const DISPUTE_DESIRED_OUTCOMES = [
  'FULL_REFUND',
  'PARTIAL_REFUND',
  'CONTACT_CARRIER',
  'YAMBA_DECIDES',
] as const;
export type DisputeDesiredOutcome = (typeof DISPUTE_DESIRED_OUTCOMES)[number];

/** Paramètres serveur (`DISPUTE_MIN_DESCRIPTION_LENGTH`, `…_MAX_…`, `DISPUTE_PHOTOS_MAX`). */
export const DESCRIPTION_MIN_LENGTH = 50;
export const DESCRIPTION_MAX_LENGTH = 2000;
export const PHOTOS_MAX = 5;

/* ── Le motif, selon l'état du colis ────────────────────────────────────── */

/**
 * D51 — en transit, seul « jamais livré » a un sens : le contenu ne se
 * constate pas avant la remise, et le serveur refuse tout autre motif
 * (`DISPUTE_CATEGORY_NOT_ALLOWED`). L'écran ne propose donc rien d'autre
 * plutôt que de laisser l'Expéditeur buter sur un refus.
 */
export function allowedCategories(status: string): readonly DisputeCategory[] {
  return status === 'PICKED_UP' ? (['NOT_DELIVERED'] as const) : DISPUTE_CATEGORIES;
}

/** Le motif est-il IMPOSÉ par l'état (un seul choix possible) ? */
export function categoryLocked(status: string): boolean {
  return allowedCategories(status).length === 1;
}

/* ── La description ─────────────────────────────────────────────────────── */

export type DescriptionState = {
  /** La longueur APRÈS découpe des blancs — celle que le serveur mesure. */
  length: number;
  /** Ce qu'il manque pour atteindre le minimum. 0 quand c'est bon. */
  missing: number;
  ok: boolean;
  /** Vrai dès que la limite haute est atteinte (le champ cesse d'accepter). */
  full: boolean;
};

export function describeDescription(text: string): DescriptionState {
  // `trim()` parce que le contrat trime avant de mesurer : compter les
  // espaces donnerait un compteur vert et un refus 400.
  const length = text.trim().length;
  return {
    length,
    missing: Math.max(0, DESCRIPTION_MIN_LENGTH - length),
    ok: length >= DESCRIPTION_MIN_LENGTH,
    full: text.length >= DESCRIPTION_MAX_LENGTH,
  };
}

/* ── Les photos ─────────────────────────────────────────────────────────── */

/**
 * Une preuve, telle que l'écran la tient. Elle part chez ImageKit DÈS la
 * sélection (comme sur le site) : au moment d'envoyer le dossier, il ne doit
 * rester aucun téléversement en vol — `POST /deals/:id/dispute` n'accepte que
 * des URL.
 */
/**
 * **D218 — CE TYPE ÉTAIT `PhotoLocale`, AU COMMENTAIRE PRÈS.** `lib/photos.ts`
 * a été extrait pour `usePhotos` (D115) à partir de CET écran, et n'y est
 * jamais revenu : deux déclarations identiques, et deux fonctions —
 * `photoSlotsLeft`, `photosReady` — qui étaient mot pour mot `placesLibres` et
 * `photosPretes`.
 *
 * *Une source de vérité qu'on n'importe pas est un commentaire* (D110).
 *
 * L'alias reste pour que les appelants et la fiche de ce module ne bougent
 * pas : *un déménagement de règle ne doit pas se payer en renommages chez ses
 * appelants* (D147).
 */
export type ReportPhoto = PhotoLocale;

/* ── L'envoi ────────────────────────────────────────────────────────────── */

export type ReportForm = {
  category: DisputeCategory | null;
  description: string;
  photos: readonly ReportPhoto[];
  outcome: DisputeDesiredOutcome | null;
  pledgeAccepted: boolean;
};

/**
 * Ce qui MANQUE pour envoyer, dans l'ordre où l'écran le lit. Une liste
 * plutôt qu'un booléen : le bouton doit pouvoir dire pourquoi il n'envoie
 * pas encore, sans que l'écran re-déduise les mêmes conditions.
 */
export type ReportBlocker = 'category' | 'description' | 'photos' | 'pledge';

export function reportBlockers(form: ReportForm): ReportBlocker[] {
  const blockers: ReportBlocker[] = [];
  if (form.category === null) blockers.push('category');
  if (!describeDescription(form.description).ok) blockers.push('description');
  if (!photosPretes(form.photos)) blockers.push('photos');
  if (!form.pledgeAccepted) blockers.push('pledge');
  return blockers;
}

export function canSubmitReport(form: ReportForm): boolean {
  return reportBlockers(form).length === 0;
}

/* ── Les refus du serveur ───────────────────────────────────────────────── */

/**
 * Le refus, traduit en clé de message. Les trois cas qui arrivent VRAIMENT :
 *   • `TRANSITION_NOT_ALLOWED` — le deal a changé entre la lecture et le clic
 *     (versement automatique passé, Voyageur qui a bougé) : la fiche relira ;
 *   • `DISPUTE_CATEGORY_NOT_ALLOWED` — colis reparti en transit entre-temps ;
 *   • le reste (400 de validation, panne) → un message général.
 * On ne devine jamais un texte à partir du `message` serveur : il est en
 * anglais et destiné aux journaux.
 */
export function reportFailureKey(code: string | null, status: number): string {
  if (code === 'TRANSITION_NOT_ALLOWED') return 'conflict';
  if (code === 'DISPUTE_CATEGORY_NOT_ALLOWED') return 'categoryRefused';
  if (code === 'SHIPPER_ONLY') return 'conflict';
  // R24.6 / D280 — le symétrique : `POST /deals/:id/dispute/statement` est
  // réservé au VOYAGEUR. Les deux refus disent la même chose au membre (« ce
  // n'est pas à toi de faire ce geste ici »), donc la même clé : *deux phrases
  // pour un seul sens, c'est une divergence qui attend son heure.*
  if (code === 'CARRIER_ONLY') return 'conflict';
  if (status === 400) return 'validation';
  return 'generic';
}

/* ══ R24.6 / D280 — MA VERSION dans un litige ouvert ═════════════════════ */

/**
 * **CE BLOC NE REDÉCLARE AUCUN NOMBRE, ET C'EST LE POINT.**
 *
 * `POST /deals/:id/dispute/statement` est borné par les MÊMES constantes que
 * l'ouverture d'un litige — `DISPUTE_MIN_DESCRIPTION_LENGTH` (50),
 * `…_MAX_…` (2 000) et `DISPUTE_PHOTOS_MAX` (5), au contrat. Elles sont déjà
 * ici, avec `describeDescription` et la gestion des photos : le dépôt de version
 * les **réutilise**.
 *
 * *Une source de vérité que l'on n'importe pas est un commentaire* (D110). Et le
 * site, lui, les a RECOPIÉES en littéraux locaux dans `DisputeStatementCard.tsx`
 * (`MIN_LENGTH = 50`, `MAX_LENGTH = 2000`, `MAX_PHOTOS = 5`) : deuxième copie,
 * alignée par rien. **Le mobile aurait été la troisième** — défaut nommé dans
 * D280 1D, non corrigé ici parce que c'est un lot de site.
 */

/**
 * **CINQ ÉTATS, ET AUCUN N'EST CALCULÉ À PARTIR D'UNE HORLOGE.**
 *
 *   · `pasDeLitige` — ce deal n'est pas en médiation ;
 *   · `aEcrire`     — le serveur dit `canRespond` : à moi de parler ;
 *   · `envoyee`     — ma version est déposée (`respondedAt`) ;
 *   · `plusLeTemps` — le délai est passé sans que j'écrive : l'arbitre peut
 *                     décider sans moi, et **le dire vaut mieux que de laisser
 *                     un formulaire qui sera refusé** ;
 *   · `tranchee`    — la décision est là, et elle se lit.
 *
 * **L'ordre des tests est la règle.** `envoyee` passe AVANT `plusLeTemps` : une
 * version déposée reste déposée, même une fois l'échéance franchie. Et
 * `tranchee` passe en premier des trois états terminaux, parce qu'une décision
 * rend le reste sans objet. *Un cas particulier placé après le cas général n'est
 * jamais atteint* (la leçon de D279).
 *
 * **Rien ici ne compare une date à `Date.now()`** : `peutRepondre` est servi, et
 * le délai de 72 h est un paramètre de plateforme (`dispute.responseDelayHours`,
 * D62) que le client n'a aucun moyen de connaître. *Recopier un délai réglable
 * côté client, c'est inventer une seconde vérité qui ne saura jamais qu'elle a
 * changé.*
 */
export type EtatDeMaVersion = 'pasDeLitige' | 'aEcrire' | 'envoyee' | 'plusLeTemps' | 'tranchee';

export type LitigeLu = {
  peutRepondre: boolean;
  repondueLe: string | null;
  decision: unknown | null;
};

export function etatDeMaVersion(litige: LitigeLu | null): EtatDeMaVersion {
  // Le cas « aucun litige » en PREMIER : c'est celui qu'une cascade oublie.
  if (litige === null) return 'pasDeLitige';
  if (litige.decision !== null && litige.decision !== undefined) return 'tranchee';
  if (litige.repondueLe !== null && litige.repondueLe.length > 0) return 'envoyee';
  return litige.peutRepondre ? 'aEcrire' : 'plusLeTemps';
}

/**
 * Le formulaire de version est-il **envoyable** ?
 *
 * Deux conditions, et aucune n'est nouvelle : le texte atteint le minimum
 * (`describeDescription`, qui trime avant de mesurer parce que le contrat trime)
 * et **aucune photo n'est encore en vol** — `POST …/statement` n'accepte que des
 * URL, donc un téléversement en cours enverrait un tableau incomplet.
 *
 * *Un garde-fou client qui épargne un aller-retour n'usurpe pas le rôle du
 * serveur : il évite de lui poser une question dont on connaît la réponse.*
 */
export function versionEnvoyable(texte: string, photos: readonly ReportPhoto[]): boolean {
  return describeDescription(texte).ok && photosPretes(photos);
}
