/**
 * compte-bancaire-servi.ts — lire le compte bancaire que le serveur sert (R43.1 / D333).
 * ======================================================================================
 * L'écran **Compte de versement** disait *« ton compte est vérifié »* sans jamais
 * dire **de quel compte il parle** — *un écran qui ne nomme pas le compte répond à
 * côté de son propre titre.* Depuis ce lot,
 * `GET /carrier/onboarding/stripe/status` sert une `banque`, projetée par le
 * contrat (`etapeBancaire`) à partir de faits qu'il lisait **déjà** en base.
 *
 * Ce module fait **une seule chose** : reconnaître cette forme, ou rendre `null`.
 * *Typer ce qui vient du réseau comme si on en était sûr, c'est cacher la question,
 * pas y répondre* — et une application déjà installée doit survivre à un serveur
 * plus ancien, qui ne sert pas encore le champ (`undefined`) autant qu'à un
 * serveur plus récent, qui servirait une clé qu'elle ne connaît pas.
 *
 * Zéro import : éprouvé par le harnais (`testEnvironment: node`, A223).
 */

/**
 * Les sept états possibles du compte bancaire, **recopiés du contrat**
 * (`CLES_DE_LA_BANQUE`) parce que le programme de Metro ne déclare pas
 * `@packages/api-contracts` — et **confrontés au contrat réel par une fiche**,
 * qui, elle, le déclare (`tsconfig.spec.json`, A223).
 */
export const ETATS_DU_COMPTE = [
  'bankArrived',
  'bankVerification',
  'bankRejected',
  'bankNoAccount',
  'bankRequirements',
  'bankRestricted',
  'bankUnknown',
] as const;

export type EtatDuCompte = (typeof ETATS_DU_COMPTE)[number];

export type CompteBancaireLu = {
  /** La clé à traduire — le front TRADUIT, il ne recompose pas (A83). */
  etat: EtatDuCompte;
  /** Les quatre derniers chiffres, pour reconnaître SON compte. Jamais l'IBAN. */
  last4: string | null;
  /** Dernier virement bancaire CONNU, en ISO. */
  dernierVirementLe: string | null;
  /** Un changement de RIB suspend les virements : la date explique l'attente. */
  compteChangeLe: string | null;
};

const texteOuNull = (v: unknown): string | null =>
  typeof v === 'string' && v.trim().length > 0 ? v : null;

export function lireLeCompteBancaire(servi: unknown): CompteBancaireLu | null {
  if (servi === null || typeof servi !== 'object') return null;
  const brut = servi as Record<string, unknown>;

  /**
   * **L'ÉTAT EST LA SEULE CHOSE OBLIGATOIRE**, et il doit être connu. Un état
   * inconnu ne se replie pas sur `bankUnknown` : celui-ci a un sens précis
   * (« aucun virement connu ») et le confondre avec « je n'ai pas compris » est le
   * piège que ce dépôt paie depuis Prisma — *« rien » et « on ne sait pas » ne
   * sont pas le même « rien »*.
   */
  const etat = brut.state;
  if (typeof etat !== 'string' || !(ETATS_DU_COMPTE as readonly string[]).includes(etat)) {
    return null;
  }

  return {
    etat: etat as EtatDuCompte,
    // Au plus quatre chiffres : ce que le contrat promet, et rien de plus.
    last4: (() => {
      const l = texteOuNull(brut.last4);
      return l !== null && /^\d{1,4}$/.test(l) ? l : null;
    })(),
    dernierVirementLe: texteOuNull(brut.lastPayoutAt),
    compteChangeLe: texteOuNull(brut.accountChangedAt),
  };
}

/**
 * **R77.8 — LE TON DE CHACUN DES SEPT ÉTATS, et il vit ICI.**
 *
 * Les maquettes posent une coche teal à côté de « Compte bancaire enregistré »
 * et un triangle ambre à côté de « Justificatif nécessaire ». Mon premier jet
 * écrivait ce choix dans l'écran, sous la forme d'un `=== 'bankArrived'` — et
 * une garde du dépôt a eu raison de rougir : *le front TRADUIT une clé, il ne
 * recompose rien* (A83).
 *
 * La règle n'est pas un défaut d'écran pour autant : c'est une **règle**, et
 * une règle a un domicile (D110). Le voici, à côté de la liste des états
 * qu'elle couvre — de sorte qu'un huitième état ajouté au contrat soit une
 * **erreur de compilation** ici, et pas un état sans couleur à l'écran (D126).
 *
 * ⚠️ **`bankUnknown` est NEUTRE, jamais une alerte.** « Aucun virement connu »
 * n'est pas un problème : c'est l'état normal d'un compte tout neuf. *Peindre
 * en rouge ce qu'on ne sait pas, c'est inventer une mauvaise nouvelle.*
 */
export const TON_DU_COMPTE: Record<EtatDuCompte, 'fait' | 'encours' | 'attention' | 'alerte' | 'neutre'> = {
  bankArrived: 'fait',
  bankVerification: 'encours',
  bankRejected: 'alerte',
  bankNoAccount: 'attention',
  bankRequirements: 'attention',
  bankRestricted: 'alerte',
  bankUnknown: 'neutre',
};

/** L'icône qui accompagne le ton — *une couleur seule n'est pas une information.* */
export const ICONE_DU_COMPTE: Record<EtatDuCompte, 'coche' | 'horloge' | 'alerte' | 'fermer' | 'banque'> = {
  bankArrived: 'coche',
  bankVerification: 'horloge',
  bankRejected: 'fermer',
  bankNoAccount: 'alerte',
  bankRequirements: 'alerte',
  bankRestricted: 'fermer',
  bankUnknown: 'banque',
};
