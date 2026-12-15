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
import type { NomDIcone } from '@/lib/icones';

export type TotalAMontrer = {
  readonly cle: string;
  readonly champ: string;
  /** Mis en avant : un seul par rôle, celui qui répond à la question. */
  readonly principal?: boolean;
  /**
   * **D205 — L'ICÔNE DIT L'ÉTAT DE CET ARGENT, et elle vit ICI.**
   *
   * L'écran écrivait `total.principal === true ? 'portefeuille' : 'etoile'` :
   * **six rangées sur huit** recevaient donc une **étoile**, pour « En cours
   * de versement », « Bloqué », « Versé ce mois-ci », « Versé en tout »,
   * « Dépensé » et « Remboursé ». Une étoile ne dit rien d'un versement — elle
   * dit « favori », et c'est ce qu'un membre y lit.
   *
   * *Une icône est nommée par ce qu'elle VEUT DIRE* (D143) ; celle-ci n'était
   * choisie par rien, sinon par le fait de n'être pas la principale.
   *
   * Et elle descend à côté du total qu'elle décrit, parce qu'*une icône
   * décidée dans l'écran est une icône que la fiche ne peut pas lire* — le
   * module est pur, le harnais d'A223 le charge.
   */
  readonly icone: NomDIcone;
  /**
   * **D210 — À QUEL GROUPE CE TOTAL APPARTIENT, et pourquoi ça n'est pas un
   * détail de mise en page.**
   *
   * Les cinq totaux du Voyageur étaient coiffés d'un seul titre : « Ce que tu
   * vas **recevoir** » — un futur — au-dessus de « Versé ce mois-ci » et
   * « Versé en tout », qui sont du passé. Côté Expéditeur, l'inverse : « Ce
   * que tu **as payé** » au-dessus de « Bloqué jusqu'à la livraison », qui
   * n'est payé à personne.
   *
   * *Un titre de groupe est une promesse sur chacune de ses lignes.* Et il
   * n'existait **aucun** titre vrai pour ces cinq lignes ensemble, parce
   * qu'elles ne forment pas un groupe : renommer aurait déplacé le mensonge.
   * **Quand aucun libellé n'est juste, ce n'est pas le libellé qu'il faut
   * changer.**
   */
  readonly groupe: GroupeDeTotaux;
};

/** Les deux temps d'un bilan, et ils valent pour les DEUX rôles. */
export const GROUPES_DE_TOTAUX = ['attente', 'histoire'] as const;
export type GroupeDeTotaux = (typeof GROUPES_DE_TOTAUX)[number];

export const TOTAUX_DU_VOYAGEUR: readonly TotalAMontrer[] = [
  // Ce qui n'est pas encore parti : une attente, donc une horloge.
  { cle: 'voyageur.aVenir', champ: 'upcomingCents', principal: true, icone: 'horloge', groupe: 'attente' },
  // En route vers la banque : le virement est lancé.
  { cle: 'voyageur.enAttente', champ: 'pendingCents', icone: 'banque', groupe: 'attente' },
  // Retenu — un litige, une vérification : c'est un verrou, pas un retard.
  { cle: 'voyageur.bloque', champ: 'blockedCents', icone: 'cadenas', groupe: 'attente' },
  // Ce mois-ci : une période, donc un calendrier.
  { cle: 'voyageur.verseCeMois', champ: 'sentThisMonthCents', icone: 'calendrier', groupe: 'histoire' },
  // Depuis toujours : c'est fait, et ça ne bougera plus.
  { cle: 'voyageur.verseEnTout', champ: 'sentCents', icone: 'coche-cercle', groupe: 'histoire' },
];

