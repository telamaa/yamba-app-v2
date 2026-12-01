/**
 * apple-token.verifier.ts — vérification d'un identity token Apple (D144)
 * =======================================================================
 * Isolé pour que le service reste pur : ce fichier est le SEUL à parler à Apple.
 * Sans `APPLE_CLIENT_ID` → `null` (le service répond 503 `APPLE_NOT_CONFIGURED`).
 *
 * **ZÉRO DÉPENDANCE NOUVELLE, ET CE N'EST PAS UNE COQUETTERIE.** Apple signe un JWT
 * RS256 dont les clés publiques sont servies en JWKS. `createPublicKey({ format: "jwk" })`
 * est **natif à Node** : converti en clé, le `jsonwebtoken` déjà présent vérifie la
 * signature. Ni `jose`, ni `jwks-rsa`. C'est la ligne de `packages/libs/totp` (RFC 6238
 * sans dépendance) et du fournisseur `resend` (HTTP sans SDK) — *une dépendance ajoutée
 * dans le chemin d'authentification est une surface d'attaque et une dette de mise à
 * jour*.
 *
 * **TROIS CONTRÔLES, ET AUCUN N'EST FACULTATIF** : la signature (clé d'Apple désignée
 * par le `kid` de l'en-tête), l'émetteur (`https://appleid.apple.com`) et **l'audience**
 * — notre identifiant d'application. Sans ce dernier, un jeton Apple parfaitement valide
 * émis pour une AUTRE app ouvrirait un compte ici ; c'est le même contrôle que l'`app_id`
 * côté Facebook, et c'est celui qu'on oublie.
 *
 * **CE QUE LE JETON D'APPLE NE CONTIENT PAS** : le nom, jamais, nulle part. Et l'e-mail
 * une seule fois, à la première autorisation — ensuite Apple ne le renvoie plus. Le nom
 * arrive donc du client (`nomDeSecours`, voir le service) et l'adresse peut être un
 * relais privé `@privaterelay.appleid.com`, parfaitement utilisable : Apple y achemine
 * le courrier. *Une adresse de relais n'est pas une adresse douteuse.*
 */
import { createPublicKey, type JsonWebKey } from "node:crypto";
import jwt, { type JwtPayload } from "jsonwebtoken";

import type { SocialProfile, TokenVerifier } from "./social-auth.service";

const ISSUER = "https://appleid.apple.com";
const JWKS_URL = `${ISSUER}/auth/keys`;
/** Les clés d'Apple tournent rarement ; une heure évite un aller-retour par connexion. */
const DUREE_DU_CACHE_MS = 60 * 60 * 1000;

type AppleJwk = JsonWebKey & { kid: string; alg?: string; use?: string };

let cache: { clefs: AppleJwk[]; expireA: number } | null = null;

async function clefsDApple(): Promise<AppleJwk[]> {
  if (cache && cache.expireA > Date.now()) return cache.clefs;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error(`JWKS ${res.status}`);
  const { keys } = (await res.json()) as { keys?: AppleJwk[] };
  if (!Array.isArray(keys) || keys.length === 0) throw new Error("JWKS vide");
  cache = { clefs: keys, expireA: Date.now() + DUREE_DU_CACHE_MS };
  return keys;
}

/** Remet le cache à zéro — appelé par les fiches, jamais par le chemin de production. */
export function _viderLeCacheDesClefs(): void {
  cache = null;
}

export function buildAppleTokenVerifier(): TokenVerifier | null {
  const clientId = process.env.APPLE_CLIENT_ID;
  if (!clientId) return null;

  return async (identityToken: string): Promise<SocialProfile | null> => {
    try {
      const entete = jwt.decode(identityToken, { complete: true })?.header;
      if (!entete?.kid || entete.alg !== "RS256") return null;

      const clefs = await clefsDApple();
      const jwk = clefs.find((k) => k.kid === entete.kid);
      // Une clé inconnue peut être une ROTATION : on vide le cache et on relit UNE fois.
      // Sans cela, une rotation d'Apple refuserait toutes les connexions pendant une heure.
      const clef = jwk ?? (await (async () => {
        _viderLeCacheDesClefs();
        return (await clefsDApple()).find((k) => k.kid === entete.kid);
      })());
      if (!clef) return null;

      const publique = createPublicKey({ key: clef, format: "jwk" });
      const charge = jwt.verify(identityToken, publique, {
        algorithms: ["RS256"],
        issuer: ISSUER,
        audience: clientId,
      }) as JwtPayload;

      if (!charge.sub) return null;
      const email = typeof charge.email === "string" ? charge.email.trim() : "";
      // Apple sérialise `email_verified` tantôt en booléen, tantôt en CHAÎNE « true ».
      // Ne tester que le booléen refuserait la moitié des jetons, sans rien dire.
      const verifie = charge.email_verified === true || charge.email_verified === "true";

      return {
        sub: charge.sub,
        email,
        emailVerified: email.length > 0 && verifie,
        // Apple ne donne pas le nom : le service le comble avec `nomDeSecours`.
        firstName: "Yamba",
        lastName: "",
      };
    } catch (error) {
      console.warn("[apple-auth] identity token rejected:", (error as Error).message);
      return null;
    }
  };
}
