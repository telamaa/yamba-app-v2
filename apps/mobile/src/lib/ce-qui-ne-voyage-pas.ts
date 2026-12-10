/**
 * ce-qui-ne-voyage-pas.ts — LA LISTE DES INTERDITS, UNE FOIS (D259).
 * ====================================================================
 * **CE QUI A ÉTÉ MESURÉ.** La liste des produits interdits existait en **huit
 * écritures** (quatre dictionnaires × deux langues) et en **deux versions** :
 *
 *   · sur la page du trajet, **six** entrées — « Substances illicites, armes,
 *     espèces, animaux vivants, matières dangereuses ou inflammables,
 *     contrefaçons » ;
 *   · dans la case que le Voyageur coche au moment de prendre le colis en
 *     charge, **trois** — « armes, drogues, contrefaçons… » — avec un mot
 *     changé au passage (« drogues » pour « substances illicites »).
 *
 * **Espèces, animaux vivants et matières dangereuses disparaissaient donc
 * exactement là où quelqu'un engage sa responsabilité.**
 *
 * > *Une liste recopiée diverge. Celle-ci divergeait là où on la LIT le plus.*
 *
 * C'est la forme de D110 appliquée à une règle plutôt qu'à un gabarit : **une
 * source de vérité que l'on n'importe pas est un commentaire.** Le littéral
 * n'existe plus qu'ici, en CLÉS ; les mots vivent dans les dictionnaires, une
 * fois par front, et les écrans les composent par ce module.
 *
 * ── ET C'ÉTAIT LE MÊME DÉFAUT QUE D241, UNE SECTION PLUS BAS ────────────────
 * D241 a montré la déclaration de l'Expéditeur sur l'écran de prise en charge
 * parce que *« on ne demande pas de comparer ce qu'on ne montre pas : on
 * demande de signer »* — et a laissé la case des interdits demander exactement
 * cela, dans le même fichier, le même jour. *Quand on corrige une classe de
 * défaut, la première question n'est pas « comment » mais « où ailleurs ».*
 *
 * ── CE QUE CE MODULE N'EST PAS ──────────────────────────────────────────────
 * Ce n'est **pas** la règle métier : l'obligation est et reste « aucun produit
 * interdit », et le serveur ne valide pas une liste. Ce module décide **ce que
 * l'on MONTRE** de cette obligation, et dans quel ordre.
 *
 * ── LA COPIE JUMELLE ────────────────────────────────────────────────────────
 * Ce fichier est **dupliqué octet pour octet** dans `apps/user-ui/src/lib/`,
 * et une fiche compare les deux. C'est le cinquième du dépôt sur ce patron,
 * après `pricing-example.ts`, `search-facets.ts`, `parcel-weight.ts` et
 * `adresse-saisie.ts` : le téléphone ne tire pas le code du site, et la règle
 * ne peut pas diverger d'un caractère sans qu'une fiche rougisse.
 *
 * Module **pur, zéro import** : il ne contient aucun texte, donc aucune langue.
 */

/**
 * LES SIX FAMILLES INTERDITES, DANS L'ORDRE OÙ ON LES MONTRE.
 *
 * L'ordre n'est pas alphabétique : il va du plus grave au plus administratif,
 * parce qu'une liste se lit du début et qu'on ne met pas « contrefaçons » avant
 * « substances illicites ».
 */
export const INTERDITS = [
  'SUBSTANCES',
  'ARMES',
  'ESPECES',
  'ANIMAUX',
  'DANGEREUX',
  'CONTREFACONS',
] as const;

export type Interdit = (typeof INTERDITS)[number];

/**
 * Le séparateur entre deux entrées.
 *
 * Un point médian, pas une virgule : la liste se **balaie** du regard, elle ne
 * se lit pas comme une phrase. Et il est **neutre en langue** — joindre avec
 * « et » / « and » demanderait un `fr ? … : …`, que le dépôt s'interdit.
 */
export const SEPARATEUR_DINTERDITS = ' · ';

/**
 * LE NOM DU DICTIONNAIRE, le même des deux côtés.
 *
 * Les deux fronts rangent ces mots dans un espace de noms **portant le même
 * nom**, et une fiche le vérifie dans les quatre fichiers (deux fronts, deux
 * langues). *Deux dictionnaires qui ne s'appellent pas pareil se comparent à
 * la main, c'est-à-dire jamais.*
 */
export const NAMESPACE_DES_INTERDITS = 'interdits';

/**
 * La clé d'une famille **dans** ce dictionnaire — jamais son libellé : ce
 * module ne contient aucun texte, donc aucune langue.
 */
export function cleDInterdit(interdit: Interdit): string {
  return interdit;
}

/**
 * LA LIGNE À AFFICHER, composée par l'appelant qui, lui, a les mots.
 *
 * **Une entrée sans libellé est SAUTÉE, pas rendue vide.** C'est le défaut de
 * D100 : un ` · ` posé sans condition autour d'une valeur optionnelle finissait
 * la ligne sur rien (« Thomas N. · »). Ici les six existent toujours — et
 * *une garde qu'on n'écrit que lorsqu'elle sert arrive toujours trop tard.*
 */
export function ligneDesInterdits(libelle: (cle: string) => string): string {
  return INTERDITS.map((interdit) => libelle(cleDInterdit(interdit)))
    .map((mot) => (typeof mot === 'string' ? mot.trim() : ''))
    .filter((mot) => mot.length > 0)
    .join(SEPARATEUR_DINTERDITS);
}

/**
 * **CE QUI DOIT ÊTRE DIT À CELUI QUI EMBALLE, et qui ne l'était nulle part.**
 *
 * Mesuré sur les deux fronts, FR et EN : **aucune** consigne « colis non
 * scellé » n'était adressée à l'Expéditeur. Or les cinq vérifications de la
 * prise en charge la présupposent — `ITEMS_IDENTIFIED` dit « j'ai vu et
 * identifié **chaque article** ».
 *
 * > *On demandait une inspection que rien n'avait rendue possible* — et quand
 * > elle échoue, c'est le Voyageur qui coche sous sa responsabilité, ou qui
 * > refuse debout devant quelqu'un.
 *
 * **Ce n'est PAS une sixième case.** La checklist est validée 5/5 côté serveur
 * (B3) : une case de plus serait un changement de contrat, donc de règle
 * métier. L'exigence se tient par la PAROLE, aux deux bouts du rendez-vous —
 * d'où deux clés, et non une.
 */
export const CLE_COLIS_OUVERT_EXPEDITEUR = 'colisOuvert.expediteur';
export const CLE_COLIS_OUVERT_VOYAGEUR = 'colisOuvert.voyageur';

/** Le titre de la liste, quand elle est montrée avec un titre. */
export const CLE_TITRE_DES_INTERDITS = 'titre';
