/**
 * ordre.ts — dans quel ordre le membre voit ce qui l'attend (D195)
 * =================================================================
 * **CE QUI NE DOIT PAS DIVERGER N'EST PAS LA PROJECTION, C'EST LE CLASSEMENT.**
 *
 * Les deux fronts projettent différemment — 323 lignes côté téléphone, des
 * adaptateurs côté site — et ils ont raison : ils servent deux rendus. Mais le
 * membre regarde les DEUX, et *une projection peut différer d'un front à
 * l'autre ; un classement non* (D180).
 *
 * ── CE QUE CE MODULE REMPLACE, ET POURQUOI ──────────────────────────────────
 * Le site ordonnait par une ÉCHELLE NUMÉROTÉE :
 *
 *     { RESPOND: 0, PICKUP: 1, DELIVER: 1, RATE: 3 }
 *     + { code à transmettre: 1, vérification J+4: 1, non noté: 3 }
 *
 * **Le rang 1 portait quatre choses différentes**, et le rang 2 n'existait pas.
 * Ce que le téléphone range 2ᵉ, 3ᵉ et 4ᵉ — avec une raison écrite pour chacun —
 * y était indistinct, et leur ordre relatif tombait sur l'échéance, ou sur
 * l'ordre du tableau quand aucune n'en avait.
 *
 * *Une échelle à trous n'est pas un classement, c'est un classement abandonné en
 * route.* D'où une LISTE NOMMÉE : on la lit, on l'étend en insérant un mot, et
 * aucune valeur n'est à inventer. *Un rang qui ne se nomme pas finit par se
 * partager.*
 *
 * ── PUR, ZÉRO IMPORT ────────────────────────────────────────────────────────
 * Quatre harnais doivent le charger : les deux fronts (`testEnvironment: node`,
 * A223/A224), le `tsconfig` de Metro, et celui du site.
 */

/** Ce qu'il y a à faire. Les deux fronts emploient ces mots-là. */
export type TypeDeChose =
  | 'repondre'
  | 'prendre'
  | 'remettre'
  | 'transmettre'
  | 'confirmer'
  | 'noter';

/**
 * L'ordre de traitement, et sa raison — reprise de `carrefour.ts` (D114), qui
 * l'avait pesée la première :
 *
 *   ① RÉPONDRE — le seul où quelqu'un d'AUTRE perd quelque chose si l'on
 *     tarde : la demande meurt en 24 h et l'Expéditeur perd son colis ;
 *   ② PRENDRE EN CHARGE — quelqu'un attend DEBOUT avec un colis, et le trajet
 *     part : le seul geste de la liste qui ait un rendez-vous. Il passe donc
 *     devant tout ce qui peut se faire assis ;
 *   ③ REMETTRE — quelqu'un attend le colis, et rien n'avance avant ce geste :
 *     après PRENDRE (on ne remet pas ce qu'on n'a pas pris) et avant CONFIRMER
 *     (qui, lui, se débloque seul) ;
 *   ④ TRANSMETTRE LE CODE — même famille que REMETTRE : rien n'avance tant que
 *     le destinataire n'a pas le code, et personne ne peut le donner à la place
 *     de l'Expéditeur. Il passe APRÈS remettre, qui a un rendez-vous, et AVANT
 *     confirmer, qui se débloque seul. **Seul le site le produit aujourd'hui**
 *     (voir le recensement de la fiche) : le type vit ici pour qu'il ait un
 *     rang nommé plutôt qu'un rang partagé ;
 *   ⑤ CONFIRMER — l'argent du Voyageur est bloqué tant qu'on ne confirme pas ;
 *     cela se débloque tout seul, mais plus tard ;
 *   ⑥ NOTER — personne n'attend après : c'est une dette de politesse.
 */
export const ORDRE: readonly TypeDeChose[] = [
  'repondre',
  'prendre',
  'remettre',
  'transmettre',
  'confirmer',
  'noter',
] as const;

/** Le rang d'un type. Un type inconnu passe en dernier plutôt que dans le vide. */
export function rangDuType(type: TypeDeChose): number {
  const rang = ORDRE.indexOf(type);
  return rang === -1 ? ORDRE.length : rang;
}

/**
 * Ce qu'il faut savoir d'une chose pour la classer — et rien de plus.
 *
 * Trois champs, comme `DemandeClassable` (D180 1B) : *ce qu'on partage se
 * mesure à ce qu'on EXIGE de l'appelant.* Réclamer les soixante-seize champs
 * du modèle du téléphone, ce serait refuser le partage.
 */
export type ChoseClassable = {
  readonly type: TypeDeChose;
  /** L'instant où ça devient trop tard, en ISO. `null` quand on ne sait pas. */
  readonly echeance: string | null;
};

/** L'instant d'une échéance, ou `null` si elle est absente ou illisible. */
function instant(iso: string | null): number | null {
  if (iso === null) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : t;
}

/**
 * Compare deux choses : par TYPE d'abord, par échéance ensuite.
 *
 * Une chose sans échéance passe après celles qui en ont, **à type égal** — mais
 * jamais après un type moins pressant : un colis à confirmer sans date reste
 * devant une note à donner, parce que l'argent de quelqu'un dort.
 *
 * *Une échéance illisible est traitée comme absente* — donc placée en dernier
 * de son rang plutôt qu'au hasard (le défaut `formatExpiresIn` d'A224 lot 3 :
 * toute comparaison avec `NaN` est fausse).
 */
export function comparerLesChoses(a: ChoseClassable, b: ChoseClassable): number {
  const parType = rangDuType(a.type) - rangDuType(b.type);
  if (parType !== 0) return parType;

  const ta = instant(a.echeance);
  const tb = instant(b.echeance);
  if (ta === null) return tb === null ? 0 : 1;
  if (tb === null) return -1;
  return ta - tb;
}

/** Trie sans muter l'entrée — l'appelant peut être un cache partagé (D180 1C). */
export function classerLesChoses<T extends ChoseClassable>(choses: readonly T[]): T[] {
  return [...choses].sort(comparerLesChoses);
}
