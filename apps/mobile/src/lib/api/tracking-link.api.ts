/**
 * tracking-link.api.ts — le lien de suivi du destinataire (D69, porté en natif par D137).
 * =========================================================================================
 * MÊME endpoint que le site : `POST /deals/:id/tracking-link`. Le serveur crée
 * le jeton une fois et rend toujours le même ; appeler deux fois est donc sans
 * effet de bord — c'est pourquoi l'écran n'a aucun cache à tenir.
 *
 * L'HÔTE NE SE DEVINE PAS. La réponse porte `url`, absolue, construite par le
 * serveur (D137 1A) : un téléphone n'a pas d'`origin`, et graver l'adresse du
 * site dans le binaire serait une seconde source de vérité — figée à la
 * compilation, donc incorrigible sans une nouvelle version sur les stores.
 * `path` est servi aussi (le site l'a toujours reçu) ; on ne le lit pas.
 *
 * ET CE N'EST PAS UN RENVOI AU SITE. La doctrine du 11/10 interdit qu'un
 * parcours natif se termine par « va sur le site ». La page `/track/:token` est
 * faite pour quelqu'un qui n'a pas de compte et n'aura pas l'app : c'est le
 * produit. Ce qui doit être natif, c'est le GESTE de partage.
 */
import { apiFetch } from './client';

/** Ce que le serveur rend ; `recipientPhoneE164` est servi et volontairement non lu (D137 3A). */
type LienDeSuiviDto = {
  token: string;
  path: string;
  url: string;
  recipientFirstName: string;
  recipientPhoneE164: string | null;
};

export type LienDeSuivi = {
  /** L'URL complète à partager, telle que le serveur l'a écrite. */
  url: string;
};

export async function obtenirLeLienDeSuivi(dealId: string): Promise<LienDeSuivi> {
  const reponse = await apiFetch<LienDeSuiviDto>(`/deals/${dealId}/tracking-link`, {
    method: 'POST',
    requireAuth: true,
  });
  return { url: reponse.url };
}

/**
 * D138 1A — COUPER le lien actif. Le même endpoint, l'autre verbe.
 *
 * Idempotent : couper deux fois, ou couper sans lien, n'est pas une erreur. La
 * réponse dit seulement ce qui s'est réellement passé — l'écran n'a donc rien
 * à deviner, et surtout rien à annoncer qui ne soit pas arrivé.
 *
 * Et après une coupure, `obtenirLeLienDeSuivi` rend un jeton NEUF : c'est le
 * serveur qui s'en charge (D138 0B), pas l'app.
 */
export async function couperLeLienDeSuivi(dealId: string): Promise<{ coupe: boolean }> {
  const reponse = await apiFetch<{ revoked: boolean }>(`/deals/${dealId}/tracking-link`, {
    method: 'DELETE',
    requireAuth: true,
  });
  return { coupe: reponse.revoked === true };
}
