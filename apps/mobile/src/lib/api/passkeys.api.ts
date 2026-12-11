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

/* ══ R24.8 / D278 — renommer une clé ══════════════════════════════════════ */

/*
 * **LES RÈGLES DU NOM NE SONT PAS ICI, ET CE N'EST PAS UN CHOIX DE RANGEMENT.**
 * Ce fichier importe `client.ts`, qui tire `base-url.ts`, qui tire
 * `expo-constants` : le harnais de fiches (`testEnvironment: node`) ne sait pas
 * le charger. Une règle écrite ici serait **intestable** — payé par D102 et par
 * D105 le même jour. *Quand une fiche ne peut pas charger ton code, elle te dit
 * où est la frontière : on déplace le code, pas la frontière.*
 * Donc `NOM_LONGUEUR_MAXIMALE`, `nomEnvoyable` et `leNomChange` vivent dans
 * `lib/clefs-dacces.ts`, qui n'importe rien.
 */

/**
 * `PATCH /auth/me/passkeys/:id` — **et ce trou manquait au recensement R24.**
 *
 * Le détecteur comparait des gabarits de CHEMIN sans le verbe : le mobile
 * appelant `DELETE` sur `/auth/me/passkeys/:id`, le gabarit comptait comme
 * atteint et masquait que `PATCH` ne l'est pas. *Un faux négatif est pire qu'un
 * trou, parce qu'il rassure.*
 *
 * ── POURQUOI ÇA COMPTE À L'ÉCRAN ────────────────────────────────────────────
 * La page Sécurité **listait et révoquait** des clés qu'elle ne savait pas
 * renommer — alors que **leur nom est la seule chose qui permette de reconnaître
 * l'appareil qu'on s'apprête à retirer**. *Un écran qui sait retirer et pas
 * corriger force à retirer pour corriger.*
 *
 * ── CE GESTE NE PASSE PAS PAR LA FENÊTRE SUDO, ET C'EST VOULU ───────────────
 * `revokeMyPasskey` appelle `requireSudo`, `renameMyPasskey` **ne l'appelle
 * pas** (lu dans `webauthn.controller.ts`). L'asymétrie est juste : retirer une
 * clé supprime un moyen de se connecter, la renommer ne touche à aucun pouvoir.
 * *Une re-vérification qu'un geste ne justifie pas apprend à les expédier.*
 *
 * Seul refus possible ici : `MISSING_FIELDS` (nom vide ou blanc), plus
 * `PASSKEY_UNKNOWN` si la clé n'est pas celle de ce membre — 404 plutôt que
 * 403, pour ne pas révéler qu'elle existe ailleurs.
 */
export function renommerUneClef(id: string, nom: string): Promise<{ passkey: ClefDAcces }> {
  return apiFetch<{ passkey: ClefDAcces }>(`/auth/me/passkeys/${id}`, {
    method: 'PATCH',
    body: { name: nom },
  });
}
