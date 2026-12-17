/**
 * Versions actuelles des documents légaux Yamba.
 *
 * ⚠️ IMPORTANT : à chaque modification d'un document légal, bumper la version
 * correspondante. Format recommandé : YYYY-MM-DD (ISO 8601).
 *
 * Quand une version change :
 * - Les nouveaux utilisateurs accepteront la nouvelle version
 * - Les utilisateurs existants devront ré-accepter (à implémenter via modal)
 */
export const LEGAL_VERSIONS = {
  terms: "2026-04-26",
  privacy: "2026-04-26",
  cookies: "2026-04-26",

  /**
   * Les trois documents du tunnel de réservation (R41.6, D342).
   *
   * **Les clés sont en `snake_case` et ce n'est pas un écart de style** : elles
   * doivent valoir le PRÉFIXE de la clé du module généré, que le générateur
   * dérive du nom de fichier (`sales-terms-fr.md` → `sales_terms_fr`). Une
   * seule orthographe par document, mécaniquement dérivée — *deux noms pour un
   * document, c'est un document qu'on ne retrouve pas.*
   */
  sales_terms: "2026-12-17",
  transport_contract: "2026-12-17",
  shipper_charter: "2026-12-17",

  /**
   * La charte du Voyageur (R41.6 lot ⑥, D344).
   *
   * Elle était affichée, cochée et exigée par le contrat **depuis des mois**,
   * sans exister comme document : *un engagement juridique qui ne vit que dans
   * un fichier de traduction est un engagement qu'on ne peut ni citer, ni
   * versionner, ni prouver.*
   */
  carrier_charter: "2026-12-18",
} as const;

export type LegalDocumentKey = keyof typeof LEGAL_VERSIONS;
