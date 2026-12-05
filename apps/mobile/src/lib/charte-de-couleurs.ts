/**
 * charte-de-couleurs.ts — le JUMEAU de celle du site (D213)
 * ==========================================================
 * **L'ÉCHELLE NE S'INVENTE PAS : LE SITE LA POSSÈDE DEPUIS D185.**
 *
 * `apps/user-ui/src/lib/charte-de-couleurs.ts` a été construit après avoir
 * mesuré `#FF9900` **écrit en dur ~700 fois** et **vingt-sept redéclarations**
 * du même jeton. Il nomme les rôles par l'usage, pas par un nuancier —
 * *`mango600` aurait été une invitation à inventer `mango650`*.
 *
 * Mesuré le 05/12 sur le téléphone : `#FFB84D` ×14 **est** `surSombre`, et
 * `#FFF6E8` ×7 **est** `fondClair`. Mêmes valeurs, aucun import. *Une source
 * de vérité qu'on n'importe pas est un commentaire* (D110) — ici elle était
 * recopiée **vingt et une fois** à travers une frontière d'application.
 *
 * ── POURQUOI UN JUMEAU ET NON UN IMPORT ─────────────────────────────────────
 * D93 : un `import` à travers une frontière de projet Nx est une dépendance de
 * **build** (`targetDefaults.test.dependsOn = ["^build"]`), et faire construire
 * le site pour rendre un écran du téléphone couple deux contrôles de CI —
 * 53,6 s mesurées une fois. Le dépôt a donc son motif, employé trois fois :
 * `pricing-example.ts`, `search-facets.ts`, `parcel-weight.ts`. **On recopie,
 * et une fiche compare les deux fichiers.**
 *
 * ── CE QUE CE MODULE N'EST PAS ──────────────────────────────────────────────
 * Il ne remplace ni `constants/theme.ts` (les jetons d'APPARENCE, qui suivent
 * le mode clair/sombre) ni `lib/ton-du-statut.ts` (les tons d'ÉTAT, arbitrés et
 * dont D208 a tiré son rouge de refus). *On ne déménage pas une source dans une
 * autre.*
 *
 * **PUR, zéro import** : le harnais `node` d'A223 doit pouvoir l'éprouver.
 */

/**
 * La famille du mangue, par rôle. **Recopiée de la charte du site, à
 * l'identique** — une fiche compare les deux fichiers rôle par rôle.
 */
export const MANGO = {
  /** Au repos : fond, texte, bordure, bordure au focus. */
  repos: '#FF9900',
  /** Au survol d'un aplat. Sans objet sur un téléphone, gardé pour la parité. */
  survol: '#F08700',
  /** Pendant l'appui. */
  appui: '#E07A00',
  /** Le mangue ÉCLAIRCI pour rester lisible sur un fond sombre (texte). */
  surSombre: '#FFB84D',
  /** La bordure ou l'anneau de focus, sur un fond sombre. */
  focusSombre: '#FFAE33',
  /** Le fond très clair d'un bloc mis en avant. */
  fondClair: '#FFF6E8',
  /** Le même, plus affirmé — bloc d'information chaud. */
  fondChaud: '#FAEEDA',
  /** La base d'un dégradé en apparence sombre. */
  encre: '#1F1408',
  /** Le mangue ASSOMBRI, pour une petite icône sur fond clair. */
  profond: '#CC7A00',
  /**
   * **L'ENCRE SUR UN FOND TEINTÉ CLAIR (D213).**
   *
   * `fondClair` n'avait pas d'encre associée, et quatre teintes se partageaient
   * le rôle : `#B45309` (×7), `#9A3412` (×5), `#854F0B` (×5), `#C2410C` (×1).
   *
   * **LA MAJORITÉ A PERDU, ET C'EST LA FICHE QUI L'A DIT.** `#B45309` tenait
   * 4,69 : 1 sur `fondClair` — mais **4,38 sur `fondChaud`**, sous les 4,5
   * d'AA. Un rôle nommé « encre d'un fond teinté » doit tenir sur **les deux**
   * fonds teintés. *On choisit par le compte, et le contraste tranche.*
   *
   * La valeur retenue n'est pas choisie non plus : c'est celle du ton
   * « attention » de `ton-du-statut.ts`, déjà arbitrée — **exactement d'où D208
   * a tiré son rouge de refus**. Elle donne 6,62 et 6,18. *Quand on corrige une
   * classe de défaut, la première question est « où est-ce déjà arbitré ? »*
   */
  encreSurFondClair: '#92400E',
} as const;
