/**
 * my-deals.api.ts — les demandes reçues par le Voyageur, et les deux réponses.
 * =============================================================================
 * D113. `GET /me/deals` sert la vue VOYAGEUR complète (`CarrierBookingView`) :
 * instantané de trajet, colis, Expéditeur, GAIN (jamais le total payé, A13),
 * lieux, et `allowedActions` calculées par la machine à états.
 *
 * Le type est DÉCRIT ici plutôt qu'importé : `apps/mobile/tsconfig.json` ne
 * déclare pas `@packages/api-contracts` (A223) — zod n'a rien à faire dans
 * le bundle d'un écran. Les fiches, elles, confrontent cette description au
 * contrat réel.
 *
 * Les deux réponses JETTENT, au contraire des lectures : accepter engage le
 * Voyageur ET déclenche le débit de l'Expéditeur (capture manuelle, D39).
 * Un refus du serveur doit se voir.
 */
import { apiFetch } from './client';
import { LEGAL_VERSIONS } from '@packages/legal/versions'; // R41.6 ⑥ (D344)

/** Une demande brute, telle que l'API la rend — projetée par `lib/mes-demandes.ts`. */
export type DemandeBrute = Record<string, unknown>;

type MyDealsResponse = { deals?: DemandeBrute[] } | DemandeBrute[];

/**
 * Toutes mes demandes reçues. Rend une liste VIDE en cas d'échec : un écran
 * de liste sait dire « rien à montrer », il ne sait rien faire d'une
 * exception.
 */
export async function mesDemandes(): Promise<DemandeBrute[]> {
  try {
    const reponse = await apiFetch<MyDealsResponse>('/me/deals');
    return Array.isArray(reponse) ? reponse : (reponse.deals ?? []);
  } catch {
    return [];
  }
}

type DealResponse = { viewerRole?: 'SHIPPER' | 'CARRIER'; deal?: DemandeBrute };

/** On a ouvert une demande dont on est l'EXPÉDITEUR, pas le Voyageur. */
export class MauvaisRoleError extends Error {
  constructor() {
    super('Cette réservation se lit côté Expéditeur.');
    this.name = 'MauvaisRoleError';
  }
}

/**
 * Une demande, vue par rôle (403 si l'on n'est ni l'Expéditeur ni le
 * Voyageur). On ne l'enveloppe PAS dans un `try` : l'écran d'une demande
 * qu'on n'arrive pas à lire doit le dire, pas afficher une carte vide.
 *
 * `viewerRole` est servi par le SERVEUR : s'il répond `SHIPPER`, c'est que
 * le compte connecté est l'Expéditeur de cette réservation — la vue
 * Voyageur n'a alors rien à montrer, et on le dit plutôt que de lire des
 * champs absents (même garde que `getShipment`, en miroir).
 */
export async function laDemande(dealId: string): Promise<DemandeBrute> {
  const reponse = await apiFetch<DealResponse>(`/deals/${dealId}`);
  if (reponse.viewerRole === 'SHIPPER') throw new MauvaisRoleError();
  return reponse.deal ?? (reponse as DemandeBrute);
}

/**
 * J'accepte. Le serveur vérifie la capacité restante, la porte D31 et
 * capture le paiement (D39) — tout cela dans sa transaction, jamais ici.
 *
 * ⛔ **CET APPEL N'ENVOYAIT AUCUN CORPS, et la route en exige un depuis le
 * 31/08/2026** (`charterAccepted: z.literal(true)`, devenu les versions
 * acceptées avec R41.6 ⑥). Le contrôleur fait `safeParse(req.body)` et jette un
 * **400** : **un Voyageur ne pouvait pas accepter depuis son téléphone**, et ne
 * l'a jamais pu — l'appel a été écrit le 27/11/2026, trois mois après le
 * contrat. *Un contrat se vérifie dans les DEUX sens : ce que chaque client peut
 * ÉMETTRE et ce qu'il peut LIRE* (D101/D102), et les deux lots de parité de
 * novembre n'ont mesuré que la lecture.
 *
 * Les versions sont **lues dans `LEGAL_VERSIONS`**, jamais recopiées — et il y
 * en a **deux**, pas trois : les CGV lient l'Expéditeur (D344 1G).
 */
export function accepterLaDemande(dealId: string): Promise<unknown> {
  return apiFetch(`/deals/${dealId}/accept`, {
    method: 'POST',
    body: {
      acceptedLegalVersions: {
        carrierCharter: LEGAL_VERSIONS.carrier_charter,
        transportContract: LEGAL_VERSIONS.transport_contract,
      },
    },
  });
}

/** Je refuse. La capacité est libérée et l'empreinte de paiement levée. */
export function refuserLaDemande(dealId: string): Promise<unknown> {
  return apiFetch(`/deals/${dealId}/decline`, { method: 'POST' });
}

/* ── Le transport (D115) ─────────────────────────────────────────────────── */

/**
 * Je prends le colis en charge. Le serveur exige les CINQ points
 * d'inspection (CNF-04) et de 1 à 5 photos déjà chez ImageKit.
 *
 * C'est LUI qui génère le code de livraison (bcrypt + AES, D43) et le
 * révèle à l'Expéditeur SEUL : la réponse ne le contient pas, et le
 * Voyageur ne doit jamais le voir (INV-1).
 */
export function prendreEnCharge(
  dealId: string,
  corps: { checklist: string[]; photoUrls: string[]; notes: string | null }
): Promise<unknown> {
  return apiFetch(`/deals/${dealId}/pickup`, { method: 'POST', body: corps });
}

/**
 * Je refuse le colis au rendez-vous. L'Expéditeur est remboursé
 * INTÉGRALEMENT, les kilos lui sont restitués, et le Voyageur n'est PAS
 * pénalisé (A40, CNF-07). La raison est l'une des cinq du contrat, ou
 * aucune — jamais un texte libre.
 */
export function refuserLaPriseEnCharge(
  dealId: string,
  raison: string | null
): Promise<unknown> {
  return apiFetch(`/deals/${dealId}/pickup/refuse`, {
    method: 'POST',
    body: raison === null ? {} : { reason: raison },
  });
}

/**
 * Je remets le colis. Le code est comparé par bcrypt côté serveur (A38) :
 * trois essais, puis quinze minutes de verrou ET le compteur remis à zéro.
 *
 * Elle JETTE, et c'est indispensable : `DELIVERY_CODE_INVALID` porte
 * `details.attemptsLeft`, `DELIVERY_LOCKED` porte `details.lockedUntil`.
 * Avaler l'exception laisserait le Voyageur devant un écran muet, debout.
 *
 * Les photos sont OPTIONNELLES (A76, deux au plus) : le code prouve la
 * remise, la photo prouve l'état.
 */
export function remettre(
  dealId: string,
  corps: { code: string; photoUrls: string[] }
): Promise<unknown> {
  return apiFetch(`/deals/${dealId}/deliver`, { method: 'POST', body: corps });
}

/**
 * Je confirme un jalon de transport (A39). Séquence STRICTE côté serveur :
 * l'app n'envoie que le cran suivant (`lib/jalons.ts`), sinon le refus
 * `TRACKING_STEP_NOT_ALLOWED` arrive sans que rien ne l'explique.
 *
 * Aucune transition d'état : le colis reste PICKED_UP.
 */
export function confirmerLeJalon(dealId: string, jalon: string): Promise<unknown> {
  return apiFetch(`/deals/${dealId}/events`, { method: 'POST', body: { step: jalon } });
}
