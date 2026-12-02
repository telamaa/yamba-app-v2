/**
 * webauthn.rules.ts — les règles des clés d'accès, pures et éprouvées (D153)
 * ==========================================================================
 * **Zéro import.** Tout ce qui DÉCIDE dans le parcours d'une clé d'accès vit
 * ici ; le service, lui, appelle la bibliothèque et parle à la base. C'est la
 * forme que ce dépôt applique depuis D105, D110, D149 et D150 — *un littéral qui
 * vit dans un service ne protège que ce service.*
 */

/* ══ L'hôte : un fait du SERVEUR, jamais du client ═══════════════════════ */

/**
 * D137 — *« l'hôte d'une page publique est un fait du SERVEUR »*. WebAuthn en a
 * besoin **deux fois, sous deux formes** :
 *
 *   · `rpID` — le **domaine** seul (`yamba.app`), qui lie la clé au site. Il ne
 *     porte ni protocole, ni port, ni chemin : le navigateur refuse sinon.
 *   · `origin` — l'**URL complète** (`https://yamba.app`), que le navigateur
 *     inscrit dans la réponse signée et que le serveur recompare.
 *
 * **Ce n'est donc PAS `resolveSiteBaseUrl` de deal-service** (D137 1A), qui rend
 * une base d'URL : les sorties diffèrent, et dupliquer cette fonction-là aurait
 * été une copie sans objet. La dette nommée par D137 5A — onze lectures de
 * `USER_APP_URL` dans cinq fichiers — n'est **pas** aggravée : cette règle est
 * pure, tenue par des fiches, et ne lit aucune variable d'environnement
 * elle-même. *Le jour où ces règles iront dans un paquet partagé, elles s'y
 * rejoindront ; ce lot ne force pas ce passage.*
 *
 * **En production SANS configuration, on rend `null`** : l'enregistrement
 * échouera franchement plutôt que de signer une clé pour `localhost`, qui serait
 * inutilisable et impossible à révoquer proprement. Précédent A220, et doctrine
 * de D137.
 */
export type HoteDeClef = { rpID: string; origin: string };

export function resoudreLHote(
  input: { raw?: string | null; nodeEnv?: string | null } = {}
): HoteDeClef | null {
  const brut = (input.raw ?? '').trim();
  const candidat = brut || (input.nodeEnv === 'production' ? '' : 'http://localhost:3000');
  if (!candidat) return null;

  let url: URL;
  try {
    url = new URL(candidat);
  } catch {
    // Une URL illisible ne vaut pas mieux qu'une absence : on refuse, plutôt que
    // d'enregistrer une clé pour un domaine que personne ne pourra retrouver.
    return null;
  }

  // `hostname` et non `host` : le PORT ne fait jamais partie du `rpID`. En
  // développement, `localhost:3000` doit donner `localhost` — sinon le
  // navigateur rejette l'enregistrement sans dire pourquoi.
  if (!url.hostname) return null;

  // **UNE ADRESSE IP N'EST PAS UN `rpID`, ET CE POSTE EN SERT UNE.**
  // -------------------------------------------------------------
  // Mesuré le 02/12/2026 sur cette machine : `USER_APP_URL` vaut
  // `http://192.168.1.155:3000` (c'est la consigne de recette LAN, D48), donc la
  // règle dérivait proprement `rpID: "192.168.1.155"` — et une clé d'accès
  // posée sur une adresse IP n'a aucun sens : la spécification WebAuthn exige
  // du `rp.id` une *valid domain string* (§5.4.2), dont un littéral IP n'est
  // pas. L'enregistrement aurait donc échoué DANS LE NAVIGATEUR, avec un
  // message que personne ne relie à `USER_APP_URL`.
  //
  // On refuse donc ici, franchement : l'API répond `PASSKEYS_UNAVAILABLE` et le
  // réglage ne s'affiche pas, au lieu de s'afficher et de ne jamais marcher.
  // *Un réglage visible qui échoue toujours coûte plus cher qu'un réglage
  // absent* — c'est la leçon de D100, et la raison d'être d'A220.
  //
  // **Non vérifié ici** : le refus du navigateur lui-même (ce poste n'a pas
  // d'authentificateur virtuel branché). Ce qui est vérifié, c'est que Yamba ne
  // propose pas la cérémonie dans ce cas.
  if (estUneAdresseIp(url.hostname)) return null;

  return { rpID: url.hostname, origin: url.origin };
}

/**
 * IPv4 en quatre nombres, ou IPv6 entre crochets (ce que rend `URL.hostname`).
 * `localhost` n'en est PAS une et reste accepté : la spécification le prévoit
 * explicitement pour le développement.
 */
