/**
 * dispute.api.ts — déposer un signalement sur un envoi livré.
 * ===========================================================
 * MÊME endpoint que le site : `POST /deals/:id/dispute` (deal-service). Le
 * geste est IRRÉVERSIBLE (INV-4) et il a un effet immédiat sur de l'argent :
 * le versement au Voyageur est GELÉ tant que la médiation n'a pas tranché.
 *
 * Trois choses que le serveur décide, et l'app jamais :
 *   • le DROIT de signaler — `dispute` ∈ `allowedActions` (DELIVERED avant
 *     J+4, ou PICKED_UP 48 h après le départ pour un « jamais livré ») ;
 *   • le MOTIF recevable — en transit, seul `NOT_DELIVERED` passe (D51), le
 *     reste est refusé par `DISPUTE_CATEGORY_NOT_ALLOWED` ;
 *   • le NUMÉRO de ticket (`YAM-XXXX`), fabriqué à l'ouverture du dossier.
 *
 * Les photos sont DÉJÀ en ligne quand on arrive ici : elles montent chez
 * ImageKit à la sélection (`uploadDisputePhoto`), et seules leurs URL
 * voyagent dans ce corps — le binaire ne traverse jamais le gateway (D42).
 */
import type { DisputeCategory, DisputeDesiredOutcome } from '@/lib/report-form';

import { apiFetch } from './client';

export type SubmitDisputeInput = {
  category: DisputeCategory;
  /** Déjà trimée et longue d'au moins 50 caractères (le serveur re-vérifie). */
  description: string;
  photoUrls: string[];
  desiredOutcome?: DisputeDesiredOutcome;
};

export type SubmitDisputeResult = {
  bookingId: string;
  ticketNumber: string;
  disputedAt: string;
};

export function submitDispute(
  dealId: string,
  input: SubmitDisputeInput
): Promise<SubmitDisputeResult> {
  return apiFetch<SubmitDisputeResult>(`/deals/${dealId}/dispute`, {
    method: 'POST',
    body: {
      category: input.category,
      description: input.description,
      photoUrls: input.photoUrls,
      ...(input.desiredOutcome ? { desiredOutcome: input.desiredOutcome } : {}),
      // L'engagement d'honneur est un `z.literal(true)` au contrat : il n'a
      // pas de valeur « non ». L'écran n'envoie rien tant que la case n'est
      // pas cochée — ce `true` n'est donc pas un raccourci, c'est la seule
      // valeur que ce champ puisse prendre (anti-abus, spec §3.6).
      pledgeAccepted: true,
    },
  });
}

/* ══ R24.6 / D280 — MA VERSION, côté Voyageur ════════════════════════════ */

/**
 * `POST /deals/:id/dispute/statement` — **et cette route est au VOYAGEUR.**
 *
 * Le backlog annonçait « un Voyageur ou un Expéditeur ne peut pas s'expliquer ».
 * Lu dans le service : `respond` refuse `CARRIER_ONLY` (403) à quiconque n'est
 * pas le Voyageur, et l'Expéditeur s'explique **en ouvrant** le litige — ce que
 * `submitDispute` fait juste au-dessus. *Un énoncé qui nomme mal l'acteur fait
 * chercher une fonction au mauvais endroit.*
 *
 * ── UNE SEULE FOIS, ET C'EST LE SERVEUR QUI LE DIT ──────────────────────────
 * Un second envoi est refusé `TRANSITION_NOT_ALLOWED`, comme un envoi sur un
 * deal qui n'est plus `DISPUTED`. L'app **reflète** `canRespond`, elle ne
 * recalcule rien : le délai de réponse est un paramètre de plateforme
 * (`dispute.responseDelayHours`, D62) qu'un client ne peut pas connaître.
 *
 * Les photos sont **déjà en ligne** : elles montent chez ImageKit à la sélection
 * (`uploadDisputePhoto`, dossier `/deals/dispute` — le même que le site, « deux
 * dossiers pour la même preuve rendraient une moitié des réservations illisible
 * selon le front qui les a créées »). Seules leurs URL voyagent ici (D42).
 */
export type MaVersionInput = {
  /** Déjà trimée et longue d'au moins 50 caractères (le serveur re-vérifie). */
  statement: string;
  photoUrls: string[];
};

export type MaVersionResult = {
  bookingId: string;
  ticketNumber: string;
  respondedAt: string;
};

export function deposerMaVersion(dealId: string, input: MaVersionInput): Promise<MaVersionResult> {
  return apiFetch<MaVersionResult>(`/deals/${dealId}/dispute/statement`, {
    method: 'POST',
    body: { statement: input.statement, photoUrls: input.photoUrls },
  });
}
