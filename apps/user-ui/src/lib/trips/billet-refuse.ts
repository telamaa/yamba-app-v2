/**
 * billet-refuse.ts — quelle phrase pour quel refus (D129).
 * =========================================================
 * Le serveur sert un CODE (`ticketRejectionReason`, dérivé de la synthèse des
 * billets du trajet) ; l'écran doit une PHRASE, dans la langue du lecteur.
 * La correspondance est une règle, donc elle sort du composant : rendre du
 * React pour l'éprouver demanderait jsdom, alors que c'est la règle qu'on veut
 * tester (A224 — précédents `tunnel.ts`, `search-facets.ts`, `parcel-weight.ts`).
 *
 * ZÉRO IMPORT : ni React, ni next-intl, ni le contrat Zod — le module rend une
 * CLÉ, le composant la traduit. Une fiche confronte les quatre codes au
 * contrat réel, c'est elle qui a le droit d'importer.
 */

/** Les quatre codes que `TicketRejectionReason` déclare (C-PR4). */
export const MOTIFS_DE_REFUS = ["ILLEGIBLE", "DATES_MISMATCH", "NAME_MISMATCH", "SUSPICIOUS"] as const;
export type MotifDeRefus = (typeof MOTIFS_DE_REFUS)[number];

const RACINE = "detail.ticketRefused";

/**
 * La clé i18n de la phrase à montrer.
 *
 * Tout ce qui n'est pas un des quatre codes — `null` (billet refusé avant
 * C-PR4, où le motif n'était pas exigé), une valeur d'une version ultérieure,
 * ou n'importe quoi d'autre — tombe sur la phrase générique. **Jamais
 * l'identifiant technique** : D83 a gravé qu'un code montré tel quel est un
 * défaut, et le dernier cas d'une cascade est un fourre-tout, pas un cas
 * (A224 lot 3, `formatExpiresIn` qui rendait « NaN mois »).
 */
export function cleDuMotifDeRefus(motif: unknown): string {
  return typeof motif === "string" && (MOTIFS_DE_REFUS as readonly string[]).includes(motif)
    ? `${RACINE}.rejection.${motif}`
    : `${RACINE}.rejectionUnknown`;
}
