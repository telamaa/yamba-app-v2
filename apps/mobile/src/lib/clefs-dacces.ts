/**
 * clefs-dacces.ts — ce que le TÉLÉPHONE décide des clés d'accès (D156)
 * ===================================================================
 * **Zéro import** (frontière A223). Miroir du site : `apps/user-ui/src/lib/auth/
 * passkeys.ts` — et une fiche compare les fonctions PARTAGÉES, en lisant le
 * fichier du site avec `readFileSync` et jamais par un import (D93 : un import à
 * travers une frontière de projet est une dépendance de build).
 *
 * ── CE N'EST PAS UNE COPIE OCTET POUR OCTET, ET LA RAISON EST ÉCRITE ────────
 * Trois fichiers de ce dépôt sont dupliqués à l'identique entre les deux fronts
 * (`pricing-example.ts`, `search-facets.ts`, `parcel-weight.ts`), et une fiche
 * les compare caractère par caractère. **Ici, non** : le fichier du site porte
 * en plus les treize codes d'erreur du NAVIGATEUR, l'offre de connexion et
 * l'attribut `autocomplete` — trois choses qui n'ont aucun sens sur un
 * téléphone. *Copier ce qui ne sert pas, c'est s'engager à maintenir ce qu'on
 * n'utilise pas.* On partage donc la RÈGLE, pas le fichier, et la fiche compare
 * les corps des fonctions communes (la forme d'A224 lot 3 pour `getInitials`).
 *
 * ── CE QUE LE TÉLÉPHONE NE PEUT PAS FAIRE, ET POURQUOI ──────────────────────
 * **Il ne peut pas CRÉER de clé d'accès.** Mesuré le 02/12 : aucun module du
 * SDK 58 n'expose les API natives correspondantes (`ASAuthorizationPlatform
 * PublicKeyCredentialProvider` côté Apple, Credential Manager côté Android) —
 * ni `expo-local-authentication`, qui ne fait que la biométrie LOCALE (D154),
 * ni aucun paquet `expo-*` installé. Il faudrait un module natif à écrire.
 *
 * **Et cette page n'envoie personne sur le site** (consigne permanente du
 * 11/10 : ni WebView, ni redirection, ni renvoi textuel). Elle énonce un FAIT du
 * protocole — *une clé d'accès se crée dans le navigateur où on l'utilise* —,
 * ce qui est vrai de toutes les clés d'accès, pas une excuse de Yamba.
 */

/* ══ La fragilité d'une clé — partagé avec le site ═══════════════════════ */

/**
 * Une clé **à appareil unique et non sauvegardée** disparaît avec l'appareil.
 * Ce n'est pas un défaut (une clé physique est faite pour cela) ; c'est une
 * information.
 */
export function clefFragile(clef: { deviceType: string; backedUp: boolean }): boolean {
  return clef.deviceType === 'singleDevice' && !clef.backedUp;
}

/**
 * L'avertissement ne s'affiche que s'il APPREND quelque chose : une clé fragile
 * parmi d'autres ne met personne en danger. *Un signal toujours présent n'est
 * pas un signal* (D100, D101, D134, D150, D155 — sixième fois).
 */
export function doitAvertirDeLaFragilite(clefs: readonly { deviceType: string; backedUp: boolean }[]): boolean {
  return clefs.length === 1 && clefFragile(clefs[0]);
}

/* ══ Les refus que le serveur peut rendre ════════════════════════════════ */

/**
 * Miroir de `RefusWebAuthn` (`webauthn.service.ts`) plus le refus
 * d'environnement du contrôleur. **Le téléphone n'en voit que trois en
 * pratique** — il ne fait que lister et révoquer — mais la table est complète :
 * *une table de messages incomplète fait lire le CHEMIN de la clé au membre*
 * (D83, payé quatre fois).
 */
export const CODES_DU_SERVEUR = [
  'CHALLENGE_EXPIRED',
  'PASSKEY_VERIFICATION_FAILED',
  'PASSKEY_UNKNOWN',
  'PASSKEY_COUNTER_REGRESSION',
  'PASSKEY_ALREADY_REGISTERED',
  'PASSKEYS_UNAVAILABLE',
  'SUDO_REQUIRED',
] as const;
export type CodeDuServeur = (typeof CODES_DU_SERVEUR)[number];

export function estUnCodeDuServeur(code: unknown): code is CodeDuServeur {
  return typeof code === 'string' && (CODES_DU_SERVEUR as readonly string[]).includes(code);
}

/** `clefs.erreurs.generic` quand le code est inconnu — jamais le code lui-même. */
export const CLE_GENERIQUE = 'erreurs.generic';

export function cleDeMessage(code: unknown): string {
  return estUnCodeDuServeur(code) ? `erreurs.${code}` : CLE_GENERIQUE;
}

/** Les huit clés que les deux dictionnaires doivent porter. */
export const CLES_DE_MESSAGE: readonly string[] = [
  ...CODES_DU_SERVEUR.map((c) => `erreurs.${c}`),
  CLE_GENERIQUE,
];

/* ══ Ce que la page montre, et dans quel ordre ═══════════════════════════ */

/**
 * **L'ORDRE VIENT DU SERVEUR, ET ON NE LE REFAIT PAS.**
 * `GET /auth/me/passkeys` rend la plus récente d'abord. Re-trier ici donnerait
 * deux vérités sur une seule question — D150 1A a déjà tranché.
 */
export const SERVEUR_TRIE_DEJA = true;

/**
 * **QUATRE ÉTATS, ET LE QUATRIÈME A ÉTÉ TROUVÉ À L'ÉCRAN.**
 *
 *   · `chargement` — on ne sait pas encore ;
 *   · `vide`       — le compte n'a aucune clé : **un état normal**, pas une
 *                    panne, et il se dit avec une phrase, pas avec un vide ;
 *   · `liste`      — il y en a ;
 *   · `erreur`     — **la lecture a échoué, donc on ne sait RIEN.**
 *
 * *Un écran vide sans phrase se lit comme un chargement qui n'a jamais fini.*
 *
 * ── POURQUOI LE QUATRIÈME EXISTE ────────────────────────────────────────────
 * Vu sur l'émulateur le 02/12 : la page affichait **deux phrases
 * contradictoires** — « Les clés d'accès ne sont pas disponibles pour
 * l'instant. » suivi de « Aucune clé d'accès sur ce compte. » La seconde était
 * FAUSSE : on ne savait pas que le compte n'en avait aucune, on savait qu'on
 * n'avait pas pu demander. Le premier jet retombait sur une liste vide en cas
 * d'échec, et une liste vide se lisait comme une réponse.
 *
 * *Un état vide affirmé après une lecture ratée est un mensonge* — la famille de
 * D100, et le même défaut que D106 sur la valeur vide d'un état persisté :
 * **« rien » et « on ne sait pas » ne sont pas le même « rien ».**
 */
export type EtatDeLaPage = 'chargement' | 'vide' | 'liste' | 'erreur';

export function etatDeLaPage(entree: { clefs: readonly unknown[] | null; echec: boolean }): EtatDeLaPage {
  // L'échec l'emporte : il décrit ce qu'on SAIT, et on ne sait rien.
  if (entree.echec) return 'erreur';
  if (entree.clefs === null) return 'chargement';
  return entree.clefs.length === 0 ? 'vide' : 'liste';
}
