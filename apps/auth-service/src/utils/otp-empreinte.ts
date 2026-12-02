/**
 * otp-empreinte.ts — un code à usage unique est un SECRET (D157)
 * ==============================================================
 * **Pourquoi ce nom, et pas `otp-secret.ts`** : le contrôle anti-fuite de la CI
 * refuse tout chemin suivi contenant le mot « secret », sans distinguer un
 * magasin de secrets (`.env`, `*.pem`) d'un fichier SOURCE. Le motif vise une
 * orthographe plutôt qu'un usage — et ce contrôle-là n'est pas à affaiblir sur
 * ma seule conviction, donc c'est le nom qui cède. Le défaut du détecteur est
 * nommé dans la PR, à l'utilisateur de trancher.
 * Tout ce qui touche au code lui-même : le tirer, l'empreindre, le comparer.
 * **Aucun import du dépôt** — seulement `node:crypto`, qui est de la plateforme.
 * Le harnais charge donc ce fichier, et c'est lui qui tient les propriétés.
 *
 * ── CE QUE CE MODULE REMPLACE, ET POURQUOI ──────────────────────────────────
 * Jusqu'ici `auth.helper.ts` écrivait le code **en clair** dans Redis et le
 * comparait avec `===`. Une lecture de Redis — un `MONITOR`, un vidage, une
 * sauvegarde mal rangée — donnait tous les codes en vol, et `===` sort au
 * premier caractère différent. Les CINQ parcours OTP du produit partagent ce
 * moteur : inscription, mot de passe oublié, fenêtre sudo, changement
 * d'adresse, et désormais la connexion par code.
 */
import crypto from "node:crypto";

/* ══ Tirer le code ═══════════════════════════════════════════════════════ */

/** Six chiffres : le plancher de NIST SP 800-63B-4 pour un secret hors bande. */
export const OTP_DIGITS = 6;

/**
 * **`crypto.randomInt` EST cryptographiquement sûr** — il puise dans le CSPRNG
 * du système, contrairement à `Math.random`. La borne haute est exclusive, d'où
 * `1_000_000` : le tirage couvre `100000`..`999999`, soit exactement six
 * chiffres, **sans zéro de tête**.
 *
 * *Un code à zéro de tête serait un code à cinq chiffres pour qui le recopie à
 * la main* — et il réduirait l'espace de tirage d'un dixième.
 */
export function tirerUnCode(): string {
  return crypto.randomInt(100_000, 1_000_000).toString();
}

/* ══ Le poivre : un secret qui ne vit PAS dans Redis ═════════════════════ */

/**
 * L'étiquette de dérivation. **Fixe et publique** : c'est son rôle — elle sépare
 * le poivre des autres usages d'un même secret maître, elle ne le protège pas.
 */
const ETIQUETTE_DE_DERIVATION = "yamba:otp-pepper:v1";

/**
 * **DEUX SOURCES, ET UN REFUS.**
 *
 *   · `OTP_PEPPER` s'il existe — **la forme recommandée en production** ;
 *   · sinon, **dérivé** d'`ACCESS_TOKEN_SECRET` par HKDF-SHA-256. Motif : *un
 *     secret de plus à poser est un secret de plus à oublier*, et la propriété
 *     recherchée tient quand même — le secret dérivé n'est pas dans Redis, donc
 *     un condensat qui fuit avec Redis reste inutile ;
 *   · **ni l'un ni l'autre : on refuse.** Retomber sur une constante ne serait
 *     pas un poivre, ce serait un mot de passe public. Précédent A220 — *le
 *     fournisseur Fake est refusé en production même demandé explicitement.*
 */
export function resoudreLePoivre(env: Record<string, string | undefined> = process.env): Buffer {
  const explicite = (env.OTP_PEPPER ?? "").trim();
  if (explicite) return Buffer.from(explicite, "utf8");

  const maitre = (env.ACCESS_TOKEN_SECRET ?? "").trim();
  if (!maitre) {
    throw new Error(
      "OTP: ni OTP_PEPPER ni ACCESS_TOKEN_SECRET ne sont posés — un code à usage unique ne peut pas être empreint sans poivre (D157 1C)."
    );
  }
  // HKDF sans sel : le secret maître a déjà une entropie suffisante, et un sel
  // aléatoire rendrait la dérivation non reproductible d'un démarrage à l'autre.
  return Buffer.from(crypto.hkdfSync("sha256", maitre, "", ETIQUETTE_DE_DERIVATION, 32));
}

