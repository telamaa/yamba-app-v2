/**
 * synthese-des-versements.ts — LES QUATRE MONTANTS DE L'ÉCRAN (R77).
 * ===================================================================
 * **Pur, zéro import.** Éprouvé par le harnais (`testEnvironment: node`, A223) :
 * *une règle qu'on veut tester SORT de l'écran.*
 *
 * ── CE QUE LA MAQUETTE DEMANDE, ET CE QUE LE CONTRAT SERT ──────────────────
 * La refonte veut quatre chiffres : **À recevoir**, **En cours**, **À venir**,
 * **Reçus ce mois**. `GET /me/wallet` (A83) sert exactement de quoi les bâtir —
 * et c'est ce qui rend cet écran possible sans une ligne de serveur en plus.
 *
 * ⛔ **MAIS « À recevoir » NE S'ADDITIONNE PAS N'IMPORTE COMMENT**, et la
 * spécification le dit : *« Ne pas compter deux fois une même somme. »* Le
 * contrat déclare :
 *
 *     upcomingCents = Σ UPCOMING
 *     pendingCents  = Σ PENDING + BLOCKED + FROZEN
 *     blockedCents  = Σ BLOCKED                      ← SOUS-ENSEMBLE de pending
 *
 * `blocked` est **déjà dans** `pending`. L'ajouter aux deux autres compterait
 * une partie de l'argent **deux fois**. D'où un total à DEUX termes, et une
 * fiche qui l'épingle : *un total faux sur un écran d'argent n'est pas une
 * imprécision, c'est une promesse.*
 */

/** Ce que le portefeuille sert au Voyageur, réduit à ce dont la synthèse a besoin. */
export type ChiffresDuPortefeuille = {
  upcomingCents: number;
  pendingCents: number;
  blockedCents: number;
  /** `null` dès qu'une période est filtrée (D328) — pas zéro, **absent**. */
  sentThisMonthCents: number | null;
  currencyCode: string;
};

export type Synthese = {
  /** `upcoming + pending`, jamais `+ blocked` : il est DÉJÀ dans `pending`. */
  aRecevoirCents: number;
  enCoursCents: number;
  aVenirCents: number;
  /**
   * `null` = **non disponible** (une période est filtrée), à distinguer de `0`
   * qui veut dire « rien reçu ». *La spécification l'exige, et c'est la
   * différence entre « on ne sait pas » et « rien » — le piège que ce dépôt a
   * payé six fois sur Prisma.*
   */
  recusCeMoisCents: number | null;
  /** La part de « En cours » qui attend un geste du Voyageur (compte Stripe). */
  bloquesCents: number;
  /** `true` quand quelque chose attend un geste : pilote la bannière d'action. */
  demandeUnGeste: boolean;
  devise: string;
};

/** Un entier de centimes, ou zéro — jamais `NaN`, jamais une fraction. */
function centimes(valeur: unknown): number {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? Math.trunc(valeur) : 0;
}

export function synthetiser(chiffres: ChiffresDuPortefeuille): Synthese {
  const aVenir = centimes(chiffres.upcomingCents);
  const enCours = centimes(chiffres.pendingCents);
  const bloques = centimes(chiffres.blockedCents);

  return {
    // ⛔ DEUX termes. `bloques` est un sous-ensemble de `enCours` (contrat A83).
    aRecevoirCents: aVenir + enCours,
    enCoursCents: enCours,
    aVenirCents: aVenir,
    recusCeMoisCents:
      typeof chiffres.sentThisMonthCents === 'number' && Number.isFinite(chiffres.sentThisMonthCents)
        ? Math.trunc(chiffres.sentThisMonthCents)
        : null,
    bloquesCents: bloques,
    demandeUnGeste: bloques > 0,
    devise: typeof chiffres.currencyCode === 'string' && chiffres.currencyCode.length > 0
      ? chiffres.currencyCode
      : 'EUR',
  };
}

/**
 * Une synthèse est-elle **vide**, c'est-à-dire sans rien à recevoir ?
 *
 * ⚠️ **Vide n'est pas une erreur** (critère d'acceptation de la spécification) :
 * l'écran dit « aucun virement pour l'instant », jamais « indisponible ».
 */
export function laSyntheseEstVide(s: Synthese): boolean {
  return s.aRecevoirCents === 0 && (s.recusCeMoisCents ?? 0) === 0;
}
