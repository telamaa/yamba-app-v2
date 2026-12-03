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
