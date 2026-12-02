/**
 * verrou-biometrique.ts — tout ce qui DÉCIDE du verrou d'application (D154)
 * ==========================================================================
 * **Zéro import.** Le harnais d'A223 charge ce fichier ; `expo-local-authentication`
 * et `expo-secure-store` sont des modules NATIFS qu'un test `testEnvironment: node`
 * ne peut pas monter. *Quand un test ne peut pas charger ton code, il te dit où
 * est la frontière : on déplace le code, pas la frontière* (leçon D102/D105).
 *
 * ── CE QU'EST CE VERROU, ET CE QU'IL N'EST PAS ──────────────────────────────
 * D153 0B a nommé deux mécanismes que le mot « biométrie » recouvre. Celui-ci
 * est le **premier** : un verrou d'APPLICATION. Il prouve au téléphone que c'est
 * bien son propriétaire qui regarde l'écran. **Il ne prouve rien au serveur** —
 * la session reste celle qu'un mot de passe, une connexion tierce ou une clé
 * d'accès a ouverte, avec sa durée, sa liste d'appareils et sa révocation.
 *
 * Et il faut le dire franchement : **c'est une PORTE, pas une frontière de
 * chiffrement.** Le jeton de session continue de vivre dans le trousseau de
 * l'appareil, au même endroit qu'avant ; le verrou décide de ce que l'écran
 * montre. Le rendre une vraie frontière demanderait de lire le jeton SOUS la
 * biométrie à chaque renouvellement — donc un geste toutes les quinze minutes,
 * et un membre enfermé dehors le jour où son visage n'est plus reconnu. *Un
 * garde-fou qui transforme une panne de capteur en perte de compte protège
 * moins qu'il ne coûte.* Le choix est écrit dans D154, pas découvert plus tard.
 */

/* ══ Le délai avant de redemander le geste ═══════════════════════════════ */

/**
 * Les trois délais du cahier. **Un tuple non vide** : `segmentDOuverture`
 * (D150) avait appris qu'un tableau vide se glisse dans une union au premier
 * refactor, et le type l'interdit désormais à la compilation.
 */
export const DELAIS = ['immediat', 'uneMinute', 'cinqMinutes'] as const;
export type Delai = (typeof DELAIS)[number];

export const DELAI_PAR_DEFAUT: Delai = 'immediat';

/**
 * **`immediat` vaut ZÉRO, pas « presque zéro ».** Un délai de grâce d'une
 * seconde « pour éviter les faux positifs » rendrait le réglage le plus strict
 * du lot légèrement faux, et personne ne le saurait.
 */
export const SECONDES_DU_DELAI: Readonly<Record<Delai, number>> = {
  immediat: 0,
  uneMinute: 60,
  cinqMinutes: 5 * 60,
};

export function estUnDelai(valeur: unknown): valeur is Delai {
  return typeof valeur === 'string' && (DELAIS as readonly string[]).includes(valeur);
}

/* ══ Faut-il verrouiller ? ═══════════════════════════════════════════════ */

/**
 * **AU LANCEMENT, ON VERROUILLE DÈS QUE LE VERROU EST ACTIF.** Pas de délai :
 * l'app n'était pas en arrière-plan, elle n'existait pas — il n'y a aucune
 * durée à comparer. Le cahier le demande explicitement (« verrou à l'ouverture
 * de l'app »), et c'est aussi le seul moment où le membre n'a RIEN vu encore.
 */
export function doitVerrouillerAuLancement(actif: boolean): boolean {
  return actif;
}

