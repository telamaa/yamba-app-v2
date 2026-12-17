/**
 * charte-voyageur.ts — les six engagements, et la liste des documents acceptés (R41.6 ⑥, D344)
 * =============================================================================================
 * **Fichier PUR, zéro import** : le harnais d'A223 (`testEnvironment: node`) doit
 * pouvoir l'éprouver, et un écran ne doit pas tirer un contrat zod dans son
 * bundle.
 *
 * ── POURQUOI LES MOTS SONT ICI ET PAS SEULEMENT DANS LE DICTIONNAIRE ────────
 * ⚠️ Et le premier jet de cette en-tête contenait `messages/⁎/…` écrit avec une
 * étoile ordinaire : la séquence `*` + `/` **ferme le bloc de commentaire**, et
 * TypeScript a rendu quatre erreurs de syntaxe. Même famille que le défaut
 * `accept="image/*"` de #769 — *une étoile suivie d'une barre oblique n'est
 * jamais anodine dans ce langage.*
 *
 * Les six engagements existent depuis des mois **sur le site**
 * (`messages/<langue>/carrierDealRequest.json`). Le téléphone doit dire **les mêmes
 * mots** — pas des mots équivalents : c'est un engagement juridique, et deux
 * rédactions d'un même engagement sont deux engagements.
 *
 * Une fiche compare donc ces clés à celles du site, **lues avec `readFileSync`**
 * (jamais un import : une frontière de projet est une dépendance de build, D93).
 * Même doctrine que `pricing-example.ts`, `search-facets.ts` et
 * `parcel-weight.ts` avant lui.
 */

/** Les six engagements, dans l'ordre où le site les affiche. */
export const ENGAGEMENTS_DU_VOYAGEUR = [
  'verifyContent',
  'refuseSuspicious',
  'transportCarefully',
  'deliverWithCode',
  'respectCustoms',
  'reportIncident',
] as const;

export type EngagementDuVoyageur = (typeof ENGAGEMENTS_DU_VOYAGEUR)[number];

/**
 * Les documents que le Voyageur accepte, dans l'ordre où la case les nomme.
 *
 * ⚠️ **DEUX, pas trois** (D344 1G) : sa charte et le contrat de transport, dont
 * il est partie. Les **CGV** régissent la vente du service de mise en relation
 * **à l'Expéditeur** — les lui faire accepter lui ferait signer un contrat
 * auquel il n'est pas partie.
 */
export const DOCUMENTS_DU_VOYAGEUR = ['carrier_charter', 'transport_contract'] as const;

export type DocumentDuVoyageur = (typeof DOCUMENTS_DU_VOYAGEUR)[number];

/**
 * Le slug de route d'un document (`carrier-charter`) depuis sa clé.
 *
 * Recopié de `aide.ts` plutôt qu'importé ? **Non** : `aide.ts` est pur lui
 * aussi, donc il s'importe sans coût. *On ne duplique que ce qu'on ne peut pas
 * importer* — et ici on peut.
 */
export const LIBELLE_DU_DOCUMENT: Readonly<Record<DocumentDuVoyageur, string>> = {
  carrier_charter: 'charter.title',
  transport_contract: 'charter.acceptContractLabel',
};