export function estUneAdresseIp(hostname: string): boolean {
  if (hostname.startsWith('[')) return true; // [::1], [fe80::1] — IPv6 littéral
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

/* ══ Le défi : à usage unique, et il vit en Redis ════════════════════════ */

/** Les deux usages d'un défi. Une union FERMÉE : un troisième ne compile pas. */
export type UsageDuDefi = 'registration' | 'authentication';

/**
 * Cinq minutes, la même fenêtre que le code à usage unique de l'inscription.
 * Assez pour une reconnaissance faciale qui échoue deux fois, trop court pour
 * qu'un défi capté serve le lendemain.
 */
export const DUREE_DU_DEFI_S = 300;

/**
 * La clé Redis du défi. **Elle inclut l'usage**, faute de quoi un défi émis pour
 * un ENREGISTREMENT pourrait être consommé par une AUTHENTIFICATION — deux
 * cérémonies qui n'ont pas les mêmes garanties.
 *
 * Pour une connexion par clé d'accès, le membre n'est pas encore connu : la
 * clé est alors portée par un identifiant de cérémonie, pas par un `userId`.
 */
export function cleDuDefi(sujet: string, usage: UsageDuDefi): string {
  return `webauthn_chal:${usage}:${sujet}`;
}

/* ══ Le compteur : un recul est un signal de clonage ═════════════════════ */

/**
 * **UN COMPTEUR QUI RECULE REFUSE.**
 * ---------------------------------
 * `signCount` existe dans la spécification pour cela : si deux appareils
 * portent la même clé privée, leurs compteurs divergent, et celui qui retarde
 * trahit la copie.
 *
 * **Le zéro est l'exception, et elle est normale** : une clé synchronisée
 * (trousseau iCloud, gestionnaire Google) rend souvent `0` à chaque usage,
 * parce qu'un compteur n'aurait aucun sens entre plusieurs appareils. Refuser
 * `0` bloquerait la majorité des clés d'accès modernes. *Un garde-fou qui
 * refuse le cas courant n'est pas un garde-fou, c'est une panne.*
 *
 * **CE QUI A ÉTÉ MESURÉ, et qu'il faut dire plutôt que s'attribuer** :
 * `@simplewebauthn/server` applique DÉJÀ cette règle, et exactement celle-là —
 * `esm/authentication/verifyAuthenticationResponse.js` lignes 177-183, lu dans
 * le paquet installé (14.1.0) : `(counter > 0 || credential.counter > 0) &&
 * counter <= credential.counter` lève une erreur. Cette fonction n'invente donc
 * rien : elle est **l'énoncé de la règle sous forme éprouvée**, et le service
 * s'en sert avant d'ÉCRIRE le nouveau compteur. Un jour où la bibliothèque
 * change d'avis, les fiches d'ici diront laquelle des deux a bougé.
 */
export function compteurAcceptable(precedent: number, nouveau: number): boolean {
  if (!Number.isFinite(precedent) || !Number.isFinite(nouveau)) return false;
  if (nouveau === 0 && precedent === 0) return true;
  return nouveau > precedent;
}

/* ══ Le nom que le membre lira ═══════════════════════════════════════════ */

export const LONGUEUR_MAX_DU_NOM = 60;

/**
 * Le nom d'une clé est écrit PAR LE MEMBRE, et il est le seul texte de cet
 * objet qu'il verra. S'il n'en donne pas, on en pose un lisible — **jamais un
 * AAGUID ni un identifiant de clé** : faire lire un identifiant technique à un
 * membre est le défaut de D83, payé plusieurs fois dans ce dépôt.
 */
export function nomDeLaClef(propose: string | null | undefined, defaut: string): string {
  const nettoye = (propose ?? '').trim().replace(/\s+/g, ' ');
  if (!nettoye) return defaut;
  return nettoye.slice(0, LONGUEUR_MAX_DU_NOM);
}

/* ══ Ce que le membre a le droit de lire ═════════════════════════════════ */

/**
 * La projection d'une clé vers le client. **Liste blanche, jamais un `spread`** —
 * règle non négociable du dépôt sur les DTO.
 *
 * Et surtout : **`publicKey` n'en fait pas partie**. Elle ne compromet rien
 * (c'est une clé publique), mais elle n'apprend rien à un membre et grossirait
 * une réponse qu'une page de réglages lit à chaque ouverture.
 */
export type ClefPourLeMembre = {
  id: string;
  name: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
};

export function projeterLaClef(clef: {
  id: string;
  name: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: Date;
  lastUsedAt: Date | null;
}): ClefPourLeMembre {
  return {
    id: clef.id,
    name: clef.name,
    deviceType: clef.deviceType,
    backedUp: clef.backedUp,
    createdAt: clef.createdAt.toISOString(),
    lastUsedAt: clef.lastUsedAt === null ? null : clef.lastUsedAt.toISOString(),
  };
}

/**
 * Les champs qu'une réponse de clé ne doit JAMAIS porter. La fiche s'en sert
 * pour vérifier la projection — *une propriété de sécurité qu'aucun test ne
 * tient est une intention.*
 */
export const CHAMPS_INTERDITS_AU_CLIENT = ['publicKey', 'counter', 'credentialId', 'userId'] as const;

/* ══ La dernière clé ═════════════════════════════════════════════════════ */

/**
 * **RETIRER SA DERNIÈRE CLÉ N'EST PAS UN DÉFAUT, ET NE SE REFUSE PAS.**
 *
 * Le réflexe serait d'interdire la révocation de la dernière clé « pour ne pas
 * enfermer le membre dehors ». C'est faux ici : Yamba garde **toujours** le mot
 * de passe et le code par e-mail (D96, D97). Une clé d'accès est un chemin de
 * PLUS, jamais le seul — le cahier l'exige, et le refuser transformerait un
 * confort en prison.
 *
 * Ce qui se dit, en revanche, c'est **qu'il n'en reste aucune** : le membre doit
 * savoir qu'il retombe sur le mot de passe.
 */
export function restePlusAucuneClef(nombreAvant: number): boolean {
  return nombreAvant <= 1;
}
