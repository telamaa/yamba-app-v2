/**
 * facebook-token.verifier.ts — vérification d'un jeton Facebook (D144)
 * ====================================================================
 * Isolé pour que le service reste pur : ce fichier est le SEUL à parler à Facebook.
 * Sans `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` → `null` (le service répond
 * 503 `FACEBOOK_NOT_CONFIGURED`).
 *
 * **FACEBOOK NE SERT PAS D'`id_token`, ET C'EST LA DIFFÉRENCE QUI COMPTE.** Google et
 * Apple signent un JWT que l'on vérifie **hors ligne** ; Facebook remet au client un
 * *access token* opaque, dont la seule vérification possible est un **aller-retour
 * serveur**. D'où deux appels, et pas un :
 *
 *   ① `debug_token` — **ce jeton a-t-il été émis pour NOTRE app ?** C'est le contrôle
 *      essentiel : sans lui, n'importe quel jeton Facebook valide, obtenu par n'importe
 *      quelle autre application, ouvrirait un compte ici. *Un jeton valide n'est pas un
 *      jeton qui nous est destiné.*
 *   ② `/me` — le profil, une fois le jeton reconnu comme nôtre.
 *
 * **Ce que l'on paie, et c'est nommé dans D144** : un appel réseau sortant dans le
 * chemin d'authentification. Il est inévitable, pas accidentel.
 *
 * **L'E-MAIL PEUT MANQUER.** Facebook ne renvoie que des adresses qu'il a vérifiées,
 * mais le membre peut avoir refusé la permission, ou s'être inscrit par numéro de
 * téléphone. Dans ce cas il n'y a **rien à rattacher** : on rend un profil sans e-mail,
 * et le service refuse en `FACEBOOK_EMAIL_UNVERIFIED`. Le mot « unverified » est une
 * approximation assumée — le code est partagé par les trois fournisseurs et le front le
 * lit déjà ; en inventer un quatrième pour cette nuance coûterait plus cher au front
 * qu'il ne rapporte au membre.
 */
import type { SocialProfile, TokenVerifier } from "./social-auth.service";

const GRAPH = "https://graph.facebook.com/v21.0";

type DebugToken = { data?: { app_id?: string; is_valid?: boolean; user_id?: string } };
type MeResponse = { id?: string; email?: string; first_name?: string; last_name?: string; picture?: { data?: { url?: string } } };

export function buildFacebookTokenVerifier(): TokenVerifier | null {
  const appId = process.env.FACEBOOK_APP_ID;
  const appSecret = process.env.FACEBOOK_APP_SECRET;
  if (!appId || !appSecret) return null;

  return async (accessToken: string): Promise<SocialProfile | null> => {
    try {
      // ① Le jeton nous appartient-il ?
      const debugUrl = `${GRAPH}/debug_token?input_token=${encodeURIComponent(accessToken)}&access_token=${encodeURIComponent(`${appId}|${appSecret}`)}`;
      const debugRes = await fetch(debugUrl);
      if (!debugRes.ok) return null;
      const debug = (await debugRes.json()) as DebugToken;
      if (debug.data?.is_valid !== true) return null;
      // LE contrôle : un jeton émis pour une AUTRE application est refusé.
      if (debug.data.app_id !== appId) return null;
      if (!debug.data.user_id) return null;

      // ② Le profil.
      const meUrl = `${GRAPH}/me?fields=id,email,first_name,last_name,picture.type(large)&access_token=${encodeURIComponent(accessToken)}`;
      const meRes = await fetch(meUrl);
      if (!meRes.ok) return null;
      const me = (await meRes.json()) as MeResponse;
      // Le `sub` vient de `debug_token`, pas de `/me` : la source la moins manipulable
      // des deux est celle qui a été confrontée à notre secret d'application.
      if (!me.id || me.id !== debug.data.user_id) return null;

      const email = typeof me.email === "string" ? me.email.trim() : "";
      return {
        sub: debug.data.user_id,
        email,
        // Facebook ne rend que des adresses qu'il a vérifiées : présente = vérifiée.
        emailVerified: email.length > 0,
        firstName: me.first_name?.trim() || "Yamba",
        lastName: me.last_name?.trim() || "",
        avatarUrl: me.picture?.data?.url,
      };
    } catch (error) {
      console.warn("[facebook-auth] token rejected:", (error as Error).message);
      return null;
    }
  };
}
