/**
 * passkeys.ts — tout ce qui DÉCIDE autour d'une clé d'accès, côté site (D155)
 * ===========================================================================
 * **Zéro import.** Frontière A224 : le harnais du site (`testEnvironment: node`)
 * charge ce fichier, et `@simplewebauthn/browser` touche `navigator.credentials`.
 * *Quand un test ne peut pas charger ton code, il te dit où est la frontière :
 * on déplace le code, pas la frontière.*
 *
 * Miroir serveur : `apps/auth-service/src/services/webauthn.service.ts`
 * (`RefusWebAuthn`) et `apps/auth-service/src/controller/webauthn.controller.ts`
 * (`PASSKEYS_UNAVAILABLE`). Comme `auth-error-codes.ts`, ce module **ne montre
 * jamais le `message` brut de l'API** : il lit `details.code` et le front
 * construit la phrase dans la langue de l'interface.
 */

/* ══ Ce que le NAVIGATEUR peut refuser ═══════════════════════════════════ */

/**
 * Les treize `WebAuthnErrorCode` de `@simplewebauthn/browser` 14.0.0, recopiés
 * pour garder ce fichier pur — et **confrontés au `.d.ts` du paquet installé**
 * par une fiche, lu avec `readFileSync` et jamais importé (D93).
 */
export const CODES_DU_NAVIGATEUR = [
  'ERROR_CEREMONY_ABORTED',
  'ERROR_INVALID_DOMAIN',
  'ERROR_INVALID_RP_ID',
  'ERROR_INVALID_USER_ID_LENGTH',
  'ERROR_MALFORMED_PUBKEYCREDPARAMS',
  'ERROR_AUTHENTICATOR_GENERAL_ERROR',
  'ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT',
  'ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT',
  'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED',
  'ERROR_AUTHENTICATOR_NO_SUPPORTED_PUBKEYCREDPARAMS_ALG',
  'ERROR_AUTO_REGISTER_USER_VERIFICATION_FAILURE',
  'ERROR_SIGNAL_INVALID_ARGUMENT',
  'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY',
] as const;
export type CodeDuNavigateur = (typeof CODES_DU_NAVIGATEUR)[number];

/**
 * **Cinq issues, et pas treize.** Regrouper n'est pas simplifier : c'est la
 * seule façon d'écrire une phrase par cas. *Treize branches dans un composant,
 * c'est douze branches que personne ne relira.*
 *
 *   · `annulee`         — le membre a fermé l'invite, ou n'a rien choisi ;
 *   · `dejaEnregistree` — cet appareil porte déjà une clé de ce compte ;
 *   · `incompatible`    — l'appareil ne sait pas faire ce qu'on lui demande ;
 *   · `malConfigure`    — le DOMAINE ne correspond pas : un défaut de notre
 *                         côté, jamais du membre (voir D153 bis 1A) ;
 *   · `echouee`         — le reste, réessayable.
 */
export type IssueDeCeremonie = 'annulee' | 'dejaEnregistree' | 'incompatible' | 'malConfigure' | 'echouee';

const ANNULATIONS: readonly CodeDuNavigateur[] = ['ERROR_CEREMONY_ABORTED', 'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY'];
const MAL_CONFIGURE: readonly CodeDuNavigateur[] = ['ERROR_INVALID_DOMAIN', 'ERROR_INVALID_RP_ID', 'ERROR_INVALID_USER_ID_LENGTH', 'ERROR_MALFORMED_PUBKEYCREDPARAMS'];
const INCOMPATIBLES: readonly CodeDuNavigateur[] = [
  'ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT',
  'ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT',
  'ERROR_AUTHENTICATOR_NO_SUPPORTED_PUBKEYCREDPARAMS_ALG',
];

