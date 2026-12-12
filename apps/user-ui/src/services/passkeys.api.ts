/**
 * passkeys.api.ts — les clés d'accès vues du navigateur (D155, lot 1 ③)
 * =====================================================================
 * Deux clients, et ce n'est pas un détail : la **connexion** par clé est
 * publique (elle passe donc par `authApi`, comme le mot de passe et Google),
 * la **gestion** est celle d'un membre (`apiClient` avec `requireAuth`).
 *
 * Les DÉCISIONS sont dans `lib/auth/passkeys.ts` — pur, 30 fiches. Ici : les
 * appels, et la cérémonie du navigateur. Ce fichier touche
 * `navigator.credentials` par la bibliothèque, donc il ne peut pas vivre dans
 * `src/lib` (frontière A224).
 */
import { startAuthentication, startRegistration, WebAuthnError } from "@simplewebauthn/browser";
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";

import apiClient from "@/lib/api-client";
import { lireLeCodeDErreur } from "@/lib/api/refus-de-l-api";
import { authApi, type LoginResponse } from "@/services/auth.api";

/** La projection que le serveur rend — six champs, jamais la clé publique. */
export type Passkey = {
  id: string;
  name: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
};

/* ══ Lire les deux sortes de refus ═══════════════════════════════════════ */

/**
 * Le code du SERVEUR, lu dans `details.code` — jamais dans `message` (A146,
 * D96 : le site lisait « request failed with status code 401 » pendant que le
 * téléphone lisait le code, et rien ne gardait la bonne version).
 */
export function codeDuServeur(e: unknown): unknown {
  // R30.6 (D297) — le déballage était écrit ici, donc aveugle au `code` que la
  // dette D-5 recopie au premier niveau. Le lecteur partagé lit les deux, et il
  // rend `null` quand il n'y a rien : on garde `undefined`, la valeur que les
  // appelants de cette fonction comparent depuis toujours.
  return lireLeCodeDErreur(e) ?? undefined;
}

/** Le code du NAVIGATEUR, porté par `WebAuthnError.code`. */
export function codeDuNavigateur(e: unknown): string | null {
  return e instanceof WebAuthnError ? e.code : null;
}

/* ══ Se connecter avec une clé (public) ══════════════════════════════════ */

type OptionsDeConnexion = { ceremonyId: string; options: PublicKeyCredentialRequestOptionsJSON };

/**
 * **`autofill` change TOUT le sens de l'appel.** En interface conditionnelle, la
 * promesse ne se résout que si le membre choisit sa clé dans la liste de saisie
 * automatique — elle peut donc rester en attente aussi longtemps qu'il tape son
 * mot de passe à côté. C'est voulu : *rien ne doit interrompre celui qui a
 * choisi l'autre chemin.*
 */
export async function connexionParClef(options: { autofill: boolean; rememberMe?: boolean }): Promise<LoginResponse> {
  const { data } = await authApi.post<OptionsDeConnexion>("/auth/passkeys/authentication/options", {});
  const reponse = await startAuthentication({
    optionsJSON: data.options,
    useBrowserAutofill: options.autofill,
  });
  const fin = await authApi.post<LoginResponse>("/auth/passkeys/authentication/verify", {
    ceremonyId: data.ceremonyId,
    response: reponse,
    rememberMe: options.rememberMe ?? false,
  });
  return fin.data;
}

/* ══ Gérer ses clés (membre) ═════════════════════════════════════════════ */

export async function fetchMyPasskeys(): Promise<Passkey[]> {
  return (await apiClient.get<{ items: Passkey[] }>("/auth/me/passkeys", { requireAuth: true })).data.items;
}

/**
 * Enregistre une clé. **Les deux appels encadrent la cérémonie**, et le second
 * ne part que si le navigateur a rendu une réponse signée — un défi non
 * consommé expire tout seul en cinq minutes côté serveur.
 */
export async function enregistrerUneClef(nom?: string): Promise<Passkey> {
  const { data } = await apiClient.post<{ options: PublicKeyCredentialCreationOptionsJSON }>(
    "/auth/me/passkeys/registration/options",
    {},
    { requireAuth: true }
  );
  const reponse = await startRegistration({ optionsJSON: data.options });
  const fin = await apiClient.post<{ passkey: Passkey }>(
    "/auth/me/passkeys/registration/verify",
    // Le nom est OPTIONNEL : sans lui, le serveur pose le libellé de l'appareil
    // (« Chrome · macOS »), déduit du user-agent. *Le client n'a pas à deviner
    // ce que le serveur sait déjà.*
    nom === undefined ? { response: reponse } : { response: reponse, name: nom },
    { requireAuth: true }
  );
  return fin.data.passkey;
}

export async function renommerUneClef(id: string, nom: string): Promise<Passkey> {
  return (await apiClient.patch<{ passkey: Passkey }>(`/auth/me/passkeys/${id}`, { name: nom }, { requireAuth: true })).data.passkey;
}

/** `noPasskeyLeft` est une INFORMATION, pas un refus : on le rend tel quel. */
export async function revoquerUneClef(id: string): Promise<{ noPasskeyLeft: boolean }> {
  return (await apiClient.delete<{ revoked: true; noPasskeyLeft: boolean }>(`/auth/me/passkeys/${id}`, { requireAuth: true })).data;
}