/**
 * Au retour d'arrière-plan. `partiA` est l'horodatage du passage en arrière-plan.
 *
 * **`null` VERROUILLE**, et ce n'est pas un détail : il signifie « on ne sait
 * pas depuis quand l'app est partie ». *Quand on persiste un état, on demande
 * ce que sa valeur vide veut dire* (D106) — ici, l'ignorance doit pencher du
 * côté sûr, parce que l'erreur dans l'autre sens laisse un écran ouvert.
 *
 * **Une horloge qui recule verrouille aussi.** Un `partiA` dans le futur
 * (changement de fuseau, remise à l'heure, triche) rendrait un écart négatif,
 * donc inférieur à tout délai, donc « pas besoin de verrouiller » — exactement
 * le contournement qu'un verrou doit refuser.
 */
export function doitVerrouillerAuRetour(entree: {
  actif: boolean;
  delai: Delai;
  partiA: number | null;
  maintenant: number;
}): boolean {
  if (!entree.actif) return false;
  if (entree.partiA === null) return true;
  if (!Number.isFinite(entree.partiA) || !Number.isFinite(entree.maintenant)) return true;

  const ecoule = entree.maintenant - entree.partiA;
  if (ecoule < 0) return true; // horloge revenue en arrière
  return ecoule >= SECONDES_DU_DELAI[entree.delai] * 1000;
}

/* ══ L'appareil sait-il le faire ? ═══════════════════════════════════════ */

/**
 * Trois états, et le cahier en distingue bien trois :
 *
 *   · `prete`        — matériel présent ET une empreinte/visage enregistré ;
 *   · `sansBiometrie` — matériel présent, **rien d'enregistré** : la rangée
 *                       s'affiche et RENVOIE AUX RÉGLAGES du téléphone, parce
 *                       que c'est là que ça se répare, pas dans Yamba ;
 *   · `incompatible`  — pas de capteur : **la rangée ne s'affiche pas du tout.**
 *
 * *Une rangée qui s'affiche sur un appareil qui ne peut pas la servir est le
 * défaut de D100 (un contrôle qui affirme ce que le produit ne fait pas) ; une
 * rangée MASQUÉE parce que rien n'est enregistré est le défaut inverse — le
 * membre croit que Yamba ne sait pas faire.*
 */
export type Aptitude = 'prete' | 'sansBiometrie' | 'incompatible';

export function aptitude(entree: { materiel: boolean; enrole: boolean }): Aptitude {
  if (!entree.materiel) return 'incompatible';
  return entree.enrole ? 'prete' : 'sansBiometrie';
}

/** La rangée n'existe que si l'appareil a le capteur. */
export function afficheLaRangee(a: Aptitude): boolean {
  return a !== 'incompatible';
}

/** …et elle n'est manipulable que si quelque chose est enregistré. */
export function rangeeManipulable(a: Aptitude): boolean {
  return a === 'prete';
}

/* ══ Comment le nommer à l'écran ═════════════════════════════════════════ */

/**
 * `AuthenticationType` d'`expo-local-authentication` est une énumération
 * NUMÉRIQUE : `FINGERPRINT = 1`, `FACIAL_RECOGNITION = 2`, `IRIS = 3`. On les
 * recopie ici pour garder le fichier pur, **et une fiche les confronte au
 * `.d.ts` du paquet installé** — lu avec `readFileSync`, jamais importé (D93).
 * Une montée de SDK qui changerait ces nombres rougira.
 */
export const TYPE_EMPREINTE = 1;
export const TYPE_VISAGE = 2;
export const TYPE_IRIS = 3;

export type GenreDeBiometrie = 'visage' | 'empreinte' | 'iris' | 'aucun';

/**
 * **L'ORDRE N'EST PAS ARBITRAIRE : le visage gagne.** Un iPhone à Face ID ne
 * rend que `[2]`, mais beaucoup d'Android rendent `[1, 2]` — et sur ceux-là, le
 * geste que le membre fait vraiment est de regarder son téléphone, pas de poser
 * le doigt. *Nommer le second capteur disponible ferait lire « Empreinte » à
 * quelqu'un à qui l'on demande son visage.*
 */
