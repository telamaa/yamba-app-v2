/**
 * fenetre-sudo.ts — ce qu'un écran fait d'un refus de la fenêtre sudo (D200)
 * ===========================================================================
 * **PUR, zéro import** : une règle écrite dans un composant ne s'éprouve pas
 * (A223, et la leçon de D93 — *une règle écrite DANS le composant qui s'en
 * sert ne protège qu'une page*). **QUATRE** écrans la partagent depuis R24.1 :
 * Versements, Sécurité, Suppression de compte et Changement de mot de passe.
 *
 * ── R24.1 / D276 — CE QUI A ÉTÉ AJOUTÉ ICI PLUTÔT QU'À CÔTÉ ─────────────────
 * Ce module répondait à « que DIRE d'un refus survenu DANS la fenêtre ». Il
 * manquait l'autre moitié : « ce refus OUVRE-t-il la fenêtre ? » et « ce code
 * est-il envoyable ? ».
 *
 * J'ai d'abord écrit un `porte-sudo.ts` voisin. **Deux modules « fenêtre » et
 * « porte » sur le même mécanisme, c'est un piège de nom qui durera plus
 * longtemps que les deux fichiers** : lequel lire ? Ils sont donc fusionnés —
 * *une règle se range par le mécanisme qu'elle sert, pas par le lot qui l'a
 * écrite.*
 *
 * ── CE QUE CE MODULE NE FAIT PAS, ET C'EST L'ESSENTIEL ──────────────────────
 * Il n'invente **aucune phrase**. Les mots d'un code par e-mail existent déjà
 * dans `auth.otp.errors` — `OTP_INCORRECT`, `OTP_EXPIRED`, `OTP_LOCKED`,
 * `OTP_INVALIDATED` — et `OtpVerifyView` les sert aux cinq parcours d'auth
 * depuis D97. *Une source de vérité que l'on n'importe pas est un commentaire*
 * (D110) : l'écran des versements affichait **une seule phrase** pour tous les
 * refus, alors que les bonnes existaient à côté.
 *
 * Ce module ne fait donc qu'une chose : **dire QUELLE clé**, sans jamais
 * laisser passer un code brut. *Un code inconnu montré tel quel fait lire un
 * identifiant technique au membre* (D83) — d'où une liste FERMÉE et un repli.
 *
 * ── LE REFUS QUI N'EXISTAIT PAS AVANT CE LOT ────────────────────────────────
 * `NO_SESSION` était impossible à atteindre depuis le téléphone pour une
 * mauvaise raison : il arrivait **toujours**, parce que `currentMemberJti` ne
 * lisait la session que dans un cookie que le téléphone n'envoie pas. Corrigé
 * côté serveur, il redevient ce qu'il doit être — un cas rare, qui veut dire
 * « reconnecte-toi » et rien d'autre.
 */

/** Les refus que la vérification d'un code par e-mail peut rendre. */
export const REFUS_DE_SAISIE = [
  'OTP_INCORRECT',
  'OTP_INVALIDATED',
  'OTP_LOCKED',
  'OTP_EXPIRED',
] as const;
export type RefusDeSaisie = (typeof REFUS_DE_SAISIE)[number];

/** Les refus que l'ENVOI d'un code peut rendre. */
export const REFUS_DENVOI = ['OTP_COOLDOWN', 'OTP_TOO_MANY', 'OTP_SEND_FAILED'] as const;

/**
 * Le refus qui ne parle ni du code ni du quota : la session est introuvable.
 *
 * Il ne se range pas sous `otp.errors` parce qu'il ne dit rien du code — et
 * l'y mettre ferait chercher une faute de frappe là où il faut se reconnecter.
 */
export const SESSION_PERDUE = 'NO_SESSION';

/** Le repli, jamais le code lui-même. */
export const CLE_GENERIQUE = 'common.errors.generic';
/** Rien n'est parti : ce n'est pas un refus du serveur. */
export const CLE_RESEAU = 'common.errors.network';
/** La session est introuvable : se reconnecter est le seul geste utile. */
export const CLE_SESSION_PERDUE = 'otp.errors.NO_SESSION';

const connus = new Set<string>([...REFUS_DE_SAISIE, ...REFUS_DENVOI]);

/**
 * La clé i18n d'un refus, dans l'espace de noms `auth`.
 *
 * **Clé CALCULÉE** : `tsc` ne la vérifie pas (un gabarit se type toujours) et
 * le contrôle i18n de la CI compare FR et EN entre eux sans savoir laquelle
 * est appelée. C'est l'angle mort de D83 — d'où la fiche qui confronte cette
 * liste aux DEUX dictionnaires.
 *
 * @param code le `details.code` du refus, ou `null` quand rien n'est revenu.
 * @param reseau vrai quand l'appel n'a pas abouti du tout.
 */
