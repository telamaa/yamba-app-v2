/**
 * bilan.ts — ce que l'écran du bilan DÉCIDE (D179 lot 3a)
 * ========================================================
 * Module **pur, zéro import** : le harnais (A223, `testEnvironment: node`) doit
 * pouvoir éprouver ces règles sans Metro, sans React, sans `expo-constants`.
 *
 * ── CE QU'IL NE FAIT PAS, ET C'EST LA RÈGLE LA PLUS IMPORTANTE ──────────────
 * **Il n'additionne RIEN.** Les totaux viennent du serveur (A83, décision 2A) ;
 * ce module choisit *lesquels montrer et dans quel ordre*, jamais *combien*. Un
 * front qui recalcule finit par afficher un total que le serveur contredit, et
 * c'est l'écran de l'argent — *deux comptes qui se contredisent valent moins
 * qu'un seul* (D117).
 *
 * Une fiche garde cette absence : aucun `+` sur des centimes ici.
 */

/** Les deux rôles, et c'est l'ordre des segments. */
export const ROLES_DU_BILAN = ['voyageur', 'expediteur'] as const;
export type RoleDuBilan = (typeof ROLES_DU_BILAN)[number];

/**
 * Un total à montrer : sa clé i18n et le champ du serveur qui le porte.
 *
 * **L'ORDRE EST UN ARBITRAGE DE PRODUIT, pas un hasard de frappe.** On lit en
 * premier ce qui répond à la question qu'on vient poser : *« combien vais-je
 * recevoir ? »* pour un Voyageur, *« combien ai-je dépensé ? »* pour un
 * Expéditeur. Ce qui est déjà parti (versé, remboursé) vient après — c'est de
 * l'histoire, pas une attente.
 */
export type TotalAMontrer = {
  readonly cle: string;
  readonly champ: string;
  /** Mis en avant : un seul par rôle, celui qui répond à la question. */
  readonly principal?: boolean;
};

export const TOTAUX_DU_VOYAGEUR: readonly TotalAMontrer[] = [
  { cle: 'voyageur.aVenir', champ: 'upcomingCents', principal: true },
  { cle: 'voyageur.enAttente', champ: 'pendingCents' },
  { cle: 'voyageur.bloque', champ: 'blockedCents' },
  { cle: 'voyageur.verseCeMois', champ: 'sentThisMonthCents' },
  { cle: 'voyageur.verseEnTout', champ: 'sentCents' },
];

export const TOTAUX_DE_L_EXPEDITEUR: readonly TotalAMontrer[] = [
  { cle: 'expediteur.bloque', champ: 'heldCents', principal: true },
  { cle: 'expediteur.depense', champ: 'spentCents' },
  { cle: 'expediteur.rembourse', champ: 'refundedCents' },
];

/**
 * **LES TITRES DE CHAQUE RÔLE, EN CLÉS LITTÉRALES — et c'est un recensement du
 * dépôt qui l'a exigé.**
 *
 * L'écran écrivait `t(\`${role}.totauxTitre\`)`. Une clé dont l'interpolation
 * est au DÉBUT n'est vue par rien : ni `tsc` (un gabarit se type toujours), ni
 * le contrôle i18n de la CI (il compare FR et EN entre eux), ni le détecteur de
 * textes morts du dépôt — qui a justement déclaré ces quatre clés orphelines.
 *
 * *Une clé calculée est un angle mort ; une clé littérale est un contrat.* Elles
 * vivent donc ici, écrites en entier, et le recensement les voit.
 */
export const TEXTES_DU_ROLE = {
  voyageur: {
    totauxTitre: 'voyageur.totauxTitre',
    totauxAide: 'voyageur.totauxAide',
    lignesTitre: 'voyageur.lignesTitre',
    aucuneLigne: 'voyageur.aucuneLigne',
  },
  expediteur: {
    totauxTitre: 'expediteur.totauxTitre',
    totauxAide: 'expediteur.totauxAide',
    lignesTitre: 'expediteur.lignesTitre',
    aucuneLigne: 'expediteur.aucuneLigne',
  },
} as const;

export function totauxDuRole(role: RoleDuBilan): readonly TotalAMontrer[] {
  return role === 'voyageur' ? TOTAUX_DU_VOYAGEUR : TOTAUX_DE_L_EXPEDITEUR;
}

/**
 * **UN TOTAL À ZÉRO SE MONTRE QUAND MÊME, et c'est l'inverse de la règle des
 * compteurs** (D134 1B : « un compteur à zéro ne s'affiche pas »).
 *
 * La différence est le SENS du zéro. Un compteur à zéro ne signale rien — il
 * n'est donc pas un signal. Un total à zéro **répond à une question** : « rien
 * ne m'attend » est une réponse, et la retirer laisserait le membre se demander
 * si l'écran a fini de charger.
 *
 * *Le même chiffre, deux significations : on montre celui qui répond.*
 */
export function montrerUnZero(): boolean {
  return true;
}

/**
 * Faut-il mettre en avant le passage à Voyageur plutôt que le portefeuille ?
 *
 * Un membre qui n'a jamais rien transporté a cinq totaux à zéro et aucune
 * ligne : *un écran qui répond cinq fois « rien » à quelqu'un qui n'a rien
 * demandé n'est pas un bilan, c'est un reproche.* On lui montre alors ce qu'il
 * peut faire — et c'est exactement ce que le site fait dans le même cas
 * (`onBecomeCarrierAction`).
 */
export function inviterADevenirVoyageur(bilan: {
  readonly items: readonly unknown[];
  readonly sentCents: number;
  readonly upcomingCents: number;
  readonly pendingCents: number;
  readonly blockedCents: number;
}): boolean {
  return (
    bilan.items.length === 0 &&
    bilan.sentCents === 0 &&
    bilan.upcomingCents === 0 &&
    bilan.pendingCents === 0 &&
    bilan.blockedCents === 0
  );
}

/**
 * Le montant à écrire pour une ligne : `null` devient `null`, pas zéro.
 *
 * **Un montant absent n'est pas un montant nul**, et c'est le piège Prisma+Mongo
 * de ce dépôt transposé à l'affichage : un versement dont le montant n'est pas
 * encore arrêté (`amountCents: null`) écrirait « 0,00 € », ce qui est une
 * information FAUSSE — le membre lirait qu'il ne touchera rien.
 */
export function montantLisible(cents: number | null): number | null {
  return typeof cents === 'number' && Number.isFinite(cents) ? cents : null;
}

/**
 * La clé i18n de l'état d'une ligne. **Une clé CALCULÉE, donc une fiche**
 * (leçon D83 : ni `tsc`, ni le contrôle i18n de la CI, ni le harnais ne voient
 * une clé construite à l'exécution — et une clé absente fait lire le CHEMIN de
 * la clé au membre).
 */
export function cleDeLEtat(role: RoleDuBilan, etat: string): string {
  return `${role}.etats.${etat}`;
}

/** Tous les états que le serveur peut servir, pour que la fiche les éprouve. */
export const ETATS_DE_VERSEMENT = [
  'UPCOMING',
  'PENDING',
  'BLOCKED',
  'FROZEN',
  'SENT',
  'HELD',
  'REVERSED',
] as const;

export const ETATS_DE_PAIEMENT = [
  'AUTHORIZED',
  'HELD',
  'RELEASED',
  'RELEASED_NO_CHARGE',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
] as const;
