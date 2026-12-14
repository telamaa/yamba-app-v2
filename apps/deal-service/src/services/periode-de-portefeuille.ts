/**
 * periode-de-portefeuille.ts — borner le portefeuille à un mois ou une année (R42 / D328)
 * ========================================================================================
 * **Le filtre se pose sur la date que le membre VOIT.** `toPayoutItem` pose déjà
 * une `date` par ligne, **choisie selon l'état** : `UPCOMING` → `payoutDueAt`,
 * `SENT` → `payoutSentAt`, `FROZEN` → `updatedAt`, `HELD` →
 * `refundedAt ?? updatedAt`. *Un filtre qui filtre sur une autre date que celle
 * affichée est invérifiable par celui qui le lit* : il compte des lignes qu'il
 * ne voit pas, ou en oublie qu'il voit.
 *
 * Le produit n'avait donc **aucune nouvelle décision de date** à prendre — et
 * `sentThisMonthCents` filtrait déjà sur cette même date depuis A83.
 *
 * ── POURQUOI UN PRÉFIXE, ET PAS DEUX BORNES ────────────────────────────────
 * `item.date` est un instant **UTC en ISO** (`2026-07-03T14:00:00.000Z`). « Être
 * dans juillet 2026 » est donc exactement `startsWith("2026-07-")`. Pas de
 * `new Date`, pas d'arithmétique de mois, **pas de bug de fuseau** — et c'est le
 * même UTC que le `sameMonthUtc` déjà en place.
 *
 * ── CE QUE CE MODULE NE FAIT PAS ───────────────────────────────────────────
 * Il ne **valide** pas la période : c'est `WalletQuerySchema` qui refuse une
 * valeur illisible, au contrat, avec son code. *L'ignorer afficherait un total
 * pour une période que le membre n'a pas demandée, sur l'écran de l'argent.*
 */

/** Le mois d'une ligne, au format du sélecteur. `null` si la ligne n'a pas de date. */
export function moisDeLaLigne(date: string | null | undefined): string | null {
  return typeof date === "string" && date.length >= 7 ? date.slice(0, 7) : null;
}

/**
 * `true` si la ligne tombe dans la période. Le tiret final est ce qui empêche
 * `2026` de ramasser une hypothétique année `20261` : on compare un préfixe de
 * SEGMENT, jamais un préfixe de texte.
 */
export function dansLaPeriode(date: string | null | undefined, periode: string): boolean {
  return typeof date === "string" && date.startsWith(`${periode}-`);
}

/**
 * Les mois qui contiennent au moins une ligne, **du plus récent au plus ancien**.
 *
 * Calculés sur la projection **non filtrée** : le sélecteur ne propose donc que
 * des périodes qui ont quelque chose à montrer, et *une liste vide devient
 * impossible* — ce qui supprime le piège nommé dans la demande, une liste vide
 * se lisant « tu n'as rien gagné ». A205 appliqué à un filtre : *une porte qui
 * ne mène nulle part n'est pas une porte.*
 *
 * Seuls les MOIS sont renvoyés : une année se déduit d'un mois (son préfixe),
 * l'inverse est faux. *On sert la granularité la plus fine, jamais les deux.*
 */
export function periodesDisponibles(lignes: { date: string | null }[]): string[] {
  const mois = new Set<string>();
  for (const ligne of lignes) {
    const m = moisDeLaLigne(ligne.date);
    if (m !== null) mois.add(m);
  }
  return [...mois].sort().reverse();
}

/** Garde les lignes de la période, ou toutes quand aucune n'est demandée. */
export function bornerALaPeriode<T extends { date: string | null }>(
  lignes: T[],
  periode: string | null | undefined
): T[] {
  if (!periode) return lignes;
  return lignes.filter((l) => dansLaPeriode(l.date, periode));
}