export function cleDuRefus(code: string | null | undefined, reseau = false): string {
  if (reseau) return CLE_RESEAU;
  if (code === SESSION_PERDUE) return CLE_SESSION_PERDUE;
  if (typeof code === 'string' && connus.has(code)) return `otp.errors.${code}`;
  return CLE_GENERIQUE;
}

/**
 * Faut-il proposer de REDEMANDER un code ?
 *
 * Un code expiré ou annulé ne redeviendra jamais bon : laisser le membre le
 * retaper est une impasse déguisée en formulaire — le constat de D158 sur la
 * connexion par code, transposé ici. Un code simplement faux, lui, se retape.
 */
export function proposerUnNouveauCode(code: string | null | undefined): boolean {
  return code === 'OTP_EXPIRED' || code === 'OTP_INVALIDATED';
}

/**
 * Faut-il quitter la saisie ?
 *
 * Sans session, aucun code ne servira : c'est la connexion qu'il faut refaire.
 * *Laisser quelqu'un retaper un code devant une session morte est la même
 * impasse, un cran plus loin.*
 */
export function estSansIssue(code: string | null | undefined): boolean {
  return code === SESSION_PERDUE;
}

/** Les clés que les DEUX dictionnaires doivent porter — lues par la fiche. */
export const CLES_ATTENDUES: readonly string[] = [
  ...REFUS_DE_SAISIE.map((c) => `otp.errors.${c}`),
  ...REFUS_DENVOI.map((c) => `otp.errors.${c}`),
  CLE_SESSION_PERDUE,
  CLE_GENERIQUE,
  CLE_RESEAU,
];

/* ══ R24.1 / D276 — l'OUVERTURE de la fenêtre ═════════════════════════════ */

/** Le code que le serveur renvoie quand la fenêtre est fermée (D65). */
export const CODE_QUI_OUVRE = 'SUDO_REQUIRED';

/** La longueur d'un code — alignée sur `CODE_LENGTH` de `CodeInput`, qui dessine
 *  autant de cases. Un module pur ne peut pas l'importer (il tirerait
 *  `react-native` dans le harnais) : une fiche compare les deux fichiers. */
export const LONGUEUR_DU_CODE = 6;

/** Ce qu'il faut faire après une tentative. */
export type SuiteDuGeste =
  /** Le geste est passé : plus rien à demander. */
  | { readonly suite: 'fait' }
  /** La fenêtre est fermée : demander un code, puis relancer le geste. */
  | { readonly suite: 'ouvrirLaFenetre' }
  /** Un vrai refus : il se montre, et `cleDuRefus` dit avec quels mots. */
  | { readonly suite: 'refus'; readonly code: string | null };

/**
 * Ce refus demande-t-il d'ouvrir la fenêtre ?
 *
 * On compare le CODE, jamais le message : la surface d'API est en anglais et un
 * message se reformule sans prévenir (D96 — le site lisait « request failed with
 * status code 401 » là où le téléphone lisait `details.code`).
 */
export function ouvreLaFenetre(code: string | null | undefined): boolean {
  return code === CODE_QUI_OUVRE;
}

/**
 * La suite d'un geste, depuis le code de son refus.
 *
 * `null` veut dire « aucun refus » : le geste est passé. C'est le cas qu'un
 * `switch` sur des codes d'erreur oublie, donc il vient **en premier** — *le
 * dernier cas d'une cascade n'est pas un cas, c'est un fourre-tout* (A224 lot 3).
 */
export function suiteDuGeste(code: string | null | undefined): SuiteDuGeste {
  if (code === null || code === undefined) return { suite: 'fait' };
  if (ouvreLaFenetre(code)) return { suite: 'ouvrirLaFenetre' };
  return { suite: 'refus', code };
}

/**
 * Le code saisi est-il **envoyable** ?
 *
 * On refuse d'appeler le serveur avec quatre chiffres : chaque tentative compte
 * dans le quota anti-abus du membre, et une saisie incomplète n'est pas une
 * tentative. *Un garde-fou client qui épargne un quota n'usurpe pas le rôle du
 * serveur : il évite de lui poser une question dont on connaît la réponse.*
 *
 * Il ne normalise PAS — ni espaces retirés, ni chiffres extraits : *une fonction
 * qui répond à une question n'écrit jamais* (CQS, D88). Le champ de saisie fait
 * ce travail, sous les yeux du membre.
 */
export function codeEnvoyable(code: string): boolean {
  return new RegExp(`^[0-9]{${LONGUEUR_DU_CODE}}$`).test(code);
}
