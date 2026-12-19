/**
 * lignes-de-versement.ts — QUI EST ACTIF, QUI EST DE L'HISTOIRE (R77).
 * =====================================================================
 * **Pur, zéro import.** La refonte demande deux listes là où le contrat en sert
 * une : le **suivi** (ce qui bouge encore) et l'**historique** (ce qui est
 * joué), groupé par mois.
 *
 * ── LE PARTAGE SE FAIT PAR L'ÉTAT, ET IL EST FERMÉ ─────────────────────────
 * Les sept états du contrat (A83) se répartissent sans reste :
 *
 *     ACTIFS      UPCOMING · PENDING · BLOCKED · FROZEN
 *     HISTOIRE    SENT · REVERSED
 *     À PART      HELD — une retenue en médiation, SANS montant décidé
 *
 * ⛔ **`HELD` n'est ni l'un ni l'autre, et le ranger de force serait mentir.**
 * Son `amountCents` est `null` par contrat : *rien n'est encore décidé.* Le
 * mettre dans « à recevoir » promettrait un montant qui n'existe pas ; le mettre
 * dans l'historique le dirait joué. Il a donc sa propre liste, et l'écran la
 * nomme — *un cas qui n'entre dans aucune case n'est pas un détail, c'est le cas
 * qu'il faut nommer.*
 */

export const ETATS_ACTIFS = ['UPCOMING', 'PENDING', 'BLOCKED', 'FROZEN'] as const;
export const ETATS_DE_LHISTOIRE = ['SENT', 'REVERSED'] as const;
export const ETATS_EN_MEDIATION = ['HELD'] as const;

export type EtatDeVersement =
  | (typeof ETATS_ACTIFS)[number]
  | (typeof ETATS_DE_LHISTOIRE)[number]
  | (typeof ETATS_EN_MEDIATION)[number];

export type LigneDeVersement = {
  bookingId: string;
  state: EtatDeVersement;
  amountCents: number | null;
  currencyCode: string;
  /** ISO, ou `null`. Le SENS de cette date dépend de l'état (voir `etapes-du-virement`). */
  date: string | null;
  counterpartFirstName?: string | null;
  /**
   * ⛔ **R77.33 — SERVI DEPUIS TOUJOURS, DÉCLARÉ PAR PERSONNE.**
   *
   * `toPayoutItem` sert `corridor: { originCity, destinationCity }` à chaque
   * ligne ; aucun des deux fronts ne le déclarait, donc aucun ne pouvait
   * l'afficher. *Un fait servi, parsé et jamais rendu est un fait que personne
   * n'a* — **cinquième occurrence de ce défaut sur cet écran** (après
   * `skipped`, `bank`, `lastPayoutAt` et le rythme des virements).
   *
   * Il nomme ce qu'un virement EST : une livraison d'une ville à une autre.
   * Sans lui, deux virements en cours s'affichaient sous le même titre.
   */
  corridor?: { originCity: string; destinationCity: string } | null;
  kind?: 'DELIVERY' | 'LATE_CANCELLATION';
};

export type GroupeMensuel = {
  /** `2026-12` — la clé de tri ET l'entrée du dictionnaire de libellés. */
  mois: string;
  lignes: LigneDeVersement[];
  /** Σ des montants connus du mois. Les `null` ne comptent pas pour zéro : ils ne comptent pas. */
  totalCents: number;
};

const dans = (liste: readonly string[], e: string) => liste.includes(e);

/** L'horodatage comparable d'une ligne, ou `null` si elle n'en porte pas. */
function instant(ligne: LigneDeVersement): number | null {
  if (ligne.date === null) return null;
  const t = Date.parse(ligne.date);
  return Number.isFinite(t) ? t : null;
}

/**
 * Trie du plus récent au plus ancien. **Les lignes sans date ferment la
 * marche** plutôt que d'être jetées : *une ligne qu'on ne sait pas dater reste
 * de l'argent, et la faire disparaître d'un écran d'argent est pire que de mal
 * la ranger.*
 */
export function duPlusRecent(lignes: readonly LigneDeVersement[]): LigneDeVersement[] {
  return [...lignes].sort((a, b) => {
    const ta = instant(a);
    const tb = instant(b);
    if (ta === null && tb === null) return 0;
    if (ta === null) return 1;
    if (tb === null) return -1;
    return tb - ta;
  });
}

export function versementsActifs(lignes: readonly LigneDeVersement[]): LigneDeVersement[] {
  return duPlusRecent(lignes.filter((l) => dans(ETATS_ACTIFS, l.state)));
}

export function versementsEnMediation(lignes: readonly LigneDeVersement[]): LigneDeVersement[] {
  return duPlusRecent(lignes.filter((l) => dans(ETATS_EN_MEDIATION, l.state)));
}

/** Le mois civil **UTC** d'une date ISO — `2026-12`, ou `null`. */
export function moisDe(dateIso: string | null): string | null {
  if (dateIso === null) return null;
  const d = new Date(dateIso);
  const t = d.getTime();
  if (!Number.isFinite(t)) return null;
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * L'historique, groupé par mois civil, du plus récent au plus ancien.
 *
 * ⚠️ **UTC, et c'est un choix écrit.** Un groupement sur l'heure locale ferait
 * basculer de mois un virement du 1ᵉʳ à 00h30 selon le fuseau du lecteur — donc
 * deux appareils du même membre montreraient deux historiques. *Une frontière de
 * mois non écrite se décide trois fois différemment* (même leçon que la
 * frontière de semaine de `paliers-du-jour`).
 */
export function historiqueParMois(lignes: readonly LigneDeVersement[]): GroupeMensuel[] {
  const retenues = duPlusRecent(lignes.filter((l) => dans(ETATS_DE_LHISTOIRE, l.state)));
  const parMois = new Map<string, LigneDeVersement[]>();
  const sansDate: LigneDeVersement[] = [];

  for (const ligne of retenues) {
    const mois = moisDe(ligne.date);
    if (mois === null) { sansDate.push(ligne); continue; }
    parMois.set(mois, [...(parMois.get(mois) ?? []), ligne]);
  }

  const groupes: GroupeMensuel[] = [...parMois.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
    .map(([mois, lignesDuMois]) => ({
      mois,
      lignes: lignesDuMois,
      totalCents: lignesDuMois.reduce((s, l) => s + (typeof l.amountCents === 'number' ? l.amountCents : 0), 0),
    }));

  // Les lignes sans date forment un groupe à part, nommé par l'écran.
  if (sansDate.length > 0) {
    groupes.push({
      mois: '',
      lignes: sansDate,
      totalCents: sansDate.reduce((s, l) => s + (typeof l.amountCents === 'number' ? l.amountCents : 0), 0),
    });
  }
  return groupes;
}

/**
 * Le résumé que l'en-tête de l'accordéon « Historique » doit montrer **fermé** :
 * le dernier virement joué. `null` quand il n'y en a aucun.
 *
 * *La spécification l'exige : les montants et statuts importants restent
 * visibles accordéon fermé.*
 */
export function dernierVirementJoue(lignes: readonly LigneDeVersement[]): LigneDeVersement | null {
  const [premier] = duPlusRecent(lignes.filter((l) => dans(ETATS_DE_LHISTOIRE, l.state)));
  return premier ?? null;
}