export const TOTAUX_DE_L_EXPEDITEUR: readonly TotalAMontrer[] = [
  // Bloqué jusqu'à la livraison : le même verrou, vu de l'autre côté.
  { cle: 'expediteur.bloque', champ: 'heldCents', principal: true, icone: 'cadenas', groupe: 'attente' },
  // Ce qui est parti du moyen de paiement.
  { cle: 'expediteur.depense', champ: 'spentCents', icone: 'carte-bancaire', groupe: 'histoire' },
  // Ce qui est revenu : le chemin inverse.
  { cle: 'expediteur.rembourse', champ: 'refundedCents', icone: 'rafraichir', groupe: 'histoire' },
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
    attenteTitre: 'voyageur.attenteTitre',
    attenteAide: 'voyageur.attenteAide',
    histoireTitre: 'voyageur.histoireTitre',
    histoireAide: 'voyageur.histoireAide',
    lignesTitre: 'voyageur.lignesTitre',
    aucuneLigne: 'voyageur.aucuneLigne',
  },
  expediteur: {
    attenteTitre: 'expediteur.attenteTitre',
    attenteAide: 'expediteur.attenteAide',
    histoireTitre: 'expediteur.histoireTitre',
    histoireAide: 'expediteur.histoireAide',
    lignesTitre: 'expediteur.lignesTitre',
    aucuneLigne: 'expediteur.aucuneLigne',
  },
} as const;

export function totauxDuRole(role: RoleDuBilan): readonly TotalAMontrer[] {
  return role === 'voyageur' ? TOTAUX_DU_VOYAGEUR : TOTAUX_DE_L_EXPEDITEUR;
}

/**
 * Les totaux d'un rôle, dans un groupe, **sans changer leur ordre** — l'ordre
 * est un arbitrage de produit (voir l'en-tête de `TotalAMontrer`), et un
 * regroupement qui trierait le ferait sauter.
 */
export function totauxDuGroupe(
  role: RoleDuBilan,
  groupe: GroupeDeTotaux
): readonly TotalAMontrer[] {
  return totauxDuRole(role).filter((total) => total.groupe === groupe);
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
 * **`null` N'EST PAS ZÉRO — et `?? 0` effaçait la différence.** (R43.2, D328)
 *
 * Mesuré à l'écran sur un iPhone réel : « **Versé ce mois-ci — 0,00 €** »
 * s'affichait alors que « sept. 2026 » était choisi. D328 (1D) dit pourtant
 * l'inverse : `sentThisMonthCents` devient **`null`** dans une période, parce
 * que « ce mois » à l'intérieur de « juillet 2026 » est soit redondant soit
 * contradictoire — et la carte doit **disparaître**.
 *
 * Le site le faisait, le téléphone non : il lisait
 * `(role as Record<string, number>)[champ] ?? 0`, et ce repli **transformait le
 * « je ne dis rien » du serveur en « zéro euro »**. *Un repli qui remplace une
 * absence par une valeur est un mensonge poli* — et c'était sur l'écran de
 * l'argent.
 *
 * ── LES DEUX ZÉROS, ET POURQUOI ILS NE SE RESSEMBLENT PAS ──────────────────
 * `montrerUnZero()` juste au-dessus dit qu'un total à **zéro** se montre : « rien
 * ne m'attend » **répond** à la question. Mais `null` ne répond pas — **il dit
 * qu'il n'y a pas de question.** C'est le piège `null` / absent que ce dépôt a
 * déjà payé six fois côté Prisma, transposé à un affichage.
 *
 * Rend donc `null` pour une absence (nul, indéfini, non numérique — y compris
 * un champ qu'un serveur plus ancien n'enverrait pas), et le nombre sinon,
 * **zéro compris**.
 */
export function montantDuTotal(source: unknown, champ: string): number | null {
  if (source === null || typeof source !== 'object') return null;
  const brut = (source as Record<string, unknown>)[champ];
  // La VALIDATION reste chez `montantLisible` : ce module n'a qu'une règle sur
  // ce qu'est un montant lisible, et elle n'a qu'un domicile (D110). Ici on ne
  // fait que l'EXTRACTION.
  return montantLisible(typeof brut === 'number' ? brut : null);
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
