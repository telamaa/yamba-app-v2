/**
 * google-token.verifier.ts — vérification d'un id_token Google (D47 · D144)
 * =========================================================================
 * Isolé pour que le service reste pur : ce fichier est le SEUL à parler à Google.
 * Sans `GOOGLE_CLIENT_ID` → `null` (le service répond 503 `GOOGLE_NOT_CONFIGURED`).
 *
 * **`GOOGLE_CLIENT_ID` ACCEPTE PLUSIEURS AUDIENCES, SÉPARÉES PAR DES VIRGULES — ET CE
 * N'EST PAS UN CONFORT.** Google exige un identifiant client PAR PLATEFORME (web, iOS,
 * Android) et l'`aud` du jeton est celui qui l'a demandé. Avec une seule audience
 * attendue, **tout jeton venant du téléphone serait refusé** — et refusé en
 * `GOOGLE_TOKEN_INVALID`, c'est-à-dire avec le diagnostic « ton jeton est mauvais »
 * alors que le jeton est parfait et que c'est la configuration qui est incomplète.
 *
 * *C'est le défaut de D142 transposé à la configuration : un mauvais diagnostic coûte
 * plus cher qu'une absence de diagnostic* — on aurait cherché le bogue dans le client
 * pendant des heures. Trouvé en préparant la liste des clés à fournir, avant qu'il ne
 * coûte quoi que ce soit.
 */
import { OAuth2Client } from "google-auth-library";
import type { SocialProfile, TokenVerifier } from "./social-auth.service";

/** Les audiences acceptées : une par plateforme, séparées par des virgules. */
export function audiencesGoogle(brut: string | undefined): string[] {
  return (brut ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v.length > 0);
}

export function buildGoogleTokenVerifier(): TokenVerifier | null {
  const audiences = audiencesGoogle(process.env.GOOGLE_CLIENT_ID);
  if (audiences.length === 0) return null;
  // Le premier identifiant sert de « propriétaire » au client OAuth ; la vérification,
  // elle, porte sur la LISTE entière.
  const client = new OAuth2Client(audiences[0]);

  return async (idToken: string): Promise<SocialProfile | null> => {
    try {
      const ticket = await client.verifyIdToken({ idToken, audience: audiences });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email) return null;
      return {
        sub: payload.sub,
        email: payload.email,
        emailVerified: payload.email_verified === true,
        firstName: payload.given_name?.trim() || payload.name?.split(" ")[0] || "Yamba",
        lastName: payload.family_name?.trim() || payload.name?.split(" ").slice(1).join(" ") || "",
        avatarUrl: payload.picture,
      };
    } catch (error) {
      console.warn("[google-auth] id_token rejected:", (error as Error).message);
      return null;
    }
  };
}