export function issueDuNavigateur(code: string | null | undefined): IssueDeCeremonie {
  if (code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') return 'dejaEnregistree';
  if ((ANNULATIONS as readonly string[]).includes(code ?? '')) return 'annulee';
  if ((MAL_CONFIGURE as readonly string[]).includes(code ?? '')) return 'malConfigure';
  if ((INCOMPATIBLES as readonly string[]).includes(code ?? '')) return 'incompatible';
  // **Le défaut est `echouee`.** Un quatorzième code arrivé avec une version du
  // paquet doit se comporter comme un échec réessayable, jamais comme une
  // réussite. *Le dernier cas d'une cascade n'est pas un cas, c'est un
  // fourre-tout* (A224 lot 3) — alors on dit ce qu'il contient.
  return 'echouee';
}

/* ══ Ce que le SERVEUR peut refuser (miroir du lot ①) ════════════════════ */

export const CODES_DU_SERVEUR = [
  'CHALLENGE_EXPIRED',
  'PASSKEY_VERIFICATION_FAILED',
  'PASSKEY_UNKNOWN',
  'PASSKEY_COUNTER_REGRESSION',
  'PASSKEY_ALREADY_REGISTERED',
  'PASSKEYS_UNAVAILABLE',
] as const;
export type CodeDuServeur = (typeof CODES_DU_SERVEUR)[number];

export function estUnCodeDuServeur(code: unknown): code is CodeDuServeur {
  return typeof code === 'string' && (CODES_DU_SERVEUR as readonly string[]).includes(code);
}

/* ══ La clé i18n, CALCULÉE — donc gardée par une fiche ═══════════════════ */

/**
 * **Un code inconnu ne s'affiche JAMAIS tel quel.** Montrer
 * `PASSKEY_COUNTER_REGRESSION` à un membre, c'est lui faire lire un identifiant
 * technique — le défaut de D83, payé quatre fois dans ce dépôt. Un code hors
 * des deux listes retombe donc sur une phrase générique.
 *
 * La clé est CALCULÉE (`passkeys.errors.${…}`), donc invisible à `tsc` (un
 * gabarit se type toujours) et au contrôle i18n de la CI (il compare FR et EN
 * *entre eux*). Une fiche vérifie que **chacune des douze existe des deux
 * côtés** — c'est l'angle mort de `payment-i18n.spec.ts`, 58 fiches là-bas.
 */
/**
 * Le namespace où vivent ces clés. **Il est écrit ici et nulle part ailleurs** :
 * les composants font `useTranslations(NAMESPACE_DES_MESSAGES)` et `cleDeMessage`
 * rend un chemin RELATIF — sinon chaque appelant recollerait le préfixe à la
 * main, et l'un d'eux se tromperait (la leçon de D110 sur les gabarits).
 */
export const NAMESPACE_DES_MESSAGES = 'auth.passkeys';
export const CLE_GENERIQUE = 'errors.generic';

export function cleDeMessage(entree: { codeServeur?: unknown; codeNavigateur?: string | null }): string {
  if (estUnCodeDuServeur(entree.codeServeur)) return `errors.${entree.codeServeur}`;
  if (entree.codeNavigateur !== undefined && entree.codeNavigateur !== null) {
    return `errors.${issueDuNavigateur(entree.codeNavigateur)}`;
  }
  return CLE_GENERIQUE;
}

/** Les douze clés que le dictionnaire doit porter, la générique comprise. */
export const CLES_DE_MESSAGE: readonly string[] = [
  ...CODES_DU_SERVEUR.map((c) => `errors.${c}`),
  ...(['annulee', 'dejaEnregistree', 'incompatible', 'malConfigure', 'echouee'] as const).map((i) => `errors.${i}`),
  CLE_GENERIQUE,
];

/* ══ Où proposer la connexion par clé — et où ne PAS la proposer ═════════ */

/**
 * **TROIS ÉTATS, ET LE PREMIER EST LE PLUS IMPORTANT.**
 *
 *   · `autofill`  — le navigateur sait faire l'« interface conditionnelle » :
 *     la clé apparaît **dans la liste de saisie automatique du champ**, et
 *     seulement si le membre en possède une. *Aucun bouton*, donc aucun bouton
 *     mort — c'est le défaut de D100 évité par construction.
 *   · `bouton`    — WebAuthn est là mais pas l'interface conditionnelle (Safari
 *     ancien, Firefox selon les versions) : on offre un bouton explicite, qui
 *     peut mener à « annulé » si le membre n'a pas de clé. C'est le moindre mal.
 *   · `rien`      — pas de WebAuthn : la connexion par clé n'existe pas ici.
 *
 * *On ne peut pas savoir si le membre POSSÈDE une clé sans lui demander* : la
 * spécification l'interdit, et c'est une bonne chose — ce serait un oracle sur
 * les comptes. L'interface conditionnelle est la réponse du navigateur à ce
 * problème, et c'est pourquoi elle est préférée au bouton.
 */
export type OffreDeConnexion = 'autofill' | 'bouton' | 'rien';

export function offreDeConnexion(entree: { supporteWebAuthn: boolean; supporteAutofill: boolean }): OffreDeConnexion {
  if (!entree.supporteWebAuthn) return 'rien';
  return entree.supporteAutofill ? 'autofill' : 'bouton';
}

/**
 * L'attribut que le champ d'adresse doit porter pour que l'interface
 * conditionnelle fonctionne. **Le mot `webauthn` est obligatoire et vient en
 * second** : sans lui le navigateur n'offre jamais la clé, et
 * `startAuthentication` refuse de démarrer (`verifyBrowserAutofillInput`).
 */
export const AUTOCOMPLETE_DU_CHAMP = 'username webauthn';

/* ══ Ce qu'une clé dit d'elle-même ═══════════════════════════════════════ */

/**
 * **LES DEUX CHAMPS QUE LE LOT ① A GARDÉS SERVENT ENFIN ICI.** La documentation
 * de la bibliothèque serveur écrit « *Should be kept in a DB for later
 * reference!* » à propos de `credentialDeviceType` et `credentialBackedUp` ;
 * voici le « later ».
 *
 * Une clé **à appareil unique et non sauvegardée** disparaît avec l'appareil.
 * Ce n'est pas un défaut — une clé de sécurité physique est faite pour cela —
 * mais le membre doit le savoir **si c'est sa seule**. *Un champ servi qui
 * meurt avant l'écran est la dette que D137 a nommée.*
 */
export function clefFragile(clef: { deviceType: string; backedUp: boolean }): boolean {
  return clef.deviceType === 'singleDevice' && !clef.backedUp;
}

/**
 * L'avertissement ne s'affiche que s'il APPREND quelque chose : une clé fragile
 * parmi trois autres synchronisées ne met personne en danger. *Un signal
 * toujours présent n'est pas un signal* (D100, D101, D134, D150 — cinquième
 * fois).
 */
export function doitAvertirDeLaFragilite(clefs: readonly { deviceType: string; backedUp: boolean }[]): boolean {
  return clefs.length === 1 && clefFragile(clefs[0]);
}

/**
 * **L'ORDRE VIENT DU SERVEUR, ET ON NE LE REFAIT PAS.** `GET /auth/me/passkeys`
 * rend la plus récente d'abord (`orderBy: { createdAt: 'desc' }`). Re-trier ici
 * donnerait deux vérités sur une seule question — et D150 1A a déjà tranché :
 * *poser un sélecteur d'ordre au-dessus d'un ordre juste, c'est livrer un
 * remède contre un défaut qui n'existe pas.*
 */
export const SERVEUR_TRIE_DEJA = true;
