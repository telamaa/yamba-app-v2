/**
 * social-auth.api.ts — échanger un jeton tiers contre une session Yamba (D144).
 * =============================================================================
 * Trois routes, une seule forme (`POST /auth/<provider>`) : le serveur vérifie le jeton,
 * puis ouvre la session. Le mobile reçoit ses jetons dans le CORPS (`x-token-delivery:
 * body`, A201) — c'est `client.ts` qui pose cet en-tête, pas ce fichier.
 *
 * **`CONSENT_REQUIRED` n'est pas une erreur.** Pour un compte NEUF, le serveur ne crée
 * rien tant que les CGU ne sont pas acceptées : il rend le profil pré-rempli et attend
 * qu'on rejoue l'appel avec le consentement. *Un 200 qui ne connecte pas est un état du
 * produit, pas un échec du réseau* — et c'est à l'écran de le traiter.
 */
import { apiFetch } from '@/lib/api/client';
import type { FournisseurSocial } from '@/lib/connexions-sociales';

export type ConsentementEnvoye = { termsVersion: string; privacyVersion: string };

export type ReponseConnexionTierce =
  | {
      status: 'LOGGED_IN';
      created?: boolean;
      linked?: boolean;
      user: { id: string; email: string; firstName: string; lastName: string; roles: string[] };
      tokens?: { accessToken: string; refreshToken: string; accessTokenExpiresInSeconds: number };
    }
  | {
      status: 'CONSENT_REQUIRED';
      profile: { email: string; firstName: string; lastName: string; avatarUrl?: string };
    };

export type EnvoiDeJeton = {
  /** Le jeton du fournisseur : `id_token` (Google), `identity token` (Apple). */
  credential: string;
  consent?: ConsentementEnvoye;
  /** APPLE SEULEMENT : son jeton ne porte pas le nom, et la feuille ne le donne qu'une fois. */
  firstName?: string;
  lastName?: string;
};

export function connexionTierce(
  fournisseur: FournisseurSocial,
  envoi: EnvoiDeJeton
): Promise<ReponseConnexionTierce> {
  return apiFetch<ReponseConnexionTierce>(`/auth/${fournisseur}`, {
    method: 'POST',
    body: { ...envoi, rememberMe: true },
    requireAuth: false,
  });
}
