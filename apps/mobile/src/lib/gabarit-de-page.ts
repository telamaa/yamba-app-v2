/**
 * gabarit-de-page.ts — la gouttière d'un écran, et son unique domicile (D201)
 * =============================================================================
 * **UNE GOUTTIÈRE RECOPIÉE ENFANT PAR ENFANT FINIT PAR DIVERGER D'UN ENFANT.**
 *
 * Retour de recette : « Mon bilan » et « Profil » ne respectent pas les normes
 * de marges. Comptés — pas lus — les neuf écrans poussés de l'app : **quatre**
 * portent la gouttière sur leur CONTENEUR, **trois** n'en portent aucune et la
 * posent sur chaque enfant à la main. Le titre est alors rentré de 24 px et
 * les blocs touchent le bord de l'écran.
 *
 * C'est le défaut de **D110** transposé au téléphone : le site avait
 * `max-w-7xl` recopié 51 fois avec CINQ gouttières, et la solution était déjà
 * écrite dans un composant que personne n'importait. Ici la solution n'existait
 * pas du tout — d'où ce module.
 *
 * ── LE SECOND DÉFAUT, QUI DÉSIGNE LA CAUSE ──────────────────────────────────
 * Les **mêmes trois** écrans réservent en bas `ReserveBasse`, c'est-à-dire la
 * hauteur de la barre d'onglets — qu'un écran POUSSÉ n'a pas. Les cinq écrans
 * d'onglet la réservent, à raison ; les six autres poussés ne la réservent
 * pas, à raison. **Un seul geste explique les deux symptômes : ces trois
 * écrans ont été commencés en copiant un écran d'ONGLET.** *Deux défauts qui
 * frappent exactement le même ensemble ne sont pas deux défauts.*
 *
 * ── POURQUOI DES NOMBRES, ET NON UN COMPOSANT ───────────────────────────────
 * *Un gabarit n'est pas un composant, c'est une poignée de nombres.* En faire
 * un composant obligerait chaque écran à se plier à une hiérarchie qu'il n'a
 * pas demandée — et D105 a montré ce que coûte une prop de trop.
 *
 * **PUR, zéro import** : le harnais `node` d'A223 doit pouvoir l'éprouver, et
 * `constants/theme.ts` tire `react-native` et `@/global.css`. Les valeurs y
 * sont donc RECOPIÉES depuis `Spacing` et `MaxContentWidth`, et **une fiche
 * les confronte à l'original** — le motif de `date-de-naissance.ts` (D182) et
 * de `search-filters.ts` (D102). *Une constante recopiée sans fiche est une
 * constante qui divergera.*
 */

/** Recopié de `Spacing.four`. La distance du contenu au bord de l'écran. */
export const GOUTTIERE = 24;

/** Recopié de `Spacing.two`. Ce qui sépare le haut de la zone sûre du retour. */
export const COIFFE = 8;

/**
 * Recopié de `Spacing.six`. Ce qu'un écran POUSSÉ réserve sous son contenu.
 *
 * Pas `ReserveBasse` : celle-ci vaut la hauteur de la barre d'onglets plus le
 * pire inset bas (83 pt sur iOS, 104 sur Android), et un écran poussé n'a pas
 * de barre. 64 pt dégagent largement l'indicateur d'accueil.
 */
export const PIED = 64;

/** Recopié de `MaxContentWidth`. Au-delà, une ligne devient illisible. */
export const LARGEUR_DE_LECTURE = 800;

/** Les deux familles d'écrans, et c'est tout ce qui décide du pied. */
export type FamilleDEcran =
  /** Rendu DANS le groupe `(tabs)` : la barre du système est sous lui. */
  | 'onglet'
  /** Poussé par-dessus : il n'y a aucune barre sous son contenu. */
  | 'poussee';

/**
 * Cet écran doit-il réserver la hauteur de la barre d'onglets ?
 *
 * La règle tient en une ligne — *un écran d'ONGLET réserve la barre, un écran
 * POUSSÉ ne la réserve pas, il n'en a pas* — et la fiche la tient dans les
 * DEUX sens : un balayage qui ne vérifie qu'un sens laisse passer l'erreur
 * inverse (D104).
 */
export function reserveLaBarre(famille: FamilleDEcran): boolean {
  return famille === 'onglet';
}

