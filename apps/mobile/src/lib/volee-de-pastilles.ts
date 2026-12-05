/**
 * volee-de-pastilles.ts — la fête de fin de publication, en règles pures (D162)
 * ==============================================================================
 * **Pur, zéro import.** Les trajectoires, les durées et le nombre vivent ici ; le
 * composant ne fait que brancher (forme de D110, et frontière A223 : ce qui n'est pas pur
 * n'est pas éprouvé).
 *
 * ── POURQUOI UN ALÉA DÉTERMINISTE, ET PAS `Math.random()` ──────────────────────────────
 * Un `Math.random()` dans un composant rend l'effet **inéprouvable** — on ne peut rien
 * affirmer d'un tirage qu'on ne peut pas rejouer — **et il saute** : chaque rendu
 * redistribue les pastilles, donc une animation en cours se téléporte.
 *
 * Les trajectoires sont donc **dérivées de l'INDICE** de la pastille par un générateur
 * sans dépendance. Deux conséquences : les fiches peuvent épingler l'éventail et les
 * bornes, et la volée est **la même à chaque rendu**. *Un aléa qu'on ne peut pas rejouer
 * n'est pas éprouvable, et ce qui n'est pas éprouvable dérive.*
 *
 * ── CE QUE LE PILOTE NATIF IMPOSE, ET POURQUOI C'EST UNE CHANCE ────────────────────────
 * `useNativeDriver: true` n'accepte que `transform` et `opacity`. D'où la forme retenue :
 * chaque pastille est un `translate` + une `rotate` + une `opacity`, toutes **interpolées
 * depuis UNE SEULE valeur animée** (la progression 0 → 1). Trente valeurs animées, ce
 * serait trente ponts à traverser à chaque image ; une seule, c'est une passe du pilote
 * natif — sur un écran qui vient justement de faire une requête réseau.
 */

import { MANGUE, TEAL } from '@/lib/couleurs';

/** Combien de pastilles. Assez pour une fête, pas assez pour une tempête. */
export const NOMBRE_DE_PASTILLES = 24;

/** Durée totale de la volée. Au-delà de deux secondes, une fête devient une attente. */
export const DUREE_DE_LA_VOLEE_MS = 1_800;

/** L'éventail, en degrés de part et d'autre de la verticale : une gerbe, pas une sphère. */
export const DEMI_ANGLE_DEG = 70;

/** Les deux couleurs de la marque. Une fête aux couleurs de la maison, pas un arc-en-ciel. */
export const COULEURS_DE_PASTILLE = [MANGUE, TEAL] as const;

/** Le côté d'une pastille, en points. Deux tailles pour que la volée ait du relief. */
export const COTES_DE_PASTILLE = [6, 9] as const;

export type Pastille = {
  /** Déplacement horizontal au sommet de la course, en points (négatif = vers la gauche). */
  dx: number;
  /** Hauteur de la montée, en points (toujours NÉGATIF : l'écran monte vers le haut). */
  dyHaut: number;
  /** Profondeur de la retombée, en points (positif, sous le point de départ). */
  dyBas: number;
  /** Tours complets pendant la course (signé : les deux sens existent). */
  tours: number;
  /** Part de la durée totale avant de partir (0 → 0,35) : la volée s'étale. */
  retard: number;
  couleur: (typeof COULEURS_DE_PASTILLE)[number];
  cote: (typeof COTES_DE_PASTILLE)[number];
};

/**
 * Un générateur déterministe sans dépendance — un *hash* d'entier (xorshift de Mulberry),
 * qui rend une valeur dans [0, 1) **stable pour un même couple (indice, sel)**.
 *
 * Le SEL sépare les tirages : sans lui, l'angle et la rotation d'une même pastille
 * seraient corrélés, et la volée s'ordonnerait visiblement — l'œil voit les motifs bien
 * avant qu'on ne les cherche.
 */
export function tirage(indice: number, sel: number): number {
  let x = Math.imul(indice + 1, 0x6d2b79f5) ^ Math.imul(sel + 1, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

/**
 * La pastille d'indice `i`. **Pure et totale** : tout indice entier rend une pastille
 * valide, y compris 0 et les grands nombres.
 */
export function pastille(indice: number): Pastille {
  const i = Math.abs(Math.floor(indice));
  // L'angle est RÉPARTI sur l'éventail (part régulière) puis bruité : une gerbe régulière
  // se voit comme un peigne, une gerbe purement aléatoire laisse des trous.
  const part = NOMBRE_DE_PASTILLES <= 1 ? 0.5 : (i % NOMBRE_DE_PASTILLES) / (NOMBRE_DE_PASTILLES - 1);
  const bruit = (tirage(i, 1) - 0.5) * 0.12;
  const angleDeg = (part - 0.5 + bruit) * 2 * DEMI_ANGLE_DEG;
  const angle = (angleDeg * Math.PI) / 180;

  const portee = 90 + tirage(i, 2) * 90; // 90 → 180 pt
  return {
    dx: Math.round(Math.sin(angle) * portee),
    dyHaut: -Math.round(60 + tirage(i, 3) * 90), // monte de 60 → 150 pt
    dyBas: Math.round(160 + tirage(i, 4) * 160), // retombe 160 → 320 pt sous le départ
    tours: (tirage(i, 5) < 0.5 ? -1 : 1) * (1 + Math.round(tirage(i, 6) * 2)),
    retard: Math.round(tirage(i, 7) * 35) / 100,
    couleur: COULEURS_DE_PASTILLE[i % COULEURS_DE_PASTILLE.length],
    cote: COTES_DE_PASTILLE[tirage(i, 8) < 0.5 ? 0 : 1],
  };
}

/** La volée entière, dans l'ordre. */
export function volee(nombre: number = NOMBRE_DE_PASTILLES): Pastille[] {
  const n = Math.max(0, Math.floor(nombre));
  return Array.from({ length: n }, (_, i) => pastille(i));
}

/**
 * **MONTRE-T-ON LA VOLÉE ?**
 *
 * Non quand le mouvement est réduit : une pastille ne porte **aucune information**, et
 * c'est exactement la règle que D152 appliquait déjà à l'auréole. La marque, elle, reste —
 * *le réglage demande de ne rien faire bouger, pas de retirer ce qui informe.*
 *
 * Et non tant qu'on ne SAIT pas (`null`) : *un mouvement déclenché puis regretté ne se
 * rattrape pas*, alors qu'une volée qu'on n'a pas lancée se rattrape au prochain écran.
 */
export function devraitLancerLaVolee(animationsReduites: boolean | null): boolean {
  return animationsReduites === false;
}
