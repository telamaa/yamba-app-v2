/**
 * proposition-du-verrou.ts — quand proposer le verrou biométrique (pur, D161 1D)
 * ===============================================================================
 * **Pur, zéro import** : la décision se teste, le trousseau non (frontière A223 — et
 * `stockage-local.ts` tire `expo-secure-store`, que le harnais ne sait pas charger).
 *
 * ── LE MOMENT, ET POURQUOI C'EST CELUI-LÀ ──────────────────────────────────────────────
 * Juste après une connexion **par code e-mail** : on vient de prouver qu'on est le
 * titulaire, et on vient de payer une trentaine de secondes à aller chercher six chiffres
 * dans sa boîte mail. *Une proposition se fait au moment où son bénéfice est évident, pas
 * au moment où elle est pratique à coder.*
 *
 * ── TROIS CONDITIONS, ET CHACUNE ÉCARTE UN ÉCRAN QUI MENTIRAIT ─────────────────────────
 * ① **L'appareil est apte.** `aptitude` vaut `prete` seulement si le matériel existe ET
 *    qu'une empreinte ou un visage est enrôlé (D154). Proposer à un appareil sans
 *    biométrie, c'est offrir une porte qui n'existe pas.
 * ② **Le verrou n'est pas déjà posé.** Proposer ce qui est déjà fait fait douter de ce
 *    qu'on a fait.
 * ③ **On ne l'a jamais demandé sur cet appareil.**
 *
 * ── POURQUOI UN REFUS EST DÉFINITIF, ALORS QU'AILLEURS IL EXPIRE ───────────────────────
 * Le consentement analytique du site expire à six mois (A224 lot 3) — *sans quoi on harcèle
 * quelqu'un qui a dit non*, mais aussi parce qu'on veut pouvoir reposer la question un
 * jour. **Ici, non** : le verrou reste offert **en permanence** dans Paramètres → Sécurité
 * (D156). La porte étant toujours ouverte ailleurs, redemander ne servirait qu'à insister.
 *
 * *Une permission qui expire sert ce qu'on veut REDEMANDER ; une offre qui vit ailleurs n'a
 * pas besoin d'être redemandée.*
 */

/** La clé de l'appareil. Une seule, et son nom dit ce qu'elle retient : on a DEMANDÉ. */
export const CLE_PROPOSITION_DU_VERROU = 'verrou_biometrique_propose';

/** La valeur écrite — n'importe laquelle ferait l'affaire, celle-ci se lit. */
export const DEJA_DEMANDE = 'oui';

export const estDejaDemande = (v: unknown): v is typeof DEJA_DEMANDE => v === DEJA_DEMANDE;

export type EtatDeLaProposition = {
  /** `prete` | `sansBiometrie` | `incompatible` — rendu par `verrou-biometrique.ts`. */
  aptitude: string;
  /** Le verrou est-il DÉJÀ posé sur cet appareil ? */
  actif: boolean;
  /** A-t-on déjà posé la question sur cet appareil ? */
  dejaDemande: boolean;
};

/**
 * Propose-t-on le verrou ?
 *
 * **Le défaut est NON** : toute valeur inattendue (aptitude inconnue, lecture ratée du
 * trousseau rendue `true` par prudence) empêche la proposition. *Un écran qu'on n'aurait
 * pas dû montrer coûte plus cher qu'un écran qu'on n'a pas montré* — le second se rattrape
 * dans les Paramètres, le premier use la confiance.
 */
export function doitProposerLeVerrou(etat: EtatDeLaProposition): boolean {
  return etat.aptitude === 'prete' && etat.actif === false && etat.dejaDemande === false;
}

/* ══ Ce qu'on fait d'un ARMEMENT QUI ÉCHOUE ═══════════════════════════════ */

/**
 * **Défaut trouvé sur un iPhone réel, le 03/12** — et il était à moi, pas à Expo Go.
 *
 * `armer()` rend `null` en cas de succès, et une ISSUE sinon. La première version de la
 * proposition **ignorait cette issue** et refermait l'écran dans un `.finally()` : le
 * membre tapait « Activer le verrou », aucun geste biométrique n'apparaissait, l'écran se
 * fermait — et rien ne lui disait que le verrou n'était pas posé. *Il repartait en croyant
 * l'avoir activé.*
 *
 * C'est la règle que l'écran des Paramètres applique déjà, et que celui-ci avait manquée :
 * **une bascule n'affiche que ce qui est ENREGISTRÉ** (là-bas, l'interrupteur reste à OFF,
 * et son immobilité EST le message). Ici il n'y a pas d'interrupteur : il faut donc le dire.
 *
 * ── DEUX SUITES, PARCE QU'IL N'Y EN A QUE DEUX D'UTILES ────────────────────────────────
 * · `reessayer` — le geste n'a pas abouti (annulé, non reconnu, biométrie bloquée par
 *   l'appareil). Retenter a un sens.
 * · `abandonner` — l'appareil ne PEUT pas poser ce verrou (biométrie indisponible, ou le
 *   trousseau refuse la sentinelle : c'est le cas d'Expo Go). Retenter ne changerait rien,
 *   et proposer de réessayer serait mentir une seconde fois.
 *
 * *Un refus utile dit ce qui s'est passé ET ce qu'on peut en faire ; sans la seconde
 * moitié, il n'est qu'une mauvaise nouvelle.*
 */
export type SuiteDUnEchec = 'reessayer' | 'abandonner';

export function suiteDUnEchecDArmement(issue: string): SuiteDUnEchec {
  // Liste FERMÉE du côté « on ne peut rien y faire » : toute issue inconnue d'une version
  // future du paquet retombe sur `reessayer`, qui laisse la main au membre plutôt que de
  // lui fermer la porte sur un mot qu'on n'a pas su lire.
  return issue === 'indisponible' || issue === 'sansSentinelle' ? 'abandonner' : 'reessayer';
}

/** La clé i18n du message d'échec. Calculée — d'où la fiche qui la confronte aux dictionnaires. */
export function cleDEchecDArmement(issue: string): string {
  return `loginCode.verrou.echecs.${suiteDUnEchecDArmement(issue)}`;
}
