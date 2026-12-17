/**
 * virements-integres.ts — ce que le composant Virements intégré doit savoir (R62 lot 2, D341).
 * =============================================================================================
 * **Pur, zéro import de composant** : le harnais de fiches du site est `testEnvironment: node` et
 * ne rend rien (frontière A223/A224). *Une règle qu'on veut éprouver sort de l'écran.*
 *
 * ── CE QU'IL PORTE, ET POURQUOI CHAQUE MORCEAU EST ICI ──────────────────────
 *   ① **le nom de l'usage** — il doit être exactement celui de la liste fermée du serveur, et une
 *      fiche le compare au SOURCE du service (`readFileSync`, jamais un `import` : une dépendance
 *      de build coupleraient deux contrôles de CI, D93) ;
 *   ② **rien d'autre.** L'apparence, la condition de montage et le renouvellement du secret sont
 *      partis dans `connect-integre.ts` au lot 5, **le jour où un SECOND composant en a eu besoin**
 *      — *une seconde copie naît toujours le jour où la première suffisait encore* (D110).
 */

/**
 * **L'usage demandé au serveur.** Il n'y en a qu'un ici, et c'est délibéré : *un composant qui
 * demanderait « tout » ferait signer au serveur une autorisation que personne n'a décidée*
 * (D341 § 1J).
 */
export const USAGE_DU_RIB = "rib" as const;

/** Le composant Connect monté par cet écran, sous le nom que Stripe lui donne. */
export const COMPOSANT_DES_VIREMENTS = "payouts" as const;
