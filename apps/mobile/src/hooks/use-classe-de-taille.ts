/**
 * use-classe-de-taille.ts — la place disponible, lue à un seul endroit.
 * ======================================================================
 * Ce hook NE DÉCIDE DE RIEN : il lit les dimensions et délègue à `classes-de-taille.ts`,
 * qui est pur et éprouvé. C'est la forme de D110 appliquée aux tailles — *une source de
 * vérité que l'on n'importe pas est un commentaire*, donc le littéral de seuil n'existe
 * qu'une fois et ce fichier-ci ne fait que le consommer.
 *
 * `useWindowDimensions` et non `Dimensions.get` : le second est une PHOTO prise au
 * démarrage. Il ne voit ni la rotation, ni le Split View d'un iPad, ni l'ouverture d'un
 * pliable Android — c'est le défaut de D142 (« un `status` calculé une seule fois au
 * montage ») transposé à la mise en page.
 */
import { useWindowDimensions } from 'react-native';

import {
  classeDeTaille,
  colonnesDeCartes,
  gouttiere,
  largeurDeLecture,
  supporteDeuxVolets,
  type ClasseDeTaille,
} from '@/lib/classes-de-taille';

export type TailleDEcran = {
  largeur: number;
  hauteur: number;
  classe: ClasseDeTaille;
  /** La gouttière extérieure à appliquer au contenu. */
  gouttiere: number;
  /** La largeur maximale d'un bloc de texte, bornée pour rester lisible. */
  largeurDeLecture: number;
  /** Le nombre de colonnes d'une grille de cartes. */
  colonnes: number;
  /** Vrai quand un volet latéral permanent tient à l'écran. */
  deuxVolets: boolean;
  /** Vrai sur un téléphone tenu normalement — le cas le plus fréquent, jamais supposé. */
  estCompacte: boolean;
  paysage: boolean;
};

export function useClasseDeTaille(): TailleDEcran {
  const { width, height } = useWindowDimensions();
  const classe = classeDeTaille(width);
  return {
    largeur: width,
    hauteur: height,
    classe,
    gouttiere: gouttiere(width),
    largeurDeLecture: largeurDeLecture(width),
    colonnes: colonnesDeCartes(width),
    deuxVolets: supporteDeuxVolets(width),
    estCompacte: classe === 'compacte',
    paysage: width > height,
  };
}