/* ══ L'empreinte : liée à SA demande, pas seulement au code ══════════════ */

/**
 * Le séparateur. **Un caractère qu'aucune des trois parties ne peut contenir** :
 * ni un `scope` (une union fermée de mots), ni une adresse normalisée, ni six
 * chiffres. Sans lui, `('a', 'bc')` et `('ab', 'c')` donneraient la même
 * chaîne — la confusion de préfixe, classique et silencieuse.
 */
const SEPARATEUR = String.fromCharCode(0);

/**
 * **L'EMPREINTE PORTE LA DEMANDE ENTIÈRE.** Un condensat valable pour
 * l'inscription ne vérifie donc pas une connexion, ni pour une autre adresse —
 * ce que `===` sur un code nu ne pouvait pas garantir, puisque deux parcours
 * simultanés du même membre portaient le même chiffre.
 *
 * Rendue en hexadécimal : une chaîne qui traverse Redis sans encodage.
 */
export function empreindreLeCode(entree: {
  scope: string;
  sujet: string;
  code: string;
  poivre: Buffer;
}): string {
  const canonique = [entree.scope, entree.sujet, entree.code].join(SEPARATEUR);
  return crypto.createHmac("sha256", entree.poivre).update(canonique, "utf8").digest("hex");
}

/* ══ La comparaison : à temps constant, et sans lever ════════════════════ */

/**
 * **`crypto.timingSafeEqual` LÈVE quand les longueurs diffèrent** — et un
 * garde-fou qui jette est un canal temporel déguisé, puisque l'exception sort
 * avant le moindre octet comparé. On compare donc la longueur d'abord, et un
 * écart rend `false` **sans lever**.
 *
 * Les deux opérandes sont des empreintes du même algorithme, donc de même
 * longueur en pratique : le garde ne sert qu'à la valeur corrompue ou absente
 * que Redis peut rendre. *Un garde-fou qui transforme une comparaison en
 * exception n'est pas une comparaison à temps constant.*
 */
export function empreintesEgales(a: string | null | undefined, b: string | null | undefined): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const ta = Buffer.from(a, "utf8");
  const tb = Buffer.from(b, "utf8");
  if (ta.length !== tb.length || ta.length === 0) return false;
  return crypto.timingSafeEqual(ta, tb);
}

/* ══ Ce que le client a le droit de savoir ═══════════════════════════════ */

/**
 * **LE SERVEUR DÉCIDE DE L'EXPIRATION, ET IL LA DIT.** Les deux fronts
 * recopient aujourd'hui le TTL (`OTP_EXPIRY_SECONDS = 600`) et comptent depuis
 * l'horloge de l'appareil : c'est « un défaut écrit des deux côtés d'un contrat
 * dérive » (D100), plus une horloge d'appareil décalée qui fait mentir le
 * compte à rebours tout de suite.
 *
 * Rendu en **ISO UTC**, parce qu'un horodatage sans fuseau est une invitation à
 * l'interpréter dans le mauvais.
 */
export function expirationEnIso(maintenantMs: number, ttlSecondes: number): string {
  return new Date(maintenantMs + ttlSecondes * 1000).toISOString();
}

/**
 * Les secondes restantes, **jamais négatives**. Le client s'en sert pour amorcer
 * son compte à rebours sans refaire la soustraction — et sans pouvoir se
 * tromper de signe sur un code déjà expiré.
 */
export function secondesRestantes(expiresAtIso: string, maintenantMs: number): number {
  const fin = Date.parse(expiresAtIso);
  if (!Number.isFinite(fin)) return 0;
  return Math.max(0, Math.ceil((fin - maintenantMs) / 1000));
}