/**
 * ── UNE RANGÉE QUI DÉFILE VA DE BORD À BORD (D206) ──────────────────────────
 *
 * **LE DÉFAUT, MESURÉ.** Une rangée de pastilles qui défile posée DANS un
 * conteneur à gouttière hérite de cette gouttière comme **fenêtre** : sur la
 * capture du 05/12, les réponses rapides de la conversation s'arrêtaient à
 * **377,3 pt sur 402**. La pastille suivante était tranchée en plein mot, avec
 * 24 pt de blanc derrière elle — *rien ne disait qu'il y avait une suite*, et
 * cela se lit comme un défaut de rendu plutôt que comme une invitation.
 *
 * **LA FORME CORRECTE.** La fenêtre va de bord à bord, et la gouttière passe
 * dans le CONTENU : la première pastille commence toujours à 24 pt, mais la
 * dernière déborde hors de l'écran — et c'est précisément ce débord qui dit
 * « ça défile ». C'est `contentInset` sur iOS, `clipToPadding=false` sur
 * Android ; en React Native, une marge négative et un rembourrage égal.
 *
 * **ET LE DÉPÔT LE SAVAIT DÉJÀ**, deux cents lignes au-dessus de la feuille de
 * filtres : la bande d'onglets de l'accueil porte `marginLeft: -Spacing.four`
 * avec `paddingLeft: Spacing.four` — et un *motif* écrit pour n'avoir pas fait
 * de même à droite. *Une source de vérité qu'on n'importe pas est un
 * commentaire* (D110) : trois autres rangées portaient un `paddingRight`
 * orphelin, la bonne idée du mauvais côté du découpage.
 *
 * On rend les deux moitiés ENSEMBLE : séparées, l'une se recopie sans l'autre,
 * et c'est exactement ce qui s'était produit trois fois.
 */
export function rangeeQuiDefile(gouttiere: number = GOUTTIERE): {
  /** Pour `style` : annule la gouttière du conteneur. */
  readonly conteneur: { readonly marginHorizontal: number };
  /** Pour `contentContainerStyle` : la rend au contenu. */
  readonly contenu: { readonly paddingHorizontal: number };
} {
  return {
    conteneur: { marginHorizontal: -gouttiere },
    contenu: { paddingHorizontal: gouttiere },
  } as const;
}

/**
 * ── L'EN-TÊTE D'UN ÉCRAN POUSSÉ (D207) ──────────────────────────────────────
 *
 * **LE CONSTAT SE COMPTE.** Vingt-cinq écrans portent un `BackButton` : treize
 * mettaient leur titre SUR la ligne du retour, douze DESSOUS. Et sous ce
 * partage, six divergences — deux gouttières, deux écarts bouton-titre, trois
 * rangs typographiques (dont un `fontSize: 20` écrit en dur dans trois
 * fichiers, c'est-à-dire `subtitle` redéclaré à la main), et **six**
 * espacements verticaux pour les douze écrans du second camp.
 *
 * **POURQUOI LE TITRE REMONTE, ET NON L'INVERSE.** Le grand titre posé sous le
 * retour imite le *large title* d'iOS — mais celui-là **se replie dans la barre
 * au défilement**, et c'est ce repli qui paie la ligne qu'il occupe. Ces
 * en-têtes sont des `View` dessinées à la main : le titre ne se replie jamais.
 * *Une forme prise sans son mécanisme coûte sans rien acheter* (D206, la
 * veille, un cran plus bas).
 *
 * Les nombres vivent ici, et non dans le composant, pour la même raison que la
 * gouttière : une fiche doit pouvoir les lire sans rendre un écran (A223).
 */

/** Ce qui sépare le chevron de son titre. Recopié de `Spacing.three`. */
export const ECART_RETOUR_TITRE = 12;

/** Ce qui sépare l'en-tête du contenu. Recopié de `Spacing.three`. */
export const SOUS_LEN_TETE = 12;

/**
 * La hauteur minimale de la rangée d'en-tête.
 *
 * Pas un nombre décoratif : `BackButton` est une cible tactile, et la rangée
 * ne doit pas la rendre plus courte que ce que les deux systèmes exigent.
 * Recopié de `CIBLE_TACTILE_MINIMALE` (`lib/icones.ts`), le plus exigeant des
 * deux gagnant.
 */
export const HAUTEUR_DEN_TETE = 48;
