/**
 * passkeys.api.ts — les clés d'accès du compte, vues du téléphone (D156)
 * ======================================================================
 * **Deux routes seulement, et c'est tout ce que le téléphone peut faire.**
 * Lister et révoquer. La CRÉATION demanderait les API natives de clé d'accès
 * (Apple `ASAuthorizationPlatformPublicKeyCredentialProvider`, Android
 * Credential Manager), qu'aucun module du SDK 58 n'expose — mesuré le 02/12.
 *
 * La projection est celle du serveur (`projeterLaClef`, lot ①) : six champs,
 * **jamais la clé publique ni le compteur de signature**.
 */
import { apiFetch } from '@/lib/api/client';

export type ClefDAcces = {
  id: string;
  name: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
};

export function listerMesClefs(): Promise<{ items: ClefDAcces[] }> {
  return apiFetch<{ items: ClefDAcces[] }>('/auth/me/passkeys');
}

/**
 * Révoque. **Un 403 `SUDO_REQUIRED` n'est pas un refus de légitimité** : c'est
 * la fenêtre de quinze minutes qui s'est refermée (D65). L'appelant ouvre la
 * porte et rejoue — exactement comme `suppression-de-compte.tsx`.
 *
 * `noPasskeyLeft` est une INFORMATION : retirer sa dernière clé est permis
 * (D153 bis 3A), le mot de passe et le code e-mail restent ouverts.
 */
export function revoquerUneClef(id: string): Promise<{ revoked: true; noPasskeyLeft: boolean }> {
  return apiFetch<{ revoked: true; noPasskeyLeft: boolean }>(`/auth/me/passkeys/${id}`, { method: 'DELETE' });
}