export function genreDeBiometrie(types: readonly number[]): GenreDeBiometrie {
  if (types.includes(TYPE_VISAGE)) return 'visage';
  if (types.includes(TYPE_EMPREINTE)) return 'empreinte';
  if (types.includes(TYPE_IRIS)) return 'iris';
  return 'aucun';
}

/**
 * Le nom YAMBA de l'icône (D143 1B) — jamais un glyphe d'Apple ni de Google.
 * Les quatre valeurs sont des `NomDIcone` ; une fiche le prouve contre le
 * catalogue, parce qu'un `Record` de chaînes ne le garantit pas tout seul.
 */
export const ICONE_DU_GENRE: Readonly<Record<GenreDeBiometrie, string>> = {
  visage: 'visage',
  empreinte: 'empreinte',
  iris: 'iris',
  // Aucun capteur nommable : le cadenas dit « c'est verrouillé » sans mentir
  // sur le geste attendu.
  aucun: 'cadenas',
};

/* ══ Ce que le geste a répondu ═══════════════════════════════════════════ */

/**
 * `LocalAuthenticationError` compte **quatorze** valeurs. Les regrouper en cinq
 * issues n'est pas une simplification : c'est la seule façon d'écrire une
 * réponse d'écran par cas. *Quatorze branches dans un composant, c'est treize
 * branches que personne ne relira.*
 */
export type IssueDuGeste = 'reussi' | 'annule' | 'echoue' | 'indisponible' | 'bloque';

/** Les quatorze codes, répartis. Recopiés du `.d.ts` installé, et confrontés par une fiche. */
const ANNULATIONS = ['user_cancel', 'app_cancel', 'system_cancel', 'user_fallback'] as const;
const INDISPONIBILITES = ['not_available', 'not_enrolled', 'passcode_not_set', 'no_space', 'invalid_context'] as const;
const BLOCAGES = ['lockout'] as const;
const ECHECS = ['authentication_failed', 'unable_to_process', 'timeout', 'unknown'] as const;

export const CODES_DERREUR = [...ANNULATIONS, ...INDISPONIBILITES, ...BLOCAGES, ...ECHECS] as const;

export function issueDuGeste(resultat: { success: boolean; error?: string }): IssueDuGeste {
  if (resultat.success) return 'reussi';
  const code = resultat.error ?? 'unknown';
  if ((ANNULATIONS as readonly string[]).includes(code)) return 'annule';
  if ((INDISPONIBILITES as readonly string[]).includes(code)) return 'indisponible';
  if ((BLOCAGES as readonly string[]).includes(code)) return 'bloque';
  // **Le défaut est `echoue`, et c'est délibéré.** Un quinzième code arrivé avec
  // un SDK doit se comporter comme un échec que l'on peut réessayer, jamais
  // comme une réussite. *Le dernier cas d'une cascade n'est pas un cas, c'est un
  // fourre-tout* (A224 lot 3) — alors on nomme ce que le fourre-tout contient.
  return 'echoue';
}

/**
 * **ANNULER N'EST PAS ÉCHOUER, ET N'ACTIVE RIEN.** Le cahier demande qu'un
 * prompt réussi soit requis pour activer : les quatre autres issues laissent
 * donc l'interrupteur exactement où il était.
 */
export function activeApresLeGeste(issue: IssueDuGeste): boolean {
  return issue === 'reussi';
}

/** Seule l'indisponibilité se répare AILLEURS : dans les réglages du téléphone. */
export function renvoieAuxReglages(issue: IssueDuGeste): boolean {
  return issue === 'indisponible';
}

/**
 * **UN ÉCHEC NE DÉVERROUILLE JAMAIS, MAIS IL NE DÉCONNECTE PAS NON PLUS.**
 * L'écran de verrou garde deux sorties : réessayer, ou entrer autrement (mot de
 * passe / code e-mail — D96, D97). *Le repli doit toujours exister*, sinon un
 * capteur en panne vaut une perte de compte.
 */
export function peutReessayer(issue: IssueDuGeste): boolean {
  return issue !== 'bloque';
}
