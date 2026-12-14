/**
 * webhook-deja-vu.ts — un événement Stripe n'est traité qu'une fois (R41.13 ①).
 * ============================================================================
 * **Stripe redélivre « au moins une fois »** : c'est son contrat, pas une panne.
 * Le même événement revient avec **le même `event.id`** — que le contrôleur
 * journalisait depuis toujours **sans jamais s'en servir**.
 *
 * ── LE MOTIF EST CELUI DU DÉPÔT, PAS UN NOUVEAU ────────────────────────────
 * `ConsumedEvent` fait exactement cela pour les événements d'outbox, en
 * *claim-first*, et son commentaire décrit la séquence. *Un motif employé à un
 * endroit et oublié chez le voisin* est le défaut que ce lot corrige :
 * l'inventer une seconde fois serait le commettre.
 *
 * ── POURQUOI PAS « INSÉRER APRÈS LE SUCCÈS » ───────────────────────────────
 * Ce serait plus simple, et faux dans le cas qui compte : deux livraisons
 * simultanées passeraient toutes deux le contrôle avant qu'aucune n'ait écrit.
 * **C'est la base qui arbitre**, par son index unique — *l'unicité se demande à
 * la base, qui sait sérialiser ; pas à notre code, qui ne sait pas.*
 *
 * ── POURQUOI PAS « INSÉRER AVANT, ET NE JAMAIS RETRAITER » ─────────────────
 * Parce qu'un traitement peut **échouer**. Marquer l'événement vu avant de
 * réussir le rendrait **définitivement perdu** : Stripe réessaierait, on
 * sauterait, et personne n'apprendrait jamais le fait. D'où les trois états —
 * `PENDING` et `FAILED` autorisent le retraitement, `PROCESSED` seul fait
 * sauter. *Un verrou qui ne sait pas se relâcher est une perte de données.*
 *
 * C'est sûr **parce que les traitements sont idempotents** : clés stables sur
 * `capture`, `cancel`, `refund` et `transfer` (R41.13 ⑤), gardes d'état sur les
 * transitions, et verrou de notification par `event.id` (R41.13 ②).
 */

/** Ce que la base rend quand on réclame un événement. */
export type Reclamation =
  | { deja: false }
  | { deja: true; statut: "PROCESSED" }
  | { deja: true; statut: "PENDING" | "FAILED" };

/** P2002 = violation d'unicité. On le reconnaît par son CODE, jamais par son
 *  message : *on vise un usage, jamais une orthographe.* */
export function estUnDoublon(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

/**
 * **CE QU'IL FAUT FAIRE D'UNE RÉCLAMATION — la règle, pure et testable.**
 *
 * Elle est séparée de la base à dessein : *une règle qu'on veut tester sort de
 * l'infrastructure* (frontière A223/A224). Le service, lui, ne fait que lire et
 * écrire.
 */
export function faut_il_traiter(reclamation: Reclamation): boolean {
  if (!reclamation.deja) return true;
  // PROCESSED : déjà fait, et bien fait. PENDING/FAILED : on repasse, les
  // traitements étant idempotents — mieux vaut refaire que perdre.
  return reclamation.statut !== "PROCESSED";
}

/** Le libellé de journal, pour qu'une redélivrance se LISE dans les logs. */
export function motifDuSaut(reclamation: Reclamation): string | null {
  if (!reclamation.deja) return null;
  return reclamation.statut === "PROCESSED" ? "already-processed" : null;
}
