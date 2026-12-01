/**
 * classes-de-taille.ts — une tablette est une TAILLE, pas un appareil (D143 2A).
 * ==============================================================================
 * Ce fichier est PUR et n'importe RIEN : ni `react-native`, ni `expo-*`. C'est la
 * frontière d'A223 — une règle que l'on veut éprouver sort de l'écran. Le hook qui
 * lit les dimensions vit à côté (`use-classe-de-taille.ts`) et ne décide de rien.
 *
 * POURQUOI DES CLASSES ET NON UN `isTablet`. Un booléen d'appareil ment trois fois :
 * un iPad en Split View fait 320 pt de large (soit moins qu'un iPhone 15), un pliable
 * Android change de classe EN COURS D'USAGE, et un iPhone en paysage est plus large
 * qu'un iPad mini en portrait. **Ce que la mise en page doit savoir, c'est la place
 * dont elle dispose maintenant**, jamais le nom du matériel.
 *
 * LES SEUILS SONT CEUX DE MATERIAL 3 (*window size classes* : compacte < 600,
 * moyenne 600–839, large ≥ 840), et ils tombent juste sur les classes d'Apple
 * (`horizontalSizeClass` bascule de `compact` à `regular` au même endroit en
 * pratique). **Un seul jeu de seuils pour les deux systèmes** : deux jeux auraient
 * dérivé, et c'est la leçon de D110 — une règle de gabarit n'a qu'un domicile.
 */

/** La place disponible, dite en trois mots. */
export type ClasseDeTaille = 'compacte' | 'moyenne' | 'large';

/** Les bornes, en points indépendants de la densité. */
export const SEUILS_DE_CLASSE = { moyenne: 600, large: 840 } as const;

/**
 * La largeur maximale d'une colonne de TEXTE, en points.
 *
 * Une ligne confortable tient entre 45 et 75 caractères (Bringhurst, repris par les
 * deux systèmes). À 17 pt — le corps d'iOS — cela plafonne vers 672 pt. Au-delà,
 * l'œil perd le début de la ligne suivante : **une tablette ne donne pas le droit
 * d'étirer le texte, elle donne le droit de le CENTRER.**
 */
export const LARGEUR_DE_LECTURE = 672;

/** La gouttière extérieure, qui grandit avec la place (et ne la remplit jamais). */
export const GOUTTIERES = { compacte: 16, moyenne: 24, large: 32 } as const;

/** La classe de taille d'une largeur donnée. */
export function classeDeTaille(largeur: number): ClasseDeTaille {
  if (!Number.isFinite(largeur) || largeur <= 0) return 'compacte';
  if (largeur >= SEUILS_DE_CLASSE.large) return 'large';
  if (largeur >= SEUILS_DE_CLASSE.moyenne) return 'moyenne';
  return 'compacte';
}

/**
 * La gouttière extérieure pour une largeur donnée.
 *
 * **UNE GOUTTIÈRE PLUS LARGE NE DOIT JAMAIS RÉTRÉCIR LE TEXTE.** Le premier jet
 * rendait simplement la gouttière de la classe — et la fiche a montré que la largeur
 * de lecture DÉCROISSAIT au seuil : à 599 pt elle valait 567, à 600 pt elle tombait à
 * 552, parce que la gouttière gagnait 8 pt de chaque côté quand l'écran n'en gagnait
 * qu'un seul. Un membre qui fait pivoter sa tablette voyait sa colonne de texte
 * MAIGRIR en s'élargissant. La gouttière large attend donc que la largeur de lecture
 * soit atteinte : elle aère ce qui est déjà lisible, elle ne prend rien à ce qui ne
 * l'est pas encore.
 */
export function gouttiere(largeur: number): number {
  if (!Number.isFinite(largeur) || largeur <= 0) return GOUTTIERES.compacte;
  const voulue = GOUTTIERES[classeDeTaille(largeur)];
  const resterait = largeur - voulue * 2;
  return resterait >= LARGEUR_DE_LECTURE ? voulue : GOUTTIERES.compacte;
}

/**
 * La largeur qu'un bloc de LECTURE doit prendre : tout l'écran moins les gouttières
 * sur un téléphone, bornée dès qu'il y a de la place. Jamais plus que l'écran.
 */
export function largeurDeLecture(largeur: number): number {
  if (!Number.isFinite(largeur) || largeur <= 0) return 0;
  const utile = Math.max(0, largeur - gouttiere(largeur) * 2);
  return Math.min(utile, LARGEUR_DE_LECTURE);
}

/**
 * Le nombre de colonnes d'une grille de CARTES (résultats de recherche, envois).
 *
 * Deux colonnes seulement à partir de 840 pt : à 600 pt, deux cartes font 280 pt
 * chacune, c'est-à-dire **moins large qu'un iPhone** — on aurait rétréci le contenu
 * en croyant l'aérer.
 */
export function colonnesDeCartes(largeur: number): number {
  switch (classeDeTaille(largeur)) {
    case 'large':
      return largeur >= 1200 ? 3 : 2;
    case 'moyenne':
      return 1;
    default:
      return 1;
  }
}

/** Vrai dès qu'il y a la place d'un volet latéral permanent (patron maître-détail). */
export function supporteDeuxVolets(largeur: number): boolean {
  return classeDeTaille(largeur) === 'large';
}
