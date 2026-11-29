/**
 * ton-du-statut.ts — la couleur d'un état, et elle est la MÊME que sur le site (D133)
 * ====================================================================================
 * Les deux listes du téléphone peignaient tous leurs statuts avec la même
 * encre : « En route » et « Terminé » se lisaient à l'identique, donc il
 * fallait LIRE le mot pour savoir où l'on en était, sur un écran qu'on
 * parcourt du pouce.
 *
 * LE DÉPÔT AVAIT DÉJÀ LA RÈGLE, du côté du site : `getShipmentPresentation`
 * (écrite avec la spec fonctionnelle §2) donne un ton à chacun des neuf
 * statuts d'envoi, et `STATUS_CONFIG` fait de même pour les six statuts de
 * trajet. Ce module la MIROITE — les tons, jamais les classes CSS. Deux
 * produits qui colorient le même statut différemment sont pires qu'un produit
 * qui ne le colorie pas, et une fiche compare les deux tables.
 *
 * LA COULEUR N'EST QU'UNE ACCÉLÉRATION : le MOT reste affiché. WCAG 1.4.1 —
 * une information ne se porte jamais par la seule couleur.
 *
 * ZÉRO IMPORT (A223) : le harnais doit pouvoir lire ces valeurs.
 */

/** Les cinq tons du produit, nommés par ce qu'ils DISENT, pas par leur teinte. */
export type TonDeStatut =
  /** Rien à faire, rien à attendre : brouillon, expiré, refusé. */
  | 'neutre'
  /** En cours, le produit travaille : accepté, pris en charge, en ligne. */
  | 'encours'
  /** Le membre doit agir : à confirmer, à noter, en pause. */
  | 'attention'
  /** C'est fait, et c'est bien fait. */
  | 'fait'
  /** Quelque chose s'est mal passé : litige, annulation. */
  | 'alerte';

export type HabillageDuTon = { fond: string; encre: string };

/**
 * Les valeurs, claires et sombres. Ce sont celles du site, résolues depuis ses
 * jetons Tailwind (`bg-teal-50 text-teal-800`, et leurs variantes sombres en
 * `/30`) : le fond sombre garde son alpha, parce qu'un aplat opaque sur une
 * carte sombre se lit comme une vignette collée.
 */
export const TONS: Record<TonDeStatut, { clair: HabillageDuTon; sombre: HabillageDuTon }> = {
  neutre: {
    clair: { fond: '#F1F5F9', encre: '#64748B' },
    sombre: { fond: 'rgba(30,41,59,0.55)', encre: '#94A3B8' },
  },
  encours: {
    clair: { fond: '#F0FDFA', encre: '#115E59' },
    sombre: { fond: 'rgba(19,78,74,0.30)', encre: '#5EEAD4' },
  },
  attention: {
    clair: { fond: '#FFFBEB', encre: '#92400E' },
    sombre: { fond: 'rgba(120,53,15,0.30)', encre: '#FCD34D' },
  },
  fait: {
    clair: { fond: '#ECFDF5', encre: '#065F46' },
    sombre: { fond: 'rgba(6,78,59,0.30)', encre: '#6EE7B7' },
  },
  alerte: {
    clair: { fond: '#FEF2F2', encre: '#B91C1C' },
    sombre: { fond: 'rgba(127,29,29,0.30)', encre: '#FCA5A5' },
  },
};

export function habillageDuTon(ton: TonDeStatut, sombre: boolean): HabillageDuTon {
  return sombre ? TONS[ton].sombre : TONS[ton].clair;
}

/**
 * ENVOIS — miroir de `getShipmentPresentation` (site).
 *
 * `PICKED_UP` et `COMPLETED` y dépendent d'une donnée de plus (le suivi a-t-il
 * commencé ? l'envoi est-il noté ?) : le téléphone ne les connaît pas dans sa
 * liste, et prend donc le ton du cas le plus COURANT — celui qui ne réclame
 * rien. Mieux vaut une pastille calme sur un envoi qui demande une action
 * (l'action, elle, a son bouton) qu'une pastille d'alerte sur un envoi serein.
 */
export const TON_DE_L_ENVOI: Record<string, TonDeStatut> = {
  PENDING: 'neutre',
  ACCEPTED: 'encours',
  PICKED_UP: 'encours',
  DELIVERED: 'attention',
  COMPLETED: 'fait',
  DECLINED: 'neutre',
  EXPIRED: 'neutre',
  // NEUTRE et non alerte : le site l'a tranché ainsi avec la spec, et il a
  // raison — une annulation est une fin sans histoire, souvent décidée par le
  // membre lui-même. Le rouge alarmerait sur un geste volontaire. Premier jet
  // de ce lot écrit « alerte » ; la fiche de parité l'a attrapé le jour même.
  CANCELLED: 'neutre',
  DISPUTED: 'alerte',
};

/** TRAJETS — miroir de `STATUS_CONFIG` (site). */
export const TON_DU_TRAJET: Record<string, TonDeStatut> = {
  DRAFT: 'neutre',
  PUBLISHED: 'fait',
  PAUSED: 'attention',
  COMPLETED: 'encours',
  CANCELLED: 'alerte',
  ARCHIVED: 'neutre',
};

/** Le ton d'un statut inconnu est neutre : jamais une alerte par défaut. */
export function tonDeLEnvoi(statut: string): TonDeStatut {
  return TON_DE_L_ENVOI[statut] ?? 'neutre';
}

export function tonDuTrajet(statut: string): TonDeStatut {
  return TON_DU_TRAJET[statut] ?? 'neutre';
}
